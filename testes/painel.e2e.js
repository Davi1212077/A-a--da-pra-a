/* Teste do painel no navegador: senha, produtos, lixeira, foto, loja, conexões e a loja refletindo tudo. */
import { createRequire } from "node:module";
import { iniciar } from "./servidor-local.js";
import { falsearRede } from "./falsos.js";
const { chromium } = createRequire(import.meta.url)("playwright");

let falhas = 0; const erros = [];
const conferir = (nome, certo, detalhe = "") => { console.log((certo ? "ok   " : "FALHOU ") + nome + (certo ? "" : " " + detalhe)); if (!certo) falhas++; };
const srv = await iniciar();
const rede = falsearRede([["script.google.com", () => ({ ok: true, km: 3, lat: -10.2, lng: -48.3, destino: "Rua Teste, Palmas" })]]);
const navegador = await chromium.launch();
const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
await contexto.route(/^https:\/\/(cdnjs|fonts|challenges)/, (r) => r.abort());
const p = await contexto.newPage(); p.setDefaultTimeout(6000);
p.on("pageerror", (e) => erros.push("pageerror: " + e.message));
p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|ERR_FAILED/.test(m.text())) erros.push(m.text()); });
const aviso = (re) => p.waitForFunction((r) => new RegExp(r).test(document.querySelector("#toast").textContent), re.source);
const dados = () => p.evaluate(() => fetch("/api/dados").then((r) => r.json()));
try {
  await p.goto(srv.painel); await p.waitForSelector("#form-entrada");
  conferir("primeira vez pede para criar senha", /Crie a senha/.test(await p.textContent("h2")));
  await p.fill("#senha", "abc"); await p.fill("#senha2", "abc"); await p.click("button[type=submit]");
  await p.waitForFunction(() => document.querySelector("#erro-entrada").textContent.length > 5);
  conferir("senha fraca recusada", true);
  await p.fill("#senha", "Cacau-Roxo-2027x"); await p.fill("#senha2", "Cacau-Roxo-2027x"); await p.click("button[type=submit]");
  await p.waitForSelector("[data-aba=produtos]");
  conferir("entrou no painel e não há botão de voltar à loja", !(await p.textContent("body")).includes("Voltar à loja"));
  conferir("botão Conexões no canto", await p.isVisible("#botao-conexoes"));
  await p.screenshot({ path: "/tmp/painel-pedidos.png" });

  // Produtos
  await p.click("[data-aba=produtos]"); await p.waitForSelector("[data-sub]");
  await p.click("[data-novo=tamanho]");
  await p.fill("[data-c='tamanhos.3.nome']", "Gigante"); await p.fill("[data-c='tamanhos.3.ml']", "1500"); await p.fill("[data-c='tamanhos.3.preco']", "35,50");
  await p.click("[data-sub=bases]"); await p.click("[data-sub=tamanhos]");
  conferir("litros em texto simples", /1,5 L/.test(await p.textContent("#conteudo")));
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  await p.setInputFiles(".foto-rapida input >> nth=0", { name: "t.png", mimeType: "image/png", buffer: png });
  await p.waitForSelector("details[data-id] summary .foto img");
  await p.click("[data-sub=combos]");
  await p.setInputFiles(".foto-rapida input >> nth=0", { name: "c.png", mimeType: "image/png", buffer: png });
  await p.waitForSelector("details[data-id] summary .foto img");
  await p.click("[data-sub=bases]");
  conferir("bases agrupadas", /Açaí/.test(await p.textContent("#conteudo")) && /Sorvetes/.test(await p.textContent("#conteudo")) && /Outras bases/.test(await p.textContent("#conteudo")));
  await p.click("[data-sub=adicionais]");
  const antes = (await dados()).produtos.length;
  // foto: botão "+ Foto" visível já no item fechado
  conferir("botão de foto visível sem abrir o item", await p.isVisible(".foto-rapida >> nth=0"));
  await p.setInputFiles(".foto-rapida input >> nth=0", { name: "f.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64") });
  await p.waitForSelector("details[data-id] summary .foto img");
  conferir("foto enviada aparece no item", true);
  await p.click("details[data-id=morango] summary");
  conferir("lixeira visível no item", await p.isVisible("[data-apagar='produtos.0'], .lixo >> nth=0"));
  const lixo = p.locator(".lixo").first(); await lixo.click();
  conferir("primeiro toque só arma a lixeira", /Apagar\?/.test(await lixo.textContent()));
  await lixo.click();
  await p.click("[data-sub=combos]");
  await p.click("#salvar");
  await p.waitForFunction(() => /Salvo/.test(document.querySelector("#toast").textContent));
  const d = await dados();
  conferir("salvou: tamanho novo (1500 ml, R$ 35,50) e item apagado", d.tamanhos.some((t) => t.nome === "Gigante" && t.ml === 1500 && t.preco === 3550) && d.produtos.length === antes - 1);
  const publico = await (await contexto.request.get(srv.loja + "/api/cardapio")).json();
  conferir("foto de recipiente e de combo salvas e mantidas", /^\/fotos\//.test(d.tamanhos[0].foto) && /^\/fotos\//.test(d.combos[0].foto));
  conferir("a loja mostra o tamanho novo", publico.tamanhos.some((t) => t.nome === "Gigante"));

  // texto malicioso vira texto
  await p.click("[data-aba=loja]"); await p.waitForSelector("[data-c='loja.nome']");
  await p.fill("[data-c='loja.nome']", "<img src=x onerror=window.__x=1>Açaí");
  await p.fill("[data-c='loja.endereco']", "Av. Central, 100, Centro"); await p.fill("[data-c='loja.cidade']", "Palmas");
  await p.click("[data-novo-cupom]"); await p.fill("[data-c='cupons.0.codigo']", "AMIGO10");
  await p.click("#salvar"); await p.waitForFunction(() => /Salvo/.test(document.querySelector("#toast").textContent));
  conferir("nome com HTML não executa", !(await p.evaluate(() => window.__x)));
  conferir("cupom salvo", (await dados()).cupons.some((c) => c.codigo === "AMIGO10"));
  p.once("dialog", (x) => x.accept());

  // frete por distância só depois do mapa
  await p.selectOption("[data-c='loja.freteModo']", "distancia"); await p.click("#salvar"); await aviso(/mapa/i);
  conferir("recusa distância sem mapa testado", true);
  await p.click("#descartar");

  // Conexões
  await p.click("#botao-conexoes"); await p.waitForSelector("[data-passo]");
  await p.click("[data-passo='1']"); await p.waitForSelector("#codigo-mapa");
  conferir("mostra o código do mapa com chave", /CHAVE/.test(await p.inputValue("#codigo-mapa")));
  await p.fill("#link-mapa", "https://evil.example.com/exec"); await p.click("#salvar-link"); await aviso(/não parece/);
  conferir("recusa link que não é do Google", true);
  await p.fill("#link-mapa", "https://script.google.com/macros/s/AKfycbxxx/exec"); await p.click("#salvar-link");
  await p.waitForFunction(() => document.querySelector("#testar-mapa") && !document.querySelector("#testar-mapa").disabled);
  await p.fill("#endereco-teste", "Rua Teste, 10, Palmas"); await p.click("#testar-mapa");
  await p.waitForSelector("text=Cobrança por distância ligada");
  conferir("teste do mapa mostra 3 km = R$ 7,00", /R\$ 7,00/.test(await p.textContent("#resultado-mapa")));
  await p.screenshot({ path: "/tmp/painel-conexoes.png", fullPage: true });
  conferir("sem rolagem lateral", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

  // sair e entrar
  await p.click("[data-aba=loja]"); await p.click("#sair"); await p.waitForSelector("#form-entrada");
  await p.fill("#senha", "errada"); await p.click("button[type=submit]");
  await p.waitForFunction(() => /incorreta/.test(document.querySelector("#erro-entrada").textContent));
  conferir("senha errada recusada", true);
  await p.fill("#senha", "Cacau-Roxo-2027x"); await p.click("button[type=submit]"); await p.waitForSelector("[data-aba=pedidos]");
  conferir("nenhum erro no navegador (inclui CSP)", erros.length === 0, erros.join(" | "));
} finally { rede.restaurar(); await navegador.close(); srv.parar(); }
console.log(falhas ? `\n${falhas} falharam` : "\ntudo certo");
process.exit(falhas ? 1 : 0);
