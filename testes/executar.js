/* Roda todos os arquivos *.teste.js desta pasta e mostra o resultado. */
import { readdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { resultados } from "./minitest.js";

const pasta = dirname(fileURLToPath(import.meta.url));
const filtro = process.argv[2] || "";
for (const arquivo of readdirSync(pasta).filter((a) => a.endsWith(".teste.js") && a.includes(filtro)).sort()) {
  console.log("\n# " + arquivo);
  await import(pathToFileURL(join(pasta, arquivo)).href);
}
await resultados.esperar();
console.log(`\n${resultados.passou} passaram, ${resultados.falhou} falharam`);
process.exit(resultados.falhou ? 1 : 0);
