/* Mini ferramenta de testes: teste("o que deve acontecer", async () => { ... }) */
import assert from "node:assert/strict";
export const resultados = { passou: 0, falhou: 0, fila: Promise.resolve(), esperar() { return this.fila; } };
export function teste(nome, funcao) {
  resultados.fila = resultados.fila.then(async () => {
    try { await funcao(); resultados.passou++; console.log("  ok   " + nome); }
    catch (e) { resultados.falhou++; console.log("  FALHOU " + nome + "\n         " + String(e.message).split("\n").slice(0, 4).join("\n         ")); }
  });
}
export const { equal: igual, ok, deepEqual: iguais, notEqual: diferente } = assert;
