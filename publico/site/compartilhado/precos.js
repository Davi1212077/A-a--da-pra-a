/* Regras de preço. É a ÚNICA cópia: a loja, o painel e o servidor usam este arquivo.
   Valores sempre em centavos. No navegador as funções ficam disponíveis pelo nome;
   no servidor entram por "require". */
(function (raiz) {
  "use strict";

  const TIPOS_BASE = { acai: "Açaí", sorvete: "Sorvetes", outro: "Outras bases" };

  // Descobre se uma base é açaí, sorvete ou outra, pelo tipo escolhido ou pelo nome.
  function tipoBase(produto) {
    if (TIPOS_BASE[produto.tipo]) return produto.tipo;
    const nome = String(produto.nome || "").toLowerCase();
    if (nome.indexOf("sorvete") >= 0) return "sorvete";
    return nome.indexOf("açaí") >= 0 || nome.indexOf("acai") >= 0 ? "acai" : "outro";
  }

  function acharId(lista, id) {
    return (lista || []).filter(function (x) { return x.id === id; })[0] || null;
  }

  // O copo ainda é igual ao combo (mesmo tamanho, base e itens)?
  function comboIntacto(copo, combo) {
    return !!combo && copo.tam === combo.tam && copo.base === combo.base &&
      (copo.itens || []).slice().sort().join() === (combo.itens || []).slice().sort().join();
  }

  // Preço de um copo. "dados" tem tamanhos, produtos e combos.
  function precoCopo(copo, dados) {
    const tamanho = acharId(dados.tamanhos, copo.tam) || dados.tamanhos[0];
    const base = acharId(dados.produtos, copo.base);
    let total = tamanho.preco + (base ? base.preco : 0);
    let cobrado = {};
    const usados = { fruta: 0, complemento: 0, calda: 0 };
    (copo.itens || []).forEach(function (id) {
      const produto = acharId(dados.produtos, id);
      if (!produto || id in cobrado) return;
      let valor = produto.preco;
      if (produto.cat in usados) {
        if (usados[produto.cat] < tamanho[produto.cat]) valor = 0; // itens grátis do tamanho
        usados[produto.cat]++;
      }
      cobrado[id] = valor;
      total += valor;
    });
    const combo = acharId(dados.combos, copo.combo);
    let fechado = null;
    if (comboIntacto(copo, combo)) {
      const especial = combo.promo ? combo.precoPromo : combo.preco;
      if (especial > 0) { total = especial; fechado = combo; cobrado = {}; }
    }
    return { total: total, cobrado: cobrado, usados: usados, t: tamanho, fechado: fechado };
  }

  const regras = { TIPOS_BASE: TIPOS_BASE, tipoBase: tipoBase, acharId: acharId, comboIntacto: comboIntacto, precoCopo: precoCopo };
  if (typeof module !== "undefined" && module.exports) module.exports = regras;
  else Object.assign(raiz, regras);
})(typeof globalThis !== "undefined" ? globalThis : this);
