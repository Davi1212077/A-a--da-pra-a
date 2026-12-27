/* Regra do frete por distância. Nunca soma com a taxa do bairro: vale uma só. */
(function (raiz) {
  "use strict";

  // km → taxa em centavos. Cobra o valor inicial até "freteKmIncluso" km
  // e depois "freteKm" por km a mais. Nunca fica abaixo do mínimo.
  function taxaDistancia(km, loja) {
    let extra = Math.max(0, km - Number(loja.freteKmIncluso));
    if (String(loja.freteArredonda) === "sim") extra = Math.ceil(extra - 0.0001);
    return Math.max(Number(loja.freteMinimo), Math.round(Number(loja.freteInicial) + extra * Number(loja.freteKm)));
  }

  const regras = { taxaDistancia: taxaDistancia };
  if (typeof module !== "undefined" && module.exports) module.exports = regras;
  else Object.assign(raiz, regras);
})(typeof globalThis !== "undefined" ? globalThis : this);
