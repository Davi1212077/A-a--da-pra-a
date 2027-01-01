/* Pix "copia e cola" (BR Code estático): chave + valor + nome da loja + cidade + código do pedido. */
(function (raiz) {
  "use strict";
  function crc16(s) {
    let c = 0xffff;
    for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; }
    return c.toString(16).toUpperCase().padStart(4, "0");
  }
  const campo = (id, v) => id + String(v.length).padStart(2, "0") + v;
  // maiúsculas, sem acento e só letras/números/espaço, no limite de tamanho
  const limpar = (t, max) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9 ]/g, "").trim().slice(0, max);

  // valor em centavos. Devolve o texto do Pix, ou "" se faltar chave/valor.
  function montarPix(o) {
    const chave = String(o.chave || "").trim(), centavos = Math.round(Number(o.centavos));
    if (!chave || !(centavos > 0)) return "";
    const conta = campo("00", "br.gov.bcb.pix") + campo("01", chave);
    const txid = String(o.txid || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
    const sem = campo("00", "01") + campo("01", "12") + campo("26", conta) + campo("52", "0000") + campo("53", "986") +
      campo("54", (centavos / 100).toFixed(2)) + campo("58", "BR") + campo("59", limpar(o.nome, 25) || "LOJA") +
      campo("60", limpar(o.cidade, 15) || "BRASIL") + campo("62", campo("05", txid)) + "6304";
    return sem + crc16(sem);
  }

  const regras = { montarPix: montarPix, crc16Pix: crc16 };
  if (typeof module !== "undefined" && module.exports) module.exports = regras;
  else Object.assign(raiz, regras);
})(typeof globalThis !== "undefined" ? globalThis : this);
