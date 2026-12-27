/* Senha do dono e sessão (cookie). A senha nunca é guardada: só o resultado de uma conta lenta (PBKDF2). */
import { hexAleatorio, sha256Hex, iguaisSeguros } from "./utilitarios.js";
import { lerConfig, gravarConfig } from "./cardapio.js";

const ITERACOES = 100000; // o máximo que o Cloudflare Workers aceita
const VALIDADE_SESSAO = 8 * 3600;
export const NOME_COOKIE = "sessao_acai";

async function derivar(senha, salHex) {
  const sal = Uint8Array.from(salHex.match(/../g).map((h) => parseInt(h, 16)));
  const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: ITERACOES }, chave, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function senhaCriada(DB) {
  return !!(await lerConfig(DB, ["senha_hash"])).senha_hash;
}

export function senhaForte(senha) {
  const s = String(senha || "");
  if (s.length < 8) return "Use pelo menos 8 caracteres.";
  if (s.length > 100) return "Senha longa demais.";
  if (/^(12345678|senha123|password|admin123)$/i.test(s)) return "Essa senha é fácil de adivinhar. Escolha outra.";
  return "";
}

export async function definirSenha(DB, senha) {
  const sal = hexAleatorio(16);
  await gravarConfig(DB, "senha_sal", sal);
  await gravarConfig(DB, "senha_hash", await derivar(senha, sal));
}

export async function conferirSenha(DB, senha) {
  const c = await lerConfig(DB, ["senha_hash", "senha_sal"]);
  if (!c.senha_hash) return false;
  return iguaisSeguros(await derivar(String(senha || "").slice(0, 100), c.senha_sal), c.senha_hash);
}

// Cria a sessão no banco e devolve o texto do cookie.
export async function criarSessao(DB) {
  const id = hexAleatorio(32), agora = Math.floor(Date.now() / 1000);
  await DB.prepare("INSERT INTO sessoes (id, criada, expira) VALUES (?, ?, ?)").bind(await sha256Hex(id), agora, agora + VALIDADE_SESSAO).run();
  await DB.prepare("DELETE FROM sessoes WHERE expira < ?").bind(agora).run();
  return `${NOME_COOKIE}=${id}; Max-Age=${VALIDADE_SESSAO}; Path=/; HttpOnly; Secure; SameSite=Strict`;
}

const idDoCookie = (request) => (request.headers.get("Cookie") || "").split(";").map((x) => x.trim()).find((x) => x.startsWith(NOME_COOKIE + "="))?.slice(NOME_COOKIE.length + 1) || "";

export async function sessaoValida(DB, request) {
  const id = idDoCookie(request);
  if (!/^[a-f0-9]{64}$/.test(id)) return false;
  const r = await DB.prepare("SELECT expira FROM sessoes WHERE id = ?").bind(await sha256Hex(id)).first();
  return !!r && r.expira > Math.floor(Date.now() / 1000);
}

export async function encerrarSessao(DB, request) {
  const id = idDoCookie(request);
  if (id) await DB.prepare("DELETE FROM sessoes WHERE id = ?").bind(await sha256Hex(id)).run();
  return `${NOME_COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Strict`;
}

export const encerrarTodas = (DB) => DB.prepare("DELETE FROM sessoes").run();
