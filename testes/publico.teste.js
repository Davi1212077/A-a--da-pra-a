import { teste, igual, ok, iguais } from "./minitest.js";
import { criarAmbiente, falsearRede } from "./falsos.js";
import publico from "../publico/src/index.js";
import precos from "../compartilhado/precos.js";
import { gravarConfig, lerCardapio } from "../servidor/cardapio.js";

const chamar = (env, caminho, corpo, ip = "1.1.1.1", metodo) => publico.fetch(new Request("https://loja.exemplo" + caminho, {
  method: metodo || (corpo ? "POST" : "GET"), headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip }, body: corpo ? JSON.stringify(corpo) : undefined }), env);
const lerJson = async (r) => r.json();
const enderecoBom = { cep: "77000-000", bairro: "Centro", rua: "Rua das Flores", numero: "10", semNumero: false, referencia: "perto da praça" };
const copoMedio = { tam: "m", base: "trad", itens: ["banana", "morango"], qtd: 2, colher: true, obs: "", apelido: "" };

teste("cardápio público vem do banco e não vaza segredos", async () => {
  const env = await criarAmbiente();
  await gravarConfig(env.DB, "mapaChave", "SEGREDO123"); await gravarConfig(env.DB, "mapaUrl", "https://script.google.com/macros/s/x/exec");
  await gravarConfig(env.DB, "senha_hash", "HASHSECRETO");
  const texto = await (await chamar(env, "/api/cardapio")).text();
  ok(!texto.includes("SEGREDO123") && !texto.includes("HASHSECRETO") && !texto.includes("script.google.com"));
  const d = JSON.parse(texto);
  igual(d.ok, true); igual(d.produtos.length, 22); igual(d.tamanhos.length, 3); igual(d.combos.length, 4); igual(d.bairros.length, 3);
  ok(!("lojaLocal" in d.loja) && !("diasGuardarEndereco" in d.loja));
});

teste("pedido por bairro: total igual ao das regras e código de 5 letras", async () => {
  const env = await criarAmbiente();
  const d = await lerCardapio(env.DB, "completo");
  const esperado = precos.precoCopo(copoMedio, d).total * 2 + 400;
  const r = await chamar(env, "/api/pedido", { copos: [copoMedio], modo: "entrega", endereco: enderecoBom, total: 1, preco: 1 });
  const p = await lerJson(r);
  igual(r.status, 200); igual(p.total, esperado); ok(/^[A-Z]{5}$/.test(p.codigo)); igual(p.taxa, 400);
  const linha = await env.DB.prepare("SELECT endereco, bairro FROM pedidos WHERE codigo = ?").bind(p.codigo).first();
  ok(linha.endereco.includes("Rua das Flores") && linha.endereco.includes("77000-000") && linha.endereco.includes("perto da praça"));
});

teste("o servidor ignora preço enviado e recusa sacola absurda", async () => {
  const env = await criarAmbiente();
  const dobro = { ...copoMedio, qtd: 500, preco: 1 };
  const p = await lerJson(await chamar(env, "/api/pedido", { copos: [dobro], modo: "retirada" }));
  const d = await lerCardapio(env.DB, "completo");
  igual(p.total, precos.precoCopo({ ...copoMedio, qtd: 20 }, d).total * 20);
  igual((await chamar(env, "/api/pedido", { copos: Array(31).fill(copoMedio), modo: "retirada" }, "2.2.2.2")).status, 400);
  igual((await chamar(env, "/api/pedido", { copos: [{ ...copoMedio, base: "inexistente" }], modo: "retirada" }, "3.3.3.3")).status, 400);
  igual((await chamar(env, "/api/pedido", { copos: [{ ...copoMedio, itens: ["banana", "x'; DROP TABLE pedidos;--"] }], modo: "retirada" }, "4.4.4.4")).status, 400);
});

teste("endereço de entrega: CEP, bairro, rua e número são obrigatórios", async () => {
  const env = await criarAmbiente();
  const tentar = async (e, ip) => lerJson(await chamar(env, "/api/pedido", { copos: [copoMedio], modo: "entrega", endereco: e }, ip));
  ok((await tentar({ ...enderecoBom, cep: "123" }, "5.5.5.1")).erro.includes("CEP"));
  ok((await tentar({ ...enderecoBom, bairro: "" }, "5.5.5.2")).erro.includes("bairro"));
  ok((await tentar({ ...enderecoBom, rua: "" }, "5.5.5.3")).erro.includes("rua"));
  ok((await tentar({ ...enderecoBom, numero: "" }, "5.5.5.4")).erro.includes("número"));
  igual((await tentar({ ...enderecoBom, numero: "", semNumero: true }, "5.5.5.5")).ok, true);
  ok((await tentar({ ...enderecoBom, bairro: "Bairro Que Não Atendemos" }, "5.5.5.6")).erro.includes("não atendido"));
  igual((await tentar({ ...enderecoBom, bairro: "setor  norte" }, "5.5.5.7")).taxa, 600); // ignora acento e maiúscula
});

teste("cupom restrito só vale para o tamanho marcado e cupom vencido não vale", async () => {
  const env = await criarAmbiente();
  const base = await lerCardapio(env.DB, "completo");
  const { gravarCardapio } = await import("../servidor/cardapio.js");
  base.cupons = [
    { codigo: "SOG", desconto: 50, validade: "", ativo: true, restrito: true, minimo: 0, tamanhos: ["g"], bases: [], combos: [], adicionais: [] },
    { codigo: "VELHO", desconto: 50, validade: "2020-01-01", ativo: true, restrito: false, minimo: 0, tamanhos: [], bases: [], combos: [], adicionais: [] }];
  await gravarCardapio(env.DB, base);
  const pedir = async (cupom, tam, ip) => lerJson(await chamar(env, "/api/pedido", { copos: [{ ...copoMedio, tam, qtd: 1 }], modo: "retirada", cupom }, ip));
  igual((await pedir("SOG", "m", "6.6.6.1")).desc, 0);
  ok((await pedir("SOG", "g", "6.6.6.2")).desc > 0);
  igual((await pedir("VELHO", "m", "6.6.6.3")).desc, 0);
  const publicos = (await lerJson(await chamar(env, "/api/cardapio"))).cupons.map((c) => c.codigo);
  iguais(publicos, ["SOG"]);
});

teste("frete por distância: 3 km = R$ 7,00, usa cache e respeita o limite de km", async () => {
  const env = await criarAmbiente();
  await gravarConfig(env.DB, "mapaUrl", "https://script.google.com/macros/s/abc/exec"); await gravarConfig(env.DB, "mapaChave", "chave");
  await gravarConfig(env.DB, "mapaOk", "sim"); await gravarConfig(env.DB, "freteModo", "distancia");
  await gravarConfig(env.DB, "endereco", "Rua da Loja, 1"); await gravarConfig(env.DB, "cidade", "Palmas");
  let km = 3;
  const rede = falsearRede([["script.google.com", () => ({ ok: true, km, lat: -10.1, lng: -48.3, destino: "Rua das Flores, 10, Palmas" })]]);
  try {
    const q = { rua: "Rua das Flores", numero: "10", bairro: "Centro", cep: "77000000" };
    const r1 = await lerJson(await chamar(env, "/api/frete", q));
    igual(r1.km, 3); igual(r1.taxa, 700);
    await lerJson(await chamar(env, "/api/frete", q));
    igual(rede.chamadas.filter((c) => c.url.includes("script.google.com")).length, 1);
    km = 20;
    const longe = await lerJson(await chamar(env, "/api/frete", { ...q, rua: "Rua Distante" }));
    igual(longe.ok, false); ok(longe.erro.includes("Entregamos até"));
    km = 3;
    const p = await lerJson(await chamar(env, "/api/pedido", { copos: [copoMedio], modo: "entrega", endereco: enderecoBom, local: { lat: -10.2, lng: -48.2 } }, "7.7.7.7"));
    igual(p.ok, true); igual(p.taxa, 700); igual(p.km, 3); igual(p.lat, -10.2); // a taxa do bairro não soma
    const d = await lerCardapio(env.DB, "completo");
    igual(p.total, precos.precoCopo(copoMedio, d).total * 2 + 700);
  } finally { rede.restaurar(); }
});

teste("se o mapa falhar, o pedido usa a taxa do bairro (reserva) quando o cliente escolhe", async () => {
  const env = await criarAmbiente();
  await gravarConfig(env.DB, "mapaUrl", "https://script.google.com/macros/s/abc/exec"); await gravarConfig(env.DB, "mapaChave", "chave");
  await gravarConfig(env.DB, "mapaOk", "sim"); await gravarConfig(env.DB, "freteModo", "distancia"); await gravarConfig(env.DB, "freteMax", "0");
  const rede = falsearRede([["script.google.com", () => { throw new Error("fora do ar"); }]]);
  try {
    const sem = await lerJson(await chamar(env, "/api/pedido", { copos: [copoMedio], modo: "entrega", endereco: enderecoBom }, "8.8.8.1"));
    igual(sem.ok, false); ok(sem.erro.includes("mapa"));
    const com = await lerJson(await chamar(env, "/api/pedido", { copos: [copoMedio], modo: "entrega", endereco: enderecoBom, usarBairro: true }, "8.8.8.2"));
    igual(com.ok, true); igual(com.taxa, 400);
  } finally { rede.restaurar(); }
});

teste("CEP: consulta, guarda e avisa quando a cidade tem CEP único", async () => {
  const env = await criarAmbiente();
  const rede = falsearRede([["viacep.com.br/ws/77000000", () => ({ logradouro: "Rua A", bairro: "Centro", localidade: "Palmas", uf: "TO" })],
    ["viacep.com.br/ws/77500000", () => ({ logradouro: "", bairro: "", localidade: "Cidadezinha", uf: "TO" })],
    ["viacep.com.br/ws/00000000", () => ({ erro: true })]]);
  try {
    const a = await lerJson(await chamar(env, "/api/cep?cep=77000-000"));
    igual(a.rua, "Rua A"); igual(a.unico, false);
    await chamar(env, "/api/cep?cep=77000000");
    igual(rede.chamadas.length, 1); // segunda vez veio do banco
    igual((await lerJson(await chamar(env, "/api/cep?cep=77500000"))).unico, true);
    igual((await chamar(env, "/api/cep?cep=00000000")).status, 404);
    igual((await chamar(env, "/api/cep?cep=12")).status, 404);
  } finally { rede.restaurar(); }
});

teste("limite de pedidos por IP e verificação anti-robô (Turnstile)", async () => {
  const env = await criarAmbiente();
  let ultimo;
  for (let i = 0; i < 9; i++) ultimo = await chamar(env, "/api/pedido", { copos: [copoMedio], modo: "retirada" }, "9.9.9.9");
  igual(ultimo.status, 429);
  igual((await chamar(env, "/api/pedido", { copos: [copoMedio], modo: "retirada" }, "9.9.9.10")).status, 200); // outro IP segue normal
  const env2 = await criarAmbiente({ TURNSTILE_SECRET: "segredo" });
  const rede = falsearRede([["turnstile", (u, o) => ({ success: String(o.body).includes("response=bom") })]]);
  try {
    igual((await chamar(env2, "/api/pedido", { copos: [copoMedio], modo: "retirada" }, "9.9.9.11")).status, 403);
    igual((await chamar(env2, "/api/pedido", { copos: [copoMedio], modo: "retirada", turnstile: "ruim" }, "9.9.9.12")).status, 403);
    igual((await chamar(env2, "/api/pedido", { copos: [copoMedio], modo: "retirada", turnstile: "bom" }, "9.9.9.13")).status, 200);
  } finally { rede.restaurar(); }
});

teste("rotas inexistentes e de administrador não existem na loja", async () => {
  const env = await criarAmbiente();
  for (const [c, m] of [["/api/dados", "GET"], ["/api/entrar", "POST"], ["/api/pedidos", "GET"], ["/api/foto", "POST"], ["/api/mapa/codigo", "GET"], ["/admin", "GET"]]) {
    const r = await chamar(env, c, m === "POST" ? { senha: "x" } : undefined, "10.0.0.1", m);
    ok(r.status === 404 || (c === "/admin" && r.status === 200), `${c} respondeu ${r.status}`);
    if (c !== "/admin") igual(r.status, 404);
  }
  igual((await chamar(env, "/api/pedido", undefined, "10.0.0.2", "GET")).status, 404);
  igual((await chamar(env, "/api/cardapio", { a: 1 }, "10.0.0.3", "DELETE")).status, 404);
});

teste("pedidos antigos perdem o endereço (guardamos só alguns dias)", async () => {
  const env = await criarAmbiente();
  const p = await lerJson(await chamar(env, "/api/pedido", { copos: [copoMedio], modo: "entrega", endereco: enderecoBom }, "11.0.0.1"));
  await env.DB.prepare("UPDATE pedidos SET hora = ? WHERE codigo = ?").bind(new Date(Date.now() - 5 * 86400000).toISOString(), p.codigo).run();
  await chamar(env, "/api/pedido", { copos: [copoMedio], modo: "retirada" }, "11.0.0.2");
  igual((await env.DB.prepare("SELECT endereco FROM pedidos WHERE codigo = ?").bind(p.codigo).first()).endereco, null);
});
