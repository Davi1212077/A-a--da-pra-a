/* Copia os arquivos compartilhados para as duas pastas "site", que é de onde o navegador os lê.
   Rode:  node ferramentas/sincronizar.js   (o teste "sincronizado" avisa se esquecer). */
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { gerarCodigoMapa } from "../servidor/mapa-codigo.js";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const origem = join(raiz, "compartilhado");
const destinos = [join(raiz, "publico/site/compartilhado"), join(raiz, "painel/site/compartilhado")];
const arquivos = readdirSync(origem).filter((a) => a.endsWith(".js") && a !== "package.json");
for (const d of destinos) {
  mkdirSync(d, { recursive: true });
  for (const a of arquivos) copyFileSync(join(origem, a), join(d, a));
}
// o CSS base vai junto, na pasta css de cada site
for (const site of ["publico", "painel"]) { mkdirSync(join(raiz, site, "site/css"), { recursive: true }); copyFileSync(join(origem, "base.css"), join(raiz, site, "site/css/base.css")); }
// cópia legível do código do mapa (o painel mostra esta mesma, já com a chave)
writeFileSync(join(raiz, "mapa/Code.gs"), gerarCodigoMapa("COLE_AQUI_A_CHAVE_QUE_O_PAINEL_MOSTRA"));
console.log("Sincronizado:", arquivos.join(", "), "+ base.css + mapa/Code.gs");
