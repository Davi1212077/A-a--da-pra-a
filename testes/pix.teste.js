import { createRequire } from "node:module";
import { teste, iguais, ok } from "./minitest.js";
const req = createRequire(import.meta.url);
const { montarPix, crc16Pix } = req("../compartilhado/pix.js");
const { qrMatriz, qrSvg } = req("../compartilhado/qr.js");

teste("CRC16 do Pix confere com o valor de referência", () => {
  iguais(crc16Pix("123456789"), "29B1");
});
teste("Pix copia e cola: chave, valor, nome sem acento, cidade, código e CRC", () => {
  const c = montarPix({ chave: "davibarreto1389@gmail.com", centavos: 2350, nome: "Açaí da Praça", cidade: "Araguaína", txid: "ACAI123" });
  ok(c.startsWith("000201010212"), c);
  ok(c.includes("0014br.gov.bcb.pix0125davibarreto1389@gmail.com"), c);
  ok(c.includes("540523.50") && c.includes("5802BR") && c.includes("5913ACAI DA PRACA") && c.includes("6009ARAGUAINA") && c.includes("0507ACAI123"), c);
  iguais(c.slice(-4), crc16Pix(c.slice(0, -4)));
  iguais(c, "00020101021226470014br.gov.bcb.pix0125davibarreto1389@gmail.com520400005303986540523.505802BR5913ACAI DA PRACA6009ARAGUAINA62110507ACAI1236304F4C5");
});
teste("Pix: sem chave ou sem valor não gera código; nomes longos são cortados", () => {
  iguais(montarPix({ chave: "", centavos: 100 }), "");
  iguais(montarPix({ chave: "a@b.com", centavos: 0 }), "");
  const c = montarPix({ chave: "a@b.com", centavos: 100, nome: "N".repeat(60), cidade: "C".repeat(40), txid: "ab-12 !" });
  ok(c.includes("5925" + "N".repeat(25)) && c.includes("6015" + "C".repeat(15)) && c.includes("0504AB12".replace("AB", "ab")), c);
});
teste("QR code: tamanho certo, cantos de localização e SVG", () => {
  const m = qrMatriz(montarPix({ chave: "davibarreto1389@gmail.com", centavos: 2350, nome: "Loja", cidade: "Palmas", txid: "ACAI1" }));
  ok(m.length >= 41 && (m.length - 17) % 4 === 0, "tamanho " + m.length);
  for (const [x, y] of [[0, 0], [m.length - 7, 0], [0, m.length - 7]]) ok(m[y][x] && m[y + 3][x + 3] && !m[y + 1][x + 1] && m[y][x + 6], "canto " + x + "," + y);
  ok(qrSvg("HELLO").startsWith("<svg"));
  iguais(qrMatriz("x".repeat(300)), null);
});
