/* Servidor do PAINEL do dono. Fica em outro endereço, atrás do Cloudflare Access,
   e todas as ações exigem login (sessão) além do Access. */
import { garantirBanco } from "../../servidor/banco.js";
import { lerCardapio, gravarCardapio, validarDados, lerConfig, gravarConfig, fotosUsadas } from "../../servidor/cardapio.js";
import { listarPedidos, marcarUsado, confirmarPagamento } from "../../servidor/pedidos.js";
import { servirFoto, salvarFoto, LIMITE_FOTO } from "../../servidor/fotos.js";
import { limitar, zerarLimite, registrar } from "../../servidor/seguranca.js";
import { acessoPermitido, accessLigado } from "../../servidor/access.js";
import { senhaCriada, senhaForte, definirSenha, conferirSenha, criarSessao, sessaoValida, encerrarSessao, encerrarTodas } from "../../servidor/sessao.js";
import { perguntarMapa, URL_MAPA } from "../../servidor/mapa.js";
import { gerarCodigoMapa } from "../../servidor/mapa-codigo.js";
import { json, erro, lerCorpoJson, ipDe, hexAleatorio, limpo } from "../../servidor/utilitarios.js";
import fretes from "../../compartilhado/frete.js";

const TOLERANCIA_FOTO_ORFA = 2 * 3600 * 1000; // fotos novas ainda não salvas ficam 2 horas

const esperar = (r) => erro(`Muitas tentativas. Espere ${Math.ceil(r.espera / 60)} minuto(s).`, 429, { "Retry-After": String(r.espera) });
const comCookie = (corpo, cookie, status = 200) => json(corpo, status, { "Set-Cookie": cookie });

// Apaga do R2 as fotos que nenhum produto usa mais.
async function limparFotos(env, ...listas) {
  const usadas = fotosUsadas(...listas);
  const lista = await env.FOTOS.list({ prefix: "fotos/" });
  for (const o of lista.objects) {
    if (!usadas.has("/" + o.key) && Date.now() - new Date(o.uploaded).getTime() > TOLERANCIA_FOTO_ORFA) await env.FOTOS.delete(o.key);
  }
}

async function rotear(request, env) {
  const url = new URL(request.url), caminho = url.pathname, metodo = request.method, DB = env.DB, ip = ipDe(request);

  if (!(await acessoPermitido(request, env))) {
    await garantirBanco(DB); await registrar(DB, "access-negado", ip, caminho);
    return new Response("Acesso negado.", { status: 403 });
  }
  if (caminho.startsWith("/fotos/")) return metodo === "GET" ? servirFoto(env, caminho) : erro("Método não permitido.", 405);
  if (!caminho.startsWith("/api/")) return env.ASSETS.fetch(request);

  await garantirBanco(DB);
  if (metodo !== "GET" && request.headers.get("Origin") !== url.origin) {
    await registrar(DB, "origem-invalida", ip, caminho);
    return erro("Pedido recusado.", 403);
  }

  const logado = await sessaoValida(DB, request);

  if (caminho === "/api/estado" && metodo === "GET") return json({ ok: true, logado, senhaCriada: await senhaCriada(DB), access: accessLigado(env) });

  if (caminho === "/api/senha/criar" && metodo === "POST") {
    if (await senhaCriada(DB)) return erro("A senha já foi criada.", 409);
    const l = await limitar(DB, `criar:${ip}`, 5, 900); if (!l.ok) return esperar(l);
    const { dados, erro: p } = await lerCorpoJson(request, 1000); if (p) return erro(p);
    const fraca = senhaForte(dados.senha); if (fraca) return erro(fraca);
    await definirSenha(DB, String(dados.senha));
    return comCookie({ ok: true }, await criarSessao(DB));
  }

  if (caminho === "/api/entrar" && metodo === "POST") {
    const chave = `login:${ip}`, l = await limitar(DB, chave, 5, 900);
    if (!l.ok) { await registrar(DB, "login-bloqueado", ip); return esperar(l); }
    const { dados, erro: p } = await lerCorpoJson(request, 1000); if (p) return erro(p);
    if (!(await conferirSenha(DB, dados.senha))) { await registrar(DB, "login-falhou", ip); return erro("Senha incorreta.", 401); }
    await zerarLimite(DB, chave);
    return comCookie({ ok: true }, await criarSessao(DB));
  }

  if (!logado) return erro("Entre com a senha para continuar.", 401);

  if (caminho === "/api/sair" && metodo === "POST") return comCookie({ ok: true }, await encerrarSessao(DB, request));

  if (caminho === "/api/senha/trocar" && metodo === "POST") {
    const l = await limitar(DB, `trocar:${ip}`, 5, 900); if (!l.ok) return esperar(l);
    const { dados, erro: p } = await lerCorpoJson(request, 1000); if (p) return erro(p);
    if (!(await conferirSenha(DB, dados.atual))) return erro("A senha atual está errada.", 401);
    const fraca = senhaForte(dados.nova); if (fraca) return erro(fraca);
    await definirSenha(DB, String(dados.nova)); await encerrarTodas(DB);
    return comCookie({ ok: true }, await criarSessao(DB));
  }

  if (caminho === "/api/dados" && metodo === "GET") return json({ ok: true, ...(await lerCardapio(DB, "completo")) });

  if (caminho === "/api/dados" && metodo === "PUT") {
    const { dados, erro: p } = await lerCorpoJson(request, 400000); if (p) return erro(p);
    const atual = await lerConfig(DB, ["mapaOk"]);
    const conferido = validarDados(dados, atual);
    if (!conferido.ok) return erro(conferido.erro);
    await gravarCardapio(DB, conferido.dados);
    await limparFotos(env, conferido.dados.produtos, conferido.dados.tamanhos, conferido.dados.combos);
    return json({ ok: true });
  }

  if (caminho === "/api/foto" && metodo === "POST") {
    if (Number(request.headers.get("Content-Length") || 0) > LIMITE_FOTO) return erro("A foto é grande demais. Escolha uma menor.", 413);
    const bytes = new Uint8Array(await request.arrayBuffer());
    const r = await salvarFoto(env, bytes);
    return r.erro ? erro(r.erro) : json({ ok: true, url: r.url });
  }

  if (caminho === "/api/pedidos" && metodo === "GET") return json({ ok: true, pedidos: await listarPedidos(DB) });
  if (caminho === "/api/pedidos/usar" && metodo === "POST") {
    const { dados, erro: p } = await lerCorpoJson(request, 500); if (p) return erro(p);
    return (await marcarUsado(DB, dados.codigo)) ? json({ ok: true }) : erro("Pedido não encontrado.", 404);
  }

  if (caminho === "/api/pedidos/pago" && metodo === "POST") {
    const { dados, erro: p } = await lerCorpoJson(request, 500); if (p) return erro(p);
    return (await confirmarPagamento(DB, dados.codigo)) ? json({ ok: true }) : erro("Pedido não encontrado ou sem Pix.", 404);
  }

  if (caminho === "/api/registros" && metodo === "GET") {
    const r = await DB.prepare("SELECT hora, tipo, ip, detalhe FROM registros ORDER BY id DESC LIMIT 50").all();
    return json({ ok: true, registros: r.results });
  }

  if (caminho === "/api/saude" && metodo === "GET") {
    const c = await lerConfig(DB, ["mapaUrl", "mapaOk", "turnstileChave"]);
    let r2 = true;
    try { await env.FOTOS.list({ limit: 1 }); } catch (e) { r2 = false; }
    return json({ ok: true, d1: true, r2, access: { ligado: accessLigado(env) },
      mapa: { configurado: !!c.mapaUrl, ligado: c.mapaOk === "sim" }, turnstile: { chave: !!c.turnstileChave, segredo: !!env.TURNSTILE_SECRET }, pixAuto: !!env.MERCADOPAGO_TOKEN });
  }

  if (caminho === "/api/mapa/codigo" && metodo === "GET") {
    let { mapaChave } = await lerConfig(DB, ["mapaChave"]);
    if (!mapaChave) { mapaChave = hexAleatorio(24); await gravarConfig(DB, "mapaChave", mapaChave); }
    return json({ ok: true, codigo: gerarCodigoMapa(mapaChave) });
  }

  if (caminho === "/api/mapa/salvar" && metodo === "POST") {
    const { dados, erro: p } = await lerCorpoJson(request, 1000); if (p) return erro(p);
    const link = String(dados.url || "").trim();
    if (!URL_MAPA.test(link)) return erro("Esse link não parece o do App da Web. Ele começa com https://script.google.com e termina em /exec.");
    await gravarConfig(DB, "mapaUrl", link);
    return json({ ok: true });
  }

  if (caminho === "/api/mapa/testar" && metodo === "POST") {
    const l = await limitar(DB, `testemapa:${ip}`, 20, 600); if (!l.ok) return esperar(l);
    const { dados, erro: p } = await lerCorpoJson(request, 1000); if (p) return erro(p);
    const segredos = await lerConfig(DB, ["mapaUrl", "mapaChave"]);
    const { loja } = await lerCardapio(DB, "completo");
    const origem = loja.lojaLocal || [loja.endereco, loja.cidade].filter(String).join(", ");
    if (!loja.lojaLocal && (!loja.cidade || !loja.endereco || /exemplo/.test(loja.endereco))) return erro("Volte e preencha o endereço e a cidade da loja na aba Loja.");
    const destino = limpo(dados.endereco, 200);
    if (destino.length < 5) return erro("Digite um endereço para testar.");
    const r = await perguntarMapa(segredos, origem, destino);
    if (!r.ok) return erro(r.erro);
    return json({ ok: true, km: r.km, taxa: fretes.taxaDistancia(r.km, loja), destino: r.destino });
  }

  if (caminho === "/api/mapa/ligar" && metodo === "POST") {
    await gravarConfig(DB, "mapaOk", "sim"); await gravarConfig(DB, "freteModo", "distancia");
    return json({ ok: true });
  }

  return erro("Não encontrado.", 404);
}

export default {
  async fetch(request, env) {
    try {
      return await rotear(request, env);
    } catch (e) {
      console.error("erro no painel", e && e.message);
      return erro("Algo deu errado. Tente de novo em instantes.", 500);
    }
  },
};
