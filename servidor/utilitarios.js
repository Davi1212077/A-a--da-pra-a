/* Pequenas funções usadas por todo o servidor. */

export const CABECALHOS_SEGUROS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Cache-Control": "no-store",
};

// Resposta em JSON, sempre com os cabeçalhos de segurança.
export function json(dados, status = 200, extras = {}) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CABECALHOS_SEGUROS, ...extras },
  });
}

export const erro = (mensagem, status = 400, extras = {}) => json({ ok: false, erro: mensagem }, status, extras);

// Lê o corpo como JSON, recusando o que for grande demais ou malformado.
export async function lerCorpoJson(request, limiteBytes = 40000) {
  const tamanho = Number(request.headers.get("Content-Length") || 0);
  if (tamanho > limiteBytes) return { erro: "Pedido grande demais." };
  const texto = await request.text();
  if (texto.length > limiteBytes) return { erro: "Pedido grande demais." };
  try {
    const dados = JSON.parse(texto || "{}");
    if (dados === null || typeof dados !== "object" || Array.isArray(dados)) return { erro: "Pedido inválido." };
    return { dados };
  } catch (e) {
    return { erro: "Pedido inválido." };
  }
}

export const ipDe = (request) => request.headers.get("CF-Connecting-IP") || "local";

export function hexAleatorio(bytes = 16) {
  const lista = crypto.getRandomValues(new Uint8Array(bytes));
  return [...lista].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(texto) {
  const resumo = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(resumo)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Compara dois textos sem revelar, pelo tempo, onde eles diferem.
export function iguaisSeguros(a, b) {
  const x = new TextEncoder().encode(String(a)), y = new TextEncoder().encode(String(b));
  let diferenca = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diferenca |= (x[i] || 0) ^ (y[i] || 0);
  return diferenca === 0;
}

// Data de hoje no horário de Brasília/Tocantins, como AAAA-MM-DD.
export function dataHoje() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" }).format(new Date());
}

// Texto simples: sem quebras, com tamanho máximo.
export const limpo = (texto, maximo) => String(texto == null ? "" : texto).replace(/\s+/g, " ").trim().slice(0, maximo);
