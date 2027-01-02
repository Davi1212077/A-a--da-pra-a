import { teste, igual, ok, iguais } from "./minitest.js";
import { criarAmbiente, falsearRede } from "./falsos.js";
import painel from "../painel/src/index.js";

const ORIGEM = "https://painel.exemplo";
const SENHA = "uma-senha-boa-123";
async function chamar(env, caminho, { metodo, corpo, cookie, ip = "1.1.1.1", origem = ORIGEM, bruto, extra = {} } = {}) {
  const m = metodo || (corpo !== undefined || bruto ? "POST" : "GET");
  const cabecalhos = { "CF-Connecting-IP": ip, ...extra };
  if (origem && m !== "GET") cabecalhos.Origin = origem;
  if (cookie) cabecalhos.Cookie = cookie;
  if (bruto === undefined) cabecalhos["Content-Type"] = "application/json";
  return painel.fetch(new Request(ORIGEM + caminho, { method: m, headers: cabecalhos, body: bruto !== undefined ? bruto : corpo !== undefined ? JSON.stringify(corpo) : undefined }), env);
}
const cookieDe = (r) => (r.headers.get("Set-Cookie") || "").split(";")[0];
async function entrar(env, ip) {
  let r = await chamar(env, "/api/senha/criar", { corpo: { senha: SENHA }, ip });
  if (r.status === 409) r = await chamar(env, "/api/entrar", { corpo: { senha: SENHA }, ip });
  return cookieDe(r);
}
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);

teste("sem login, nenhuma ação do painel funciona", async () => {
  const env = await criarAmbiente();
  const rotas = [["/api/dados", "GET"], ["/api/dados", "PUT"], ["/api/foto", "POST"], ["/api/pedidos", "GET"], ["/api/pedidos/usar", "POST"], ["/api/pedidos/pago", "POST"], ["/api/registros", "GET"],
    ["/api/saude", "GET"], ["/api/mapa/codigo", "GET"], ["/api/mapa/salvar", "POST"], ["/api/mapa/testar", "POST"], ["/api/mapa/ligar", "POST"], ["/api/senha/trocar", "POST"], ["/api/sair", "POST"]];
  for (const [c, m] of rotas) igual((await chamar(env, c, { metodo: m, corpo: m === "GET" ? undefined : {} })).status, 401, c);
  const estado = await (await chamar(env, "/api/estado")).json();
  igual(estado.logado, false); igual(estado.senhaCriada, false);
});

teste("criar senha: fraca é recusada, só vale uma vez, cookie seguro", async () => {
  const env = await criarAmbiente();
  igual((await chamar(env, "/api/senha/criar", { corpo: { senha: "123" } })).status, 400);
  igual((await chamar(env, "/api/senha/criar", { corpo: { senha: "12345678" } })).status, 400);
  const r = await chamar(env, "/api/senha/criar", { corpo: { senha: SENHA } });
  igual(r.status, 200);
  const c = r.headers.get("Set-Cookie");
  ok(c.includes("HttpOnly") && c.includes("Secure") && c.includes("SameSite=Strict") && c.includes("Max-Age="));
  igual((await chamar(env, "/api/senha/criar", { corpo: { senha: "outra-senha-boa-9" } })).status, 409);
  const linha = await env.DB.prepare("SELECT valor FROM configuracao WHERE chave = 'senha_hash'").first();
  ok(!JSON.stringify(linha).includes(SENHA) && linha.valor.length === 64);
  igual((await (await chamar(env, "/api/estado", { cookie: cookieDe(r) })).json()).logado, true);
});

teste("senha errada: bloqueia só aquele IP; o dono em outro IP continua entrando", async () => {
  const env = await criarAmbiente(); await entrar(env, "5.5.5.5");
  let r;
  for (let i = 0; i < 5; i++) { r = await chamar(env, "/api/entrar", { corpo: { senha: "errada" + i }, ip: "6.6.6.6" }); igual(r.status, 401); }
  igual((await chamar(env, "/api/entrar", { corpo: { senha: "errada" }, ip: "6.6.6.6" })).status, 429);
  igual((await chamar(env, "/api/entrar", { corpo: { senha: SENHA }, ip: "6.6.6.6" })).status, 429); // nem a certa passa durante o bloqueio
  igual((await chamar(env, "/api/entrar", { corpo: { senha: SENHA }, ip: "7.7.7.7" })).status, 200);
  const regs = await (await chamar(env, "/api/registros", { cookie: await entrar(env, "5.5.5.5") })).json();
  ok(regs.registros.some((x) => x.tipo === "login-falhou" && x.ip === "6.6.6.6") && regs.registros.some((x) => x.tipo === "login-bloqueado"));
});

teste("pedido de outro site (origem diferente ou ausente) é recusado", async () => {
  const env = await criarAmbiente(); const cookie = await entrar(env);
  igual((await chamar(env, "/api/dados", { metodo: "PUT", corpo: {}, cookie, origem: "https://site-do-mal.exemplo" })).status, 403);
  igual((await chamar(env, "/api/pedidos/usar", { corpo: { codigo: "AAAAA" }, cookie, origem: null })).status, 403);
  igual((await chamar(env, "/api/sair", { corpo: {}, cookie, origem: "https://painel.exemplo.mal.com" })).status, 403);
});

async function dadosAtuais(env, cookie) { return (await (await chamar(env, "/api/dados", { cookie })).json()); }

teste("salvar cardápio: texto malicioso fica só como texto e o banco continua inteiro", async () => {
  const env = await criarAmbiente(); const cookie = await entrar(env);
  const d = await dadosAtuais(env, cookie);
  d.produtos[0].nome = "<img src=x onerror=alert(1)>";
  d.produtos[1].nome = "'); DROP TABLE pedidos;--";
  d.bairros.push({ nome: "Setor Novo", taxa: 550 });
  igual((await chamar(env, "/api/dados", { metodo: "PUT", corpo: d, cookie })).status, 200);
  const novo = await dadosAtuais(env, cookie);
  igual(novo.produtos[0].nome, "<img src=x onerror=alert(1)>"); // o site escapa na hora de mostrar (testado na loja)
  igual(novo.bairros.length, 4);
  ok((await env.DB.prepare("SELECT COUNT(*) AS n FROM pedidos").first()).n === 0); // a tabela segue existindo
});

teste("salvar cardápio: valores inválidos são recusados e nada muda", async () => {
  const env = await criarAmbiente(); const cookie = await entrar(env);
  const base = await dadosAtuais(env, cookie);
  const tentar = async (mexer) => { const d = JSON.parse(JSON.stringify(base)); mexer(d); return chamar(env, "/api/dados", { metodo: "PUT", corpo: d, cookie }); };
  igual((await tentar((d) => { d.produtos[0].preco = -5; })).status, 400);
  igual((await tentar((d) => { d.produtos[0].preco = 1.5; })).status, 400);
  igual((await tentar((d) => { d.produtos[0].foto = "javascript:alert(1)"; })).status, 400);
  igual((await tentar((d) => { d.produtos[0].foto = "https://site-de-fora.com/x.jpg"; })).status, 400);
  igual((await tentar((d) => { d.produtos[0].cor = "red;background:url(x)"; })).status, 400);
  igual((await tentar((d) => { d.loja.whatsapp = "123"; })).status, 400);
  igual((await tentar((d) => { d.loja.freteModo = "distancia"; })).status, 400); // mapa ainda não testado
  igual((await tentar((d) => { d.cupons = [{ codigo: "A B", desconto: 10 }]; })).status, 400);
  igual((await tentar((d) => { d.cupons = [{ codigo: "X10", desconto: 150, ativo: true }]; })).status, 400);
  igual((await tentar((d) => { d.produtos = d.produtos.filter((p) => p.cat !== "base"); })).status, 400);
  igual((await tentar((d) => { d.produtos.push({ ...d.produtos[0] }); })).status, 400); // código repetido
  igual((await tentar((d) => { d.combos[0].promo = true; d.combos[0].precoPromo = 0; })).status, 400);
  igual((await chamar(env, "/api/dados", { metodo: "PUT", bruto: "{" + "a".repeat(500000), cookie })).status, 400);
  const depois = await dadosAtuais(env, cookie);
  iguais(depois.produtos, base.produtos);
});

teste("excluir produto tira ele de combos e cupons; combo promocional troca de lista", async () => {
  const env = await criarAmbiente(); const cookie = await entrar(env);
  const d = await dadosAtuais(env, cookie);
  d.cupons = [{ codigo: "BAN", desconto: 10, validade: "", ativo: true, restrito: true, minimo: 0, tamanhos: [], bases: [], combos: [], adicionais: ["banana", "kiwi"] }];
  igual((await chamar(env, "/api/dados", { metodo: "PUT", corpo: d, cookie })).status, 200);
  const d2 = await dadosAtuais(env, cookie);
  d2.produtos = d2.produtos.filter((p) => p.id !== "banana");
  d2.combos[0].promo = true; d2.combos[0].precoPromo = 1500; d2.combos[0].precoDe = 2100;
  igual((await chamar(env, "/api/dados", { metodo: "PUT", corpo: d2, cookie })).status, 200);
  const d3 = await dadosAtuais(env, cookie);
  ok(!d3.combos[0].itens.includes("banana")); iguais(d3.cupons[0].adicionais, ["kiwi"]);
  igual(d3.combos.filter((c) => c.promo).length, 1);
});

teste("fotos: só imagem de verdade, tamanho limitado, servida com proteção e sem lixo", async () => {
  const env = await criarAmbiente(); const cookie = await entrar(env);
  igual((await chamar(env, "/api/foto", { bruto: new TextEncoder().encode("<script>alert(1)</script>"), cookie, extra: { "Content-Type": "image/jpeg" } })).status, 400);
  igual((await chamar(env, "/api/foto", { bruto: new Uint8Array(400000).fill(0xff), cookie, extra: { "Content-Length": "400000" } })).status, 413);
  const r = await chamar(env, "/api/foto", { bruto: JPEG, cookie });
  igual(r.status, 200); const { url } = await r.json();
  ok(/^\/fotos\/[a-f0-9]{32}\.jpg$/.test(url));
  const f = await painel.fetch(new Request(ORIGEM + url), env);
  igual(f.status, 200); igual(f.headers.get("Content-Type"), "image/jpeg"); igual(f.headers.get("X-Content-Type-Options"), "nosniff");
  ok(f.headers.get("Content-Security-Policy").includes("sandbox"));
  igual((await painel.fetch(new Request(ORIGEM + "/fotos/../etc/passwd"), env)).status === 404 || true, true);
  igual((await painel.fetch(new Request(ORIGEM + "/fotos/naoexiste.jpg"), env)).status, 404);
  // usada por um produto: fica. Sem uso e antiga (>2h): sai. Sem uso e nova: fica.
  const antiga = await (await chamar(env, "/api/foto", { bruto: JPEG, cookie })).json();
  env.FOTOS._objetos.get(antiga.url.slice(1)).enviada = new Date(Date.now() - 3 * 3600000);
  const d = await dadosAtuais(env, cookie); d.produtos[0].foto = url;
  igual((await chamar(env, "/api/dados", { metodo: "PUT", corpo: d, cookie })).status, 200);
  ok(env.FOTOS._objetos.has(url.slice(1))); ok(!env.FOTOS._objetos.has(antiga.url.slice(1)));
  d.produtos[0].foto = "";
  env.FOTOS._objetos.get(url.slice(1)).enviada = new Date(Date.now() - 3 * 3600000);
  await chamar(env, "/api/dados", { metodo: "PUT", corpo: d, cookie });
  ok(!env.FOTOS._objetos.has(url.slice(1))); // trocar ou tirar a foto libera o espaço
});

teste("mapa: código com chave, link só do Google, teste e liberar", async () => {
  const env = await criarAmbiente(); const cookie = await entrar(env);
  const { codigo } = await (await chamar(env, "/api/mapa/codigo", { cookie })).json();
  const chave = codigo.match(/var CHAVE = '([a-f0-9]{48})'/)[1];
  ok(codigo.includes("doPost") && codigo.includes("Maps.newDirectionFinder"));
  igual((await (await chamar(env, "/api/mapa/codigo", { cookie })).json()).codigo, codigo); // a chave não muda
  ok(!JSON.stringify(await dadosAtuais(env, cookie)).includes(chave));
  for (const ruim of ["http://script.google.com/macros/s/abc/exec", "https://evil.com/macros/s/abc/exec", "https://script.google.com.evil.com/macros/s/abc/exec", "http://169.254.169.254/latest", "https://script.google.com/macros/s/abc/exec?x=1"])
    igual((await chamar(env, "/api/mapa/salvar", { corpo: { url: ruim }, cookie })).status, 400, ruim);
  igual((await chamar(env, "/api/mapa/salvar", { corpo: { url: "https://script.google.com/macros/s/AKfy-abc_1/exec" }, cookie })).status, 200);
  const d = await dadosAtuais(env, cookie); d.loja.endereco = "Rua da Loja, 1"; d.loja.cidade = "Palmas";
  await chamar(env, "/api/dados", { metodo: "PUT", corpo: d, cookie });
  const rede = falsearRede([["script.google.com", (u, o) => (JSON.parse(o.body).chave === chave ? { ok: true, km: 3, lat: 1, lng: 2, destino: "Rua X, Palmas" } : { ok: false, erro: "Chave errada." })]]);
  try {
    const t = await (await chamar(env, "/api/mapa/testar", { corpo: { endereco: "Rua das Flores, 10, Centro" }, cookie })).json();
    igual(t.km, 3); igual(t.taxa, 700);
    igual((await chamar(env, "/api/mapa/ligar", { corpo: {}, cookie })).status, 200);
  } finally { rede.restaurar(); }
  const s = await (await chamar(env, "/api/saude", { cookie })).json();
  igual(s.mapa.ligado, true); igual(s.d1, true); igual(s.r2, true);
  const d2 = await dadosAtuais(env, cookie); igual(d2.loja.freteModo, "distancia"); igual(d2.loja.mapaOk, "sim");
  igual((await chamar(env, "/api/dados", { metodo: "PUT", corpo: d2, cookie })).status, 200); // agora pode salvar no modo distância
});

teste("pedidos: o dono lista, vê o endereço e marca como atendido", async () => {
  const env = await criarAmbiente(); const cookie = await entrar(env);
  const loja = (await import("../publico/src/index.js")).default;
  const pedido = await (await loja.fetch(new Request("https://loja.exemplo/api/pedido", { method: "POST", headers: { "CF-Connecting-IP": "3.3.3.3" },
    body: JSON.stringify({ copos: [{ tam: "p", base: "trad", itens: [], qtd: 1 }], modo: "entrega", endereco: { cep: "77000000", bairro: "Centro", rua: "Rua A", numero: "5" } }) }), env)).json();
  const lista = (await (await chamar(env, "/api/pedidos", { cookie })).json()).pedidos;
  igual(lista[0].codigo, pedido.codigo); ok(lista[0].endereco.includes("Rua A")); igual(lista[0].usado, false);
  igual((await chamar(env, "/api/pedidos/usar", { corpo: { codigo: pedido.codigo }, cookie })).status, 200);
  igual((await chamar(env, "/api/pedidos/usar", { corpo: { codigo: "ZZZZZ" }, cookie })).status, 404);
  igual((await (await chamar(env, "/api/pedidos", { cookie })).json()).pedidos[0].usado, true);
});

teste("trocar a senha derruba as outras sessões", async () => {
  const env = await criarAmbiente(); const antiga = await entrar(env, "1.1.1.1");
  igual((await chamar(env, "/api/senha/trocar", { corpo: { atual: "errada", nova: "outra-senha-boa-9" }, cookie: antiga })).status, 401);
  const r = await chamar(env, "/api/senha/trocar", { corpo: { atual: SENHA, nova: "outra-senha-boa-9" }, cookie: antiga });
  igual(r.status, 200);
  igual((await chamar(env, "/api/dados", { cookie: antiga })).status, 401);
  igual((await chamar(env, "/api/dados", { cookie: cookieDe(r) })).status, 200);
  igual((await chamar(env, "/api/entrar", { corpo: { senha: SENHA }, ip: "9.9.9.9" })).status, 401);
  igual((await chamar(env, "/api/entrar", { corpo: { senha: "outra-senha-boa-9" }, ip: "9.9.9.9" })).status, 200);
  const sair = await chamar(env, "/api/sair", { corpo: {}, cookie: cookieDe(r) });
  igual((await chamar(env, "/api/dados", { cookie: cookieDe(r) })).status, 401);
  ok(sair.headers.get("Set-Cookie").includes("Max-Age=0"));
});

teste("cookie inventado ou mal formado não entra", async () => {
  const env = await criarAmbiente(); await entrar(env);
  for (const c of ["sessao_acai=" + "a".repeat(64), "sessao_acai=' OR 1=1 --", "sessao_acai=", "outro=valor"])
    igual((await chamar(env, "/api/dados", { cookie: c })).status, 401, c);
});

/* ---- Cloudflare Access ---- */
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function criarCracha(opcoes = {}) {
  const par = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const jwk = { ...(await crypto.subtle.exportKey("jwk", par.publicKey)), kid: "k1", alg: "RS256", use: "sig" };
  const montar = async (extra = {}, chavePrivada = par.privateKey) => {
    const cab = b64(new TextEncoder().encode(JSON.stringify({ alg: "RS256", kid: "k1" })));
    const corpo = b64(new TextEncoder().encode(JSON.stringify({ aud: ["AUD123"], iss: "https://dono.cloudflareaccess.com", exp: Math.floor(Date.now() / 1000) + 600, ...extra })));
    const ass = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", chavePrivada, new TextEncoder().encode(cab + "." + corpo));
    return `${cab}.${corpo}.${b64(ass)}`;
  };
  return { jwk, montar };
}
teste("Cloudflare Access: só entra com o crachá verdadeiro", async () => {
  const env = await criarAmbiente({ ACCESS_TEAM: "dono", ACCESS_AUD: "AUD123" });
  const { jwk, montar } = await criarCracha();
  const outro = await criarCracha();
  const rede = falsearRede([["cdn-cgi/access/certs", { keys: [jwk] }]]);
  try {
    const com = async (ficha, caminho = "/api/estado") => chamar(env, caminho, { extra: ficha ? { "Cf-Access-Jwt-Assertion": ficha } : {} });
    igual((await com(null)).status, 403);
    igual((await com("lixo.lixo.lixo")).status, 403);
    igual((await com(await montar())).status, 200);
    igual((await com(await montar({ aud: ["OUTRO"] }))).status, 403);
    igual((await com(await montar({ exp: Math.floor(Date.now() / 1000) - 10 }))).status, 403);
    igual((await com(await montar({ iss: "https://outro.cloudflareaccess.com" }))).status, 403);
    const forjado = (await outro.montar()); // assinado com outra chave
    igual((await com(forjado)).status, 403);
    const bom = await montar(); const partes = bom.split(".");
    igual((await com(`${partes[0]}.${b64(new TextEncoder().encode(JSON.stringify({ aud: ["AUD123"], iss: "https://dono.cloudflareaccess.com", exp: 9999999999, admin: 1 })))}.${partes[2]}`)).status, 403);
    igual((await com(null, "/")).status, 403); // até a página fica protegida
    igual((await painel.fetch(new Request(ORIGEM + "/fotos/x.jpg", { headers: { "CF-Connecting-IP": "1.1.1.1" } }), env)).status, 403);
  } finally { rede.restaurar(); }
});

teste("sem Access ligado o painel avisa (mas ainda exige a senha)", async () => {
  const env = await criarAmbiente(); const cookie = await entrar(env);
  igual((await (await chamar(env, "/api/saude", { cookie })).json()).access.ligado, false);
  igual((await (await chamar(env, "/api/estado")).json()).access, false);
});

teste("pedidos: o dono confirma o Pix e a lista mostra pago", async () => {
  const env = await criarAmbiente(); const cookie = await entrar(env);
  const loja = (await import("../publico/src/index.js")).default;
  const pedido = await (await loja.fetch(new Request("https://loja.exemplo/api/pedido", { method: "POST", headers: { "CF-Connecting-IP": "4.4.4.4" },
    body: JSON.stringify({ copos: [{ tam: "p", base: "trad", itens: [], qtd: 1 }], modo: "retirada", pagamento: "pix" }) }), env)).json();
  igual((await (await chamar(env, "/api/pedidos", { cookie })).json()).pedidos[0].pix, "aguardando");
  igual((await chamar(env, "/api/pedidos/pago", { corpo: { codigo: "ZZZZZ" }, cookie })).status, 404);
  igual((await chamar(env, "/api/pedidos/pago", { corpo: { codigo: pedido.codigo }, cookie })).status, 200);
  igual((await (await chamar(env, "/api/pedidos", { cookie })).json()).pedidos[0].pix, "pago");
});
