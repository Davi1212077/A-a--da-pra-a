/* Pedidos: o preço é SEMPRE recalculado aqui, com os dados do banco. */
import precos from "../compartilhado/precos.js";
import cupons from "../compartilhado/cupons.js";
import enderecos from "../compartilhado/endereco.js";
import { lerCardapio } from "./cardapio.js";
import { calcularFrete } from "./mapa.js";
import { dataHoje, limpo } from "./utilitarios.js";
import { mercadoPagoLigado, criarPixMP, pixPagoMP } from "./mercadopago.js";

const { acharId, precoCopo } = precos;
const { cupomValendo, descontoCupom } = cupons;
const { validarEndereco, textoEndereco, acharBairro, soDigitos } = enderecos;
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

const falha = (erro, status = 400) => ({ status, corpo: { ok: false, erro } });

function sortearCodigo() {
  const sorteio = crypto.getRandomValues(new Uint8Array(5));
  return [...sorteio].map((n) => LETRAS[n % LETRAS.length]).join("");
}

export async function criarPedido(DB, q, env = {}) {
  const d = await lerCardapio(DB, "completo");
  if (!d.produtos.length) return falha("Loja ainda não configurada.", 503);
  if (!Array.isArray(q.copos) || !q.copos.length || q.copos.length > 30) return falha("Sacola inválida.");

  const produtos = Object.fromEntries(d.produtos.map((p) => [p.id, p]));
  let subtotal = 0;
  const linhas = [], copos = [];
  for (const c of q.copos) {
    if (!c || typeof c !== "object" || !Array.isArray(c.itens || []) || (c.itens || []).length > 40) return falha("Sacola inválida.");
    const tamanho = acharId(d.tamanhos, c.tam), ids = [c.base].concat((c.itens || []).map(String));
    if (!tamanho || !produtos[c.base] || produtos[c.base].cat !== "base") return falha("Um copo da sacola não existe mais.");
    for (const id of ids) {
      const p = produtos[id];
      if (!p || !p.ativo || p.esgotado) return falha(`${p ? p.nome : "Um item"} acabou. Edite o copo.`);
    }
    const qtd = Math.min(20, Math.max(1, Math.floor(Number(c.qtd)) || 1));
    const copo = { tam: c.tam, base: c.base, itens: (c.itens || []).map(String), combo: String(c.combo || ""), qtd };
    const r = precoCopo(copo, d);
    copos.push(copo);
    subtotal += r.total * qtd;
    const apelido = limpo(c.apelido, 24);
    linhas.push(`${qtd}x Açaí ${tamanho.ml} ml (${produtos[c.base].nome})${apelido ? " - " + apelido : ""}`);
    if (r.fechado) linhas.push(`  Combo ${r.fechado.nome}${r.fechado.promo ? " (promoção)" : ""}`);
    const nomes = copo.itens.map((id) => produtos[id].nome);
    if (nomes.length) linhas.push("  " + nomes.join(", "));
    const obs = [c.semPo ? "sem leite em pó" : "", c.colher ? "" : "sem colher", limpo(c.obs, 200)].filter(String);
    if (obs.length) linhas.push("  Obs: " + obs.join("; "));
  }

  const retirada = q.modo === "retirada";
  const e = q.endereco && typeof q.endereco === "object" ? q.endereco : {};
  let taxa = 0, bairro = "Retirada", km = 0, local = null, enderecoTexto = null;
  if (!retirada) {
    const dados = { cep: soDigitos(e.cep), bairro: limpo(e.bairro, 60), rua: limpo(e.rua, 100), numero: limpo(e.numero, 10), semNumero: !!e.semNumero,
      cidade: limpo(e.cidade, 60), referencia: limpo(e.referencia, 100) };
    const problema = validarEndereco(dados);
    if (problema) return falha(problema);
    const lat = Number(q.local && q.local.lat), lng = Number(q.local && q.local.lng);
    const porDistancia = d.loja.freteModo === "distancia" && !q.usarBairro;
    if (porDistancia) {
      local = await calcularFrete(DB, d.loja, { ...dados, lat: q.local && q.local.lat != null ? lat : NaN, lng: q.local && q.local.lng != null ? lng : NaN });
      if (!local.ok) return falha(local.erro);
      taxa = local.taxa; km = local.km; bairro = dados.bairro;
    } else {
      if (d.loja.freteModo === "distancia" && d.loja.freteReserva !== "sim") return falha("Calcule a entrega pelo endereço.");
      const b = acharBairro(d.bairros, dados.bairro);
      if (!b) return falha("Bairro não atendido. Escolha o seu bairro na lista.");
      taxa = b.taxa; bairro = b.nome;
    }
    enderecoTexto = textoEndereco(dados) + (dados.referencia ? ` (ref.: ${dados.referencia})` : "");
  }

  const hoje = dataHoje(), codigoCupom = limpo(q.cupom, 20).toUpperCase();
  const cp = codigoCupom ? d.cupons.find((x) => x.codigo === codigoCupom && cupomValendo(x, hoje)) : null;
  const desconto = cp ? descontoCupom(cp, copos, d) : 0;
  const total = subtotal - desconto + taxa;
  const guardar = d.loja.diasGuardarEndereco > 0 ? enderecoTexto : null;

  // Pix só libera o WhatsApp depois de pago: o pedido nasce "aguardando" e guarda um segredo para o cliente consultar.
  const exigePix = q.pagamento === "pix" && !!String(d.loja.pix || "").trim();
  const segredo = exigePix ? [...crypto.getRandomValues(new Uint8Array(12))].map((n) => n.toString(16).padStart(2, "0")).join("") : "";

  let codigo = "";
  for (let tentativa = 0; tentativa < 6 && !codigo; tentativa++) {
    const sorteado = sortearCodigo();
    const r = await DB.prepare(`INSERT OR IGNORE INTO pedidos (codigo, hora, bairro, itens, subtotal, desconto, entrega, total, usado, distancia, endereco, segredo)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`).bind(sorteado, new Date().toISOString(), bairro, linhas.join("\n"), subtotal, desconto, taxa, total, km, guardar, segredo).run();
    if (r.meta && r.meta.changes === 1) codigo = sorteado;
  }
  if (!codigo) return falha("Não consegui registrar agora. Tente de novo.", 503);

  // apaga o endereço de pedidos antigos (guardamos só até a entrega)
  const limite = new Date(Date.now() - Math.max(1, d.loja.diasGuardarEndereco) * 86400000).toISOString();
  await DB.prepare("UPDATE pedidos SET endereco = NULL WHERE endereco IS NOT NULL AND hora < ?").bind(limite).run();

  let pix = null;
  if (exigePix) {
    pix = { segredo, auto: false, copia: "" };
    if (mercadoPagoLigado(env) && total > 0) {
      const mp = await criarPixMP(env, { codigo, centavos: total, nome: d.loja.nome });
      if (mp) { await DB.prepare("UPDATE pedidos SET mp_id = ? WHERE codigo = ?").bind(mp.id, codigo).run(); pix.auto = true; pix.copia = mp.copia; }
    }
  }
  return { status: 200, corpo: { ok: true, codigo, linhas, sub: subtotal, desc: desconto, cupom: desconto ? cp.codigo : "", taxa, total, km,
    lat: local ? local.lat : null, lng: local ? local.lng : null, pix } };
}

export async function listarPedidos(DB) {
  const r = await DB.prepare("SELECT codigo, hora, bairro, itens, total, usado, endereco, pago, segredo FROM pedidos ORDER BY hora DESC LIMIT 200").all();
  return r.results.map((p) => ({ codigo: p.codigo, hora: p.hora, bairro: p.bairro, linhas: p.itens.split("\n"), total: p.total, usado: !!p.usado, endereco: p.endereco || "",
    pix: p.segredo ? (p.pago ? "pago" : "aguardando") : "" })).reverse();
}

// A loja confirma o Pix na mão (viu o dinheiro no banco).
export async function confirmarPagamento(DB, codigo) {
  const r = await DB.prepare("UPDATE pedidos SET pago = 1 WHERE codigo = ? AND segredo <> ''").bind(String(codigo)).run();
  return r.meta && r.meta.changes === 1;
}

// O cliente pergunta "já foi pago?". Só responde a quem tem o segredo do pedido.
export async function situacaoPagamento(DB, env, codigo, segredo) {
  const p = await DB.prepare("SELECT codigo, total, pago, segredo, mp_id, checado FROM pedidos WHERE codigo = ?").bind(String(codigo || "")).first();
  if (!p || !p.segredo || String(segredo || "") !== p.segredo) return { ok: false };
  if (p.pago) return { ok: true, pago: true, por: p.pago === 2 ? "sistema" : "loja" };
  if (p.mp_id && mercadoPagoLigado(env) && Date.now() - p.checado >= 3000) {
    await DB.prepare("UPDATE pedidos SET checado = ? WHERE codigo = ?").bind(Date.now(), p.codigo).run();
    if (await pixPagoMP(env, { id: p.mp_id, codigo: p.codigo, centavos: p.total })) {
      await DB.prepare("UPDATE pedidos SET pago = 2 WHERE codigo = ? AND pago = 0").bind(p.codigo).run();
      return { ok: true, pago: true, por: "sistema" };
    }
  }
  return { ok: true, pago: false };
}

export async function marcarUsado(DB, codigo) {
  const r = await DB.prepare("UPDATE pedidos SET usado = 1 WHERE codigo = ?").bind(String(codigo)).run();
  return r.meta && r.meta.changes === 1;
}
