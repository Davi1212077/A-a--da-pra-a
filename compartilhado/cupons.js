/* Regras de cupom (loja, painel e servidor usam esta mesma cópia). */
(function (raiz) {
  "use strict";
  const base = typeof require === "function" ? require("./precos.js") : raiz;
  const precoCopo = base.precoCopo, comboIntacto = base.comboIntacto, acharId = base.acharId;

  // O cupom está ativo e dentro da validade? "hoje" no formato AAAA-MM-DD.
  function cupomValendo(cupom, hoje) {
    return !!cupom && !!cupom.ativo && (!cupom.validade || cupom.validade >= hoje);
  }

  // Quanto o cupom abate (em centavos) para estes copos. Cupom restrito só vale
  // para os tamanhos, bases, combos e adicionais marcados.
  function descontoCupom(cupom, copos, dados) {
    let subtotal = 0, valeSobre = 0;
    const tamanhos = cupom.tamanhos || [], bases = cupom.bases || [];
    const combos = cupom.combos || [], adicionais = cupom.adicionais || [];
    copos.forEach(function (copo) {
      const r = precoCopo(copo, dados), qtd = copo.qtd || 1;
      subtotal += r.total * qtd;
      if (!cupom.restrito) { valeSobre += r.total * qtd; return; }
      const porCombo = combos.indexOf(copo.combo) >= 0 && comboIntacto(copo, acharId(dados.combos, copo.combo));
      const porCopo = (tamanhos.length || bases.length) &&
        (!tamanhos.length || tamanhos.indexOf(copo.tam) >= 0) &&
        (!bases.length || bases.indexOf(copo.base) >= 0);
      if (porCombo || porCopo) { valeSobre += r.total * qtd; return; }
      adicionais.forEach(function (id) { valeSobre += (r.cobrado[id] || 0) * qtd; });
    });
    if (subtotal < (cupom.minimo || 0)) return 0;
    return Math.round(valeSobre * cupom.desconto / 100);
  }

  const regras = { cupomValendo: cupomValendo, descontoCupom: descontoCupom };
  if (typeof module !== "undefined" && module.exports) module.exports = regras;
  else Object.assign(raiz, regras);
})(typeof globalThis !== "undefined" ? globalThis : this);
