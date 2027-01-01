/* Gerador de QR code (modo bytes, correção M, versões 1 a 10). Devolve uma matriz de true/false.
   Sem internet e sem biblioteca: o código fica no próprio site. */
(function (raiz) {
  "use strict";
  const ECC_BLOCO = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26]; // palavras de correção por bloco (nível M)
  const BLOCOS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];             // número de blocos (nível M)
  const FORMATO_M = 0; // bits do nível M = 00

  function modulosBrutos(v) {
    let r = (16 * v + 128) * v + 64;
    if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
    return r;
  }
  const dadosCodewords = (v) => Math.floor(modulosBrutos(v) / 8) - ECC_BLOCO[v] * BLOCOS[v];

  // ---- Reed-Solomon sobre GF(256) ----
  function multGF(x, y) { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; }
  function divisor(grau) {
    const r = new Array(grau).fill(0); r[grau - 1] = 1; let raizv = 1;
    for (let i = 0; i < grau; i++) { for (let j = 0; j < r.length; j++) { r[j] = multGF(r[j], raizv); if (j + 1 < r.length) r[j] ^= r[j + 1]; } raizv = multGF(raizv, 2); }
    return r;
  }
  function resto(dados, div) {
    const r = new Array(div.length).fill(0);
    for (const b of dados) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= multGF(c, f); }); }
    return r;
  }

  function criar(texto) {
    const bytes = Array.from(new TextEncoder().encode(texto));
    let v = 1;
    while (v <= 10 && 4 + (v < 10 ? 8 : 16) + bytes.length * 8 > dadosCodewords(v) * 8) v++;
    if (v > 10) return null;
    // bits de dados
    const bits = [];
    const poe = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    poe(4, 4); poe(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => poe(b, 8));
    const cap = dadosCodewords(v) * 8;
    poe(0, Math.min(4, cap - bits.length)); poe(0, (8 - (bits.length % 8)) % 8);
    for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) poe(pad, 8);
    const dados = []; for (let i = 0; i < bits.length; i += 8) dados.push(parseInt(bits.slice(i, i + 8).join(""), 2));
    // blocos + correção, intercalados
    const nb = BLOCOS[v], ecc = ECC_BLOCO[v], brutos = Math.floor(modulosBrutos(v) / 8), curtos = nb - (brutos % nb), tamCurto = Math.floor(brutos / nb);
    const div = divisor(ecc), partes = []; let k = 0;
    for (let i = 0; i < nb; i++) { const n = tamCurto - ecc + (i < curtos ? 0 : 1), d = dados.slice(k, k + n); k += n; partes.push({ d, e: resto(d, div) }); }
    const final = [];
    for (let i = 0; i < partes[partes.length - 1].d.length; i++) partes.forEach((p) => { if (i < p.d.length) final.push(p.d[i]); });
    for (let i = 0; i < ecc; i++) partes.forEach((p) => final.push(p.e[i]));

    const tam = v * 4 + 17, m = [], func = [];
    for (let y = 0; y < tam; y++) { m.push(new Array(tam).fill(false)); func.push(new Array(tam).fill(false)); }
    const marca = (x, y, escuro) => { if (x >= 0 && x < tam && y >= 0 && y < tam) { m[y][x] = escuro; func[y][x] = true; } };
    for (let i = 0; i < tam; i++) { marca(6, i, i % 2 === 0); marca(i, 6, i % 2 === 0); }
    const localizador = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); marca(cx + dx, cy + dy, d !== 2 && d !== 4); } };
    localizador(3, 3); localizador(tam - 4, 3); localizador(3, tam - 4);
    if (v >= 2) {
      const n = Math.floor(v / 7) + 2, passo = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, pos = [6];
      for (let p = tam - 7; pos.length < n; p -= passo) pos.splice(1, 0, p);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) marca(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
    const formato = (mascara) => {
      const d = (FORMATO_M << 3) | mascara; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const bitsF = ((d << 10) | r) ^ 0x5412, b = (i) => ((bitsF >>> i) & 1) !== 0;
      for (let i = 0; i <= 5; i++) marca(8, i, b(i)); marca(8, 7, b(6)); marca(8, 8, b(7)); marca(7, 8, b(8));
      for (let i = 9; i < 15; i++) marca(14 - i, 8, b(i));
      for (let i = 0; i < 8; i++) marca(tam - 1 - i, 8, b(i));
      for (let i = 8; i < 15; i++) marca(8, tam - 15 + i, b(i));
      marca(8, tam - 8, true);
    };
    formato(0);
    if (v >= 7) {
      let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
      const bitsV = (v << 12) | r;
      for (let i = 0; i < 18; i++) { const b = ((bitsV >>> i) & 1) !== 0, a = tam - 11 + (i % 3), c = Math.floor(i / 3); marca(a, c, b); marca(c, a, b); }
    }
    // coloca os dados em zigue-zague
    let i = 0;
    for (let direita = tam - 1; direita >= 1; direita -= 2) {
      if (direita === 6) direita = 5;
      for (let vert = 0; vert < tam; vert++) for (let j = 0; j < 2; j++) {
        const x = direita - j, sobe = ((direita + 1) & 2) === 0, y = sobe ? tam - 1 - vert : vert;
        if (!func[y][x] && i < final.length * 8) { m[y][x] = ((final[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0; i++; }
      }
    }
    const aplicar = (mascara) => { for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
      const inv = [(x + y) % 2 === 0, y % 2 === 0, x % 3 === 0, (x + y) % 3 === 0, (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x * y) % 2 + (x * y) % 3 === 0, ((x * y) % 2 + (x * y) % 3) % 2 === 0, ((x + y) % 2 + (x * y) % 3) % 2 === 0][mascara];
      if (!func[y][x] && inv) m[y][x] = !m[y][x]; } };
    const penalidade = () => {
      let p = 0;
      for (const grade of [m, m[0].map((_, x) => m.map((l) => l[x]))]) for (const linha of grade) {
        let corrida = 1; for (let x = 1; x <= tam; x++) { if (x < tam && linha[x] === linha[x - 1]) corrida++; else { if (corrida >= 5) p += corrida - 2; corrida = 1; } }
        const s = linha.map((c) => (c ? "1" : "0")).join(""); (s.match(/(?=(10111010000|00001011101))/g) || []).forEach(() => { p += 40; });
      }
      for (let y = 0; y < tam - 1; y++) for (let x = 0; x < tam - 1; x++) if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3;
      const escuros = m.reduce((s, l) => s + l.filter(Boolean).length, 0);
      return p + (Math.ceil(Math.abs(escuros * 20 - tam * tam * 10) / (tam * tam)) - 1) * 10;
    };
    let melhor = 0, menor = Infinity;
    for (let mk = 0; mk < 8; mk++) { aplicar(mk); formato(mk); const pe = penalidade(); if (pe < menor) { menor = pe; melhor = mk; } aplicar(mk); }
    aplicar(melhor); formato(melhor);
    return m;
  }

  // Desenha a matriz como <svg> (com 4 módulos de margem branca, como manda o padrão).
  function qrSvg(texto, px) {
    const m = criar(texto); if (!m) return "";
    const n = m.length + 8; let d = "";
    m.forEach((l, y) => l.forEach((c, x) => { if (c) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${px || 240}" height="${px || 240}" shape-rendering="crispEdges" role="img" aria-label="QR code do Pix"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }

  const regras = { qrMatriz: criar, qrSvg: qrSvg };
  if (typeof module !== "undefined" && module.exports) module.exports = regras;
  else Object.assign(raiz, regras);
})(typeof globalThis !== "undefined" ? globalThis : this);
