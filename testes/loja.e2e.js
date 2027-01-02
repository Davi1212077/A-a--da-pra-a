/* Teste da loja no navegador de verdade (Chromium): jornada do cliente completa. Rode: node --no-warnings testes/loja.e2e.js */
import { createRequire } from "node:module";
import { iniciar } from "./servidor-local.js";
import { falsearRede } from "./falsos.js";
import { gravarConfig, lerCardapio, gravarCardapio } from "../servidor/cardapio.js";
import { createRequire as _cr } from "node:module";
const { crc16Pix } = _cr(import.meta.url)("../compartilhado/pix.js");
const { chromium } = createRequire(import.meta.url)("playwright");

let falhas = 0;
const conferir = (nome, certo, detalhe = "") => { console.log((certo ? "ok   " : "FALHOU ") + nome + (certo ? "" : " " + detalhe)); if (!certo) falhas++; };
const erros = [];
const srv = await iniciar();
let km = 3;
const rede = falsearRede([
  ["viacep.com.br/ws/77000000", () => ({ logradouro: "Rua A", bairro: "Centro", localidade: "Palmas", uf: "TO" })],
  ["viacep.com.br/ws/77500000", () => ({ logradouro: "", bairro: "", localidade: "Cidadezinha", uf: "TO" })],
  ["script.google.com", () => ({ ok: true, km, lat: -10.2, lng: -48.3, destino: "Rua A, 10, Palmas" })]]);
const navegador = await chromium.launch();
async function pagina(largura = 390) {
  const c = await navegador.newContext({ viewport: { width: largura, height: 844 }, geolocation: { latitude: -10.2, longitude: -48.3 }, permissions: ["geolocation"], reducedMotion: "reduce" });
  await c.route(/^https:\/\/(cdnjs|fonts|challenges)/, (r) => r.abort());
  await c.route(/wa\.me|google\.com\/maps/, (r) => r.fulfill({ body: "ok" }));
  const p = await c.newPage(); p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => erros.push("pageerror: " + e.message));
  p.on("console", (m) => { const t = m.text(); if (m.type() === "error" && !/Failed to load resource|ERR_FAILED/.test(t)) erros.push("console: " + t); });
  return p;
}
try {
  await srv.env.DB.prepare("UPDATE tamanhos SET foto = ? WHERE id = ?").bind("/fotos/" + "a".repeat(32) + ".png", "g").run();
  let p = await pagina(); await p.goto(srv.loja);
  await p.waitForSelector("[data-recipiente]");
  conferir("sem botões do herói e sem pista do painel", !(await p.$(".hero button")) && !(await p.textContent("body")).includes("Painel do dono") && !(await p.$("[data-ir=admin]")));
  const titulos = await p.$$eval("#app h2", (h) => h.map((x) => x.textContent));
  conferir("ordem das seções", titulos[0] === "Recipientes" && /Combos/.test(titulos.join("|")), titulos.join("|"));
  await p.screenshot({ path: "/tmp/loja-inicio.png" });

  // jornada: recipiente -> dados com CEP -> copo -> sacola -> pedido
  await p.click("[data-recipiente=g]");
  conferir("clicar no recipiente vai direto para a base", /Escolha a base/.test(await p.textContent("#passo")));
  conferir("sem passo de tamanho nem de dados", !(await p.$("[data-tam]")) && !(await p.$("#cep")));
  conferir("a capa do recipiente usa a foto do dono", /\/fotos\/a{32}\.png/.test(await p.getAttribute("#desenho img.capa", "src")));
  await p.click("[data-item=trad]"); await p.click("#avancar"); await p.click("[data-item=morango]"); await p.click("#avancar"); await p.click("#avancar");
  await p.fill("#apelido", "<img src=x onerror=window.__xss=1>").catch(() => {});
  await p.click("#avancar");
  await p.waitForSelector("#finalizar");
  conferir("copo na sacola", /1/.test(await p.textContent("#qtd-sacola")), await p.textContent("#qtd-sacola"));
  await p.click(".sacola");
  await p.fill("#nome", "Ana <b>"); await p.fill("#fone", "63999990000");
  await p.fill("#cep", "77000000");
  await p.waitForFunction(() => document.querySelector("#rua").value === "Rua A");
  conferir("CEP preenche rua e bairro", (await p.inputValue("#bairro")) === "Centro" && (await p.inputValue("#cep")) === "77000-000");
  await p.fill("#numero", "10"); await p.fill("#ref", "perto da praça");
  conferir("sacola mostra o endereço salvo", (await p.inputValue("#rua")) === "Rua A" && (await p.inputValue("#numero")) === "10");
  conferir("sem XSS", !(await p.evaluate(() => window.__xss)));
  await p.screenshot({ path: "/tmp/loja-sacola.png", fullPage: true });
  conferir("sem rolagem lateral", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(800); // como no celular: o teclado fecha e a tela para de mexer antes do toque
  conferir("botão fala em pagar com Pix", (await p.textContent("#finalizar")).includes("Pix"));
  await p.click("#finalizar"); await p.waitForSelector(".pix-qr svg");
  const codigoPix = await p.inputValue("#pix-codigo"), totalPix = (await srv.env.DB.prepare("SELECT total FROM pedidos").first()).total;
  conferir("Pix: QR na tela e código com a chave, o valor do servidor e o CRC certo",
    codigoPix.includes("davibarreto1389@gmail.com") && codigoPix.includes("54" + String((totalPix / 100).toFixed(2)).length.toString().padStart(2, "0") + (totalPix / 100).toFixed(2)) && codigoPix.slice(-4) === crc16Pix(codigoPix.slice(0, -4)), codigoPix);
  conferir("Pix: mostra o valor do pedido", (await p.textContent(".pix-valor")).replace(/\D/g, "") === String(totalPix));
  await p.screenshot({ path: "/tmp/loja-pix.png", fullPage: true });
  conferir("Pix: botão do WhatsApp trancado até pagar", (await p.locator("#ja-paguei").count()) === 0 && await p.locator("#pix-acao button[disabled]").count() === 1);
  await srv.env.DB.prepare("UPDATE pedidos SET pago = 1").run(); // a loja confirmou
  await p.waitForSelector("#ja-paguei", { timeout: 15000 });
  conferir("Pix: depois de confirmado, o botão libera", /Pagamento confirmado/.test(await p.textContent("#pix-estado")));
  await p.click("#ja-paguei"); await p.waitForSelector("#copia");
  const msg = await p.textContent("pre");
  conferir("mensagem diz que o Pix foi pago e confirmado", /Pix PAGO \(confirmado pela loja\)/.test(msg), msg);
  conferir("mensagem tem CEP, rua, número, referência e mapa", msg.includes("77000-000") && msg.includes("Rua A, 10") && msg.includes("perto da praça") && msg.includes("google.com/maps"), msg);
  conferir("nome com HTML aparece como texto", msg.includes("Ana <b>"));
  const total = Number(msg.match(/Total: R\$ ([\d,]+)/)[1].replace(",", "."));
  const d = await lerCardapio(srv.env.DB, "completo");
  conferir("pedido gravado no banco com o mesmo total", (await srv.env.DB.prepare("SELECT total FROM pedidos").first()).total / 100 === total);
  await p.screenshot({ path: "/tmp/loja-enviado.png", fullPage: true });

  // campos obrigatórios e CEP único
  p = await pagina(); await p.goto(srv.loja); await p.waitForSelector("[data-recipiente]");
  await p.click("[data-recipiente=m]"); await p.click("[data-item=trad]"); await p.click("#avancar"); await p.click("#avancar"); await p.click("#avancar"); await p.click("#avancar");
  await p.click(".sacola"); await p.click("#finalizar");
  const falta = await p.textContent("#falta");
  conferir("avisa o que falta (CEP, bairro, rua, número)", /CEP/.test(falta) && /bairro/.test(falta) && /rua/.test(falta) && /número/.test(falta), falta);
  await p.fill("#cep", "77500000");
  await p.waitForFunction(() => /toda a cidade/.test(document.querySelector("#cep-msg").textContent));
  conferir("CEP único: avisa e deixa digitar a rua", (await p.inputValue("#rua")) === "" && !(await p.isDisabled("#rua")));
  await p.check("[name=semNumero]");
  conferir("sem número desliga o campo", await p.isDisabled("#numero"));
  await p.click("[value=retirada]");
  conferir("retirada esconde o endereço", !(await p.isVisible("#cep")));
  await p.click("[value=entrega]");

  // voltar não perde a sacola
  await p.click("text=← Voltar ao cardápio").catch(() => {});
  conferir("voltar mantém a sacola", /1/.test(await p.textContent("#qtd-sacola")));

  // modo distância
  await gravarConfig(srv.env.DB, "mapaUrl", "https://script.google.com/macros/s/abc/exec"); await gravarConfig(srv.env.DB, "mapaChave", "k");
  await gravarConfig(srv.env.DB, "mapaOk", "sim"); await gravarConfig(srv.env.DB, "freteModo", "distancia"); await gravarConfig(srv.env.DB, "endereco", "Av. Central, 10"); await gravarConfig(srv.env.DB, "cidade", "Palmas");
  p = await pagina(); await p.goto(srv.loja); await p.waitForSelector("[data-recipiente]");
  await p.click("[data-recipiente=m]"); await p.click("[data-item=trad]"); await p.click("#avancar"); await p.click("#avancar"); await p.click("#avancar"); await p.click("#avancar");
  await p.click(".sacola");
  await p.fill("#nome", "Bia"); await p.fill("#fone", "63999990001");
  await p.fill("#cep", "77000000"); await p.waitForFunction(() => document.querySelector("#rua").value === "Rua A");
  await p.fill("#numero", "10");
  await p.waitForSelector("text=Entrega R$ 7,00", { timeout: 8000 });
  conferir("frete por distância: 3 km = R$ 7,00 e total atualizado", (await p.textContent("#contas")).includes("7,00"));
  await p.click("#gps"); await p.waitForSelector("text=Pela sua localização");
  await p.click("#finalizar"); await p.waitForSelector(".pix-qr svg");
  conferir("segundo pedido Pix também fica trancado", await p.locator("#pix-acao button[disabled]").count() === 1);
  await p.click("[data-ir=inicio], .marca"); await p.waitForSelector("[data-recipiente]");
  conferir("voltando ao início aparece o aviso de Pix em andamento", await p.locator(".banner.pendente").count() === 1);
  await p.click(".banner.pendente a"); await p.waitForSelector(".pix-qr svg");
  await srv.env.DB.prepare("UPDATE pedidos SET pago = 2").run(); await p.waitForSelector("#ja-paguei", { timeout: 15000 });
  await p.click("#ja-paguei"); await p.waitForSelector("#copia");
  conferir("pago pelo sistema: mensagem diz confirmado pelo sistema", /confirmado pelo sistema/.test(await p.textContent("pre")));
  const m2 = await p.textContent("pre");
  conferir("mapa do pedido usa a localização", /query=-10\.2/.test(m2) && /3 km/.test(m2), m2);

  // aba "Pedir de novo" na sacola
  p = await pagina(); await p.goto(srv.loja); await p.waitForSelector("[data-recipiente]");
  conferir("início não tem mais o cartão Pedir de novo", (await p.locator("#repetir").count()) === 0);
  await p.click(".sacola"); await p.click("[data-aba=antigos]");
  conferir("aba mostra pedidos antigos (sem nenhum, explica)", /Pedir de novo/.test(await p.textContent("h2")));
  await p.evaluate(() => localStorage.setItem("acai.pedidos", JSON.stringify([{ codigo: "ABCDE", hora: new Date().toISOString(), copos: [{ tam: "m", base: "trad", itens: [], semPo: false, colher: true, obs: "", apelido: "", qtd: 2 }] }])));
  await p.goto(srv.loja); await p.waitForSelector("[data-recipiente]"); await p.click(".sacola"); await p.click("[data-aba=antigos]");
  conferir("aba lista o pedido antigo", /#ABCDE/.test(await p.textContent("article.cartao")));
  await p.click("[data-refazer]"); await p.waitForSelector("#finalizar");
  conferir("refazer coloca 2 copos na sacola e volta para a aba Sacola", (await p.textContent("#qtd-sacola")) === "2" && /Sua sacola/.test(await p.textContent("h2")));

  conferir("nenhum erro no navegador (inclui bloqueios de segurança)", erros.length === 0, erros.join(" | "));
} finally {
  rede.restaurar(); await navegador.close(); srv.parar();
}
console.log(falhas ? `\n${falhas} falharam` : "\ntudo certo");
process.exit(falhas ? 1 : 0);
