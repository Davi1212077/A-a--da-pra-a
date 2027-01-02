/* Pix com confirmação automática pelo Mercado Pago.
   O token fica guardado como segredo do Cloudflare (MERCADOPAGO_TOKEN), nunca no banco nem no site. */
const API = "https://api.mercadopago.com/v1/payments";

export const mercadoPagoLigado = (env) => !!(env && env.MERCADOPAGO_TOKEN);

// Cria a cobrança Pix do pedido. Devolve { id, copia } ou null se der problema.
export async function criarPixMP(env, { codigo, centavos, nome }) {
  try {
    const r = await fetch(API, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.MERCADOPAGO_TOKEN}`, "Content-Type": "application/json", "X-Idempotency-Key": `acai-${codigo}` },
      body: JSON.stringify({ transaction_amount: Number((centavos / 100).toFixed(2)), description: `Pedido ${codigo} - ${nome}`.slice(0, 200),
        payment_method_id: "pix", external_reference: codigo, payer: { email: "cliente@email.com" },
        date_of_expiration: new Date(Date.now() + 30 * 60000).toISOString().replace("Z", "-00:00") }),
      signal: AbortSignal.timeout(10000),
    });
    const j = await r.json().catch(() => ({}));
    const copia = j && j.point_of_interaction && j.point_of_interaction.transaction_data && j.point_of_interaction.transaction_data.qr_code;
    if (!r.ok || !j.id || !copia) { console.error("mercado pago recusou", r.status, j && j.message); return null; }
    return { id: String(j.id), copia: String(copia) };
  } catch (e) { console.error("mercado pago falhou", e && e.message); return null; }
}

// Pergunta ao Mercado Pago se o pagamento entrou. Confere valor e código do pedido (não confia em nada que vem do cliente).
export async function pixPagoMP(env, { id, codigo, centavos }) {
  try {
    const r = await fetch(`${API}/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${env.MERCADOPAGO_TOKEN}` }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return false;
    const j = await r.json();
    return j.status === "approved" && j.external_reference === codigo && Math.round(Number(j.transaction_amount) * 100) === centavos;
  } catch { return false; }
}
