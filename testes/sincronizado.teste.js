import { readFileSync, readdirSync } from "node:fs";
import { teste, iguais, ok } from "./minitest.js";

// As regras compartilhadas existem em UM lugar e são copiadas. Se alguém editar a cópia, este teste avisa.
const copias = ["publico/site", "painel/site"];
teste("regras compartilhadas iguais nas duas lojas e no servidor", () => {
  for (const arquivo of readdirSync("compartilhado").filter((a) => a.endsWith(".js"))) {
    const origem = readFileSync("compartilhado/" + arquivo, "utf8");
    for (const c of copias) iguais(readFileSync(`${c}/compartilhado/${arquivo}`, "utf8"), origem, `${c}/${arquivo} está diferente: rode npm run sincronizar`);
  }
});
teste("base.css igual nos dois sites", () => {
  const origem = readFileSync("compartilhado/base.css", "utf8");
  for (const c of copias) iguais(readFileSync(`${c}/css/base.css`, "utf8"), origem);
});
teste("nenhum script inline nem manipulador inline nas páginas (a CSP bloquearia)", () => {
  for (const c of copias) {
    const html = readFileSync(`${c}/index.html`, "utf8");
    ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), c + ": script inline");
    ok(!/\son(click|submit|load|error|input|change)\s*=/i.test(html), c + ": manipulador inline");
  }
});
