/* Limites por IP, registro de tentativas suspeitas e verificação anti-robô. */
import { limpo } from "./utilitarios.js";

// Conta uma tentativa e diz se ainda está dentro do limite (janela em segundos).
export async function limitar(DB, chave, maximo, janela) {
  const agora = Math.floor(Date.now() / 1000);
  const linha = await DB.prepare(
    `INSERT INTO tentativas (chave, contagem, inicio) VALUES (?1, 1, ?2)
     ON CONFLICT(chave) DO UPDATE SET
       contagem = CASE WHEN ?2 - inicio >= ?3 THEN 1 ELSE contagem + 1 END,
       inicio = CASE WHEN ?2 - inicio >= ?3 THEN ?2 ELSE inicio END
     RETURNING contagem, inicio`
  ).bind(chave, agora, janela).first();
  const espera = Math.max(1, linha.inicio + janela - agora);
  if (Math.random() < 0.02) await DB.prepare("DELETE FROM tentativas WHERE inicio < ?").bind(agora - 90000).run();
  return { ok: linha.contagem <= maximo, espera };
}

// Zera o contador (por exemplo, depois de um login certo).
export const zerarLimite = (DB, chave) => DB.prepare("DELETE FROM tentativas WHERE chave = ?").bind(chave).run();

// Guarda no banco o que parece ataque ou erro de segurança (o painel mostra os últimos).
export async function registrar(DB, tipo, ip, detalhe = "") {
  try {
    await DB.prepare("INSERT INTO registros (hora, tipo, ip, detalhe) VALUES (?, ?, ?, ?)")
      .bind(new Date().toISOString(), tipo, ip, limpo(detalhe, 200)).run();
    await DB.prepare("DELETE FROM registros WHERE id <= (SELECT MAX(id) FROM registros) - 500").run();
  } catch (e) { /* o registro nunca pode derrubar o site */ }
}

// Confere o desafio do Cloudflare Turnstile. Só é exigido se o segredo estiver ligado.
export async function verificarTurnstile(env, ficha, ip) {
  if (!env.TURNSTILE_SECRET) return true;
  if (!ficha || typeof ficha !== "string" || ficha.length > 2100) return false;
  try {
    const corpo = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: ficha, remoteip: ip });
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: corpo, signal: AbortSignal.timeout(8000) });
    return !!(await r.json()).success;
  } catch (e) {
    return false;
  }
}
