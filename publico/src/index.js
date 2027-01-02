/* Servidor da LOJA (site que o cliente acessa). Só tem funções públicas:
   ver o cardápio, consultar CEP e frete, e enviar pedido. Nenhuma função de administrador existe aqui. */
import { garantirBanco } from "../../servidor/banco.js";
import { lerCardapio } from "../../servidor/cardapio.js";
import { criarPedido, situacaoPagamento } from "../../servidor/pedidos.js";
import { calcularFrete, buscarCep } from "../../servidor/mapa.js";
import { servirFoto } from "../../servidor/fotos.js";
import { limitar, registrar, verificarTurnstile } from "../../servidor/seguranca.js";
import { json, erro, lerCorpoJson, ipDe } from "../../servidor/utilitarios.js";

const esperar = (r) => erro(`Muitas tentativas. Espere ${r.espera} segundos.`, 429, { "Retry-After": String(r.espera) });

async function rotear(request, env) {
  const url = new URL(request.url), caminho = url.pathname, metodo = request.method;
  const DB = env.DB, ip = ipDe(request);

  if (caminho.startsWith("/fotos/")) return metodo === "GET" ? servirFoto(env, caminho) : erro("Método não permitido.", 405);
  if (!caminho.startsWith("/api/")) return env.ASSETS.fetch(request);

  await garantirBanco(DB);

  if (caminho === "/api/cardapio" && metodo === "GET") {
    const dados = await lerCardapio(DB, "publico");
    return json({ ok: true, ...dados });
  }

  if (caminho === "/api/cep" && metodo === "GET") {
    const l = await limitar(DB, `cep:${ip}`, 40, 600);
    if (!l.ok) return esperar(l);
    const r = await buscarCep(DB, url.searchParams.get("cep"));
    return json(r, r.ok ? 200 : 404);
  }

  if (caminho === "/api/frete" && metodo === "POST") {
    const l = await limitar(DB, `frete:${ip}`, 30, 600);
    if (!l.ok) return esperar(l);
    const { dados, erro: problema } = await lerCorpoJson(request, 4000);
    if (problema) return erro(problema);
    const d = await lerCardapio(DB, "completo");
    const q = { ...dados, lat: dados.lat == null ? NaN : Number(dados.lat), lng: dados.lng == null ? NaN : Number(dados.lng) };
    const r = await calcularFrete(DB, d.loja, q);
    return json(r, r.ok ? 200 : 400);
  }

  if (caminho === "/api/pedido" && metodo === "POST") {
    const l = await limitar(DB, `pedido:${ip}`, 8, 600);
    if (!l.ok) { await registrar(DB, "muitos-pedidos", ip); return esperar(l); }
    const { dados, erro: problema } = await lerCorpoJson(request, 40000);
    if (problema) return erro(problema);
    if (!(await verificarTurnstile(env, dados.turnstile, ip))) { await registrar(DB, "turnstile-falhou", ip); return erro("Não consegui confirmar que você é uma pessoa. Atualize a página e tente de novo.", 403); }
    const r = await criarPedido(DB, dados, env);
    return json(r.corpo, r.status);
  }

  if (caminho === "/api/pedido/pago" && metodo === "GET") {
    const l = await limitar(DB, `pago:${ip}`, 400, 600);
    if (!l.ok) return esperar(l);
    const r = await situacaoPagamento(DB, env, url.searchParams.get("codigo"), url.searchParams.get("s"));
    return r.ok ? json(r) : erro("Pedido não encontrado.", 404);
  }

  return erro("Não encontrado.", 404);
}

export default {
  async fetch(request, env) {
    try {
      return await rotear(request, env);
    } catch (e) {
      console.error("erro na loja", e && e.message);
      return erro("Algo deu errado. Tente de novo em instantes.", 500);
    }
  },
};
