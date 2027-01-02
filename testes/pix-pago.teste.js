import { teste, igual, ok } from "./minitest.js";
import { criarAmbiente, falsearRede } from "./falsos.js";
import publico from "../publico/src/index.js";
import { confirmarPagamento, listarPedidos } from "../servidor/pedidos.js";

const chamar = (env, caminho, corpo, ip = "2.2.2.2") => publico.fetch(new Request("https://loja.exemplo" + caminho, {
  method: corpo ? "POST" : "GET", headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip }, body: corpo ? JSON.stringify(corpo) : undefined }), env);
const copo = { tam: "m", base: "trad", itens: ["banana"], qtd: 1, colher: true, obs: "", apelido: "" };
const pedir = async (env, pagamento) => (await chamar(env, "/api/pedido", { copos: [copo], modo: "retirada", pagamento })).json();
const status = async (env, codigo, s) => chamar(env, `/api/pedido/pago?codigo=${codigo}&s=${s}`);

teste("Pix: pedido nasce aguardando e só o dono do segredo consulta", async () => {
  const env = await criarAmbiente();
  const p = await pedir(env, "pix");
  ok(p.ok && p.pix && p.pix.segredo.length === 24 && p.pix.auto === false, JSON.stringify(p.pix));
  igual((await status(env, p.codigo, "errado")).status, 404);
  igual((await status(env, p.codigo, "")).status, 404);
  const r = await (await status(env, p.codigo, p.pix.segredo)).json();
  igual(r.ok, true); igual(r.pago, false);
  igual((await listarPedidos(env.DB))[0].pix, "aguardando");
});

teste("Pix: a loja confirma na mão e o cliente é liberado", async () => {
  const env = await criarAmbiente();
  const p = await pedir(env, "pix");
  igual(await confirmarPagamento(env.DB, p.codigo), true);
  const r = await (await status(env, p.codigo, p.pix.segredo)).json();
  igual(r.pago, true); igual(r.por, "loja");
  igual((await listarPedidos(env.DB))[0].pix, "pago");
});

teste("Dinheiro e cartão não têm Pix para confirmar", async () => {
  const env = await criarAmbiente();
  const p = await pedir(env, "dinheiro");
  igual(p.pix, null);
  igual(await confirmarPagamento(env.DB, p.codigo), false);
  igual((await status(env, p.codigo, "x")).status, 404);
});

teste("Mercado Pago: cria a cobrança e libera sozinho quando aprovado (valor e código conferidos)", async () => {
  const env = await criarAmbiente({ MERCADOPAGO_TOKEN: "TOKEN-FALSO" });
  let aprovado = false, valorAprovado = null, codigoDoPedido = "";
  const rede = falsearRede([["api.mercadopago.com/v1/payments", (url, op) => {
    if (op.method === "POST") {
      const corpo = JSON.parse(op.body); codigoDoPedido = corpo.external_reference; valorAprovado = corpo.transaction_amount;
      ok(op.headers.Authorization === "Bearer TOKEN-FALSO" && corpo.payment_method_id === "pix");
      return { id: 987, status: "pending", point_of_interaction: { transaction_data: { qr_code: "00020126PIXDOMP" } } };
    }
    return { id: 987, status: aprovado ? "approved" : "pending", external_reference: codigoDoPedido, transaction_amount: valorAprovado };
  }]]);
  try {
    const p = await pedir(env, "pix");
    igual(p.pix.auto, true); igual(p.pix.copia, "00020126PIXDOMP");
    igual(valorAprovado, p.total / 100);
    let r = await (await status(env, p.codigo, p.pix.segredo)).json();
    igual(r.pago, false);
    aprovado = true;
    await env.DB.prepare("UPDATE pedidos SET checado = 0").run(); // passa o intervalo mínimo entre consultas
    r = await (await status(env, p.codigo, p.pix.segredo)).json();
    igual(r.pago, true); igual(r.por, "sistema");
  } finally { rede.restaurar(); }
});

teste("Mercado Pago: pagamento de outro valor não libera", async () => {
  const env = await criarAmbiente({ MERCADOPAGO_TOKEN: "T" });
  let cod = "";
  const rede = falsearRede([["api.mercadopago.com/v1/payments", (url, op) => {
    if (op.method === "POST") { cod = JSON.parse(op.body).external_reference; return { id: 5, point_of_interaction: { transaction_data: { qr_code: "X" } } }; }
    return { id: 5, status: "approved", external_reference: cod, transaction_amount: 0.01 };
  }]]);
  try {
    const p = await pedir(env, "pix");
    const r = await (await status(env, p.codigo, p.pix.segredo)).json();
    igual(r.pago, false);
  } finally { rede.restaurar(); }
});

teste("Mercado Pago fora do ar: cai para confirmação manual sem quebrar o pedido", async () => {
  const env = await criarAmbiente({ MERCADOPAGO_TOKEN: "T" });
  const rede = falsearRede([["api.mercadopago.com", () => { throw new Error("fora do ar"); }]]);
  try {
    const p = await pedir(env, "pix");
    igual(p.ok, true); igual(p.pix.auto, false);
  } finally { rede.restaurar(); }
});
