/* Bancos e armazenamento de mentira, só para os testes (sem internet e sem Cloudflare). */
import { DatabaseSync } from "node:sqlite";
import { reiniciarVerificacao, garantirBanco } from "../servidor/banco.js";
import { reiniciarChaves } from "../servidor/access.js";

export function criarBancoFalso() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  const devolveLinhas = (sql) => /^\s*(SELECT|WITH)/i.test(sql) || /\bRETURNING\b/i.test(sql);
  const executar = (sql, args) => {
    const comando = db.prepare(sql);
    if (devolveLinhas(sql)) return { results: comando.all(...args).map((o) => ({ ...o })), meta: { changes: 0 } };
    const r = comando.run(...args);
    return { results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  };
  const preparar = (sql, args = []) => ({
    sql, args,
    bind: (...a) => preparar(sql, a.map((v) => { if (v === undefined) throw new Error("bind com undefined"); return typeof v === "boolean" ? Number(v) : v; })),
    async run() { return { success: true, ...executar(sql, args) }; },
    async all() { return { success: true, ...executar(sql, args) }; },
    async first(coluna) { const r = executar(sql, args).results[0]; return r ? (coluna ? r[coluna] : r) : null; },
  });
  return {
    prepare: (sql) => preparar(sql),
    async batch(lista) {
      db.exec("BEGIN");
      try { const saida = lista.map((c) => executar(c.sql, c.args)); db.exec("COMMIT"); return saida; }
      catch (e) { db.exec("ROLLBACK"); throw e; }
    },
    _sqlite: db,
  };
}

export function criarR2Falso() {
  const objetos = new Map();
  return {
    _objetos: objetos,
    async put(chave, corpo, opcoes = {}) { objetos.set(chave, { bytes: new Uint8Array(corpo), tipo: opcoes.httpMetadata?.contentType || "", enviada: new Date() }); },
    async get(chave) {
      const o = objetos.get(chave); if (!o) return null;
      return { body: new Response(o.bytes).body, httpEtag: '"' + chave + '"', writeHttpMetadata(h) { h.set("Content-Type", o.tipo); } };
    },
    async delete(chave) { objetos.delete(chave); },
    async list({ prefix = "", limit = 1000 } = {}) {
      return { objects: [...objetos.entries()].filter(([k]) => k.startsWith(prefix)).slice(0, limit).map(([key, o]) => ({ key, uploaded: o.enviada })) };
    },
  };
}

export async function criarAmbiente(extra = {}) {
  reiniciarVerificacao(); reiniciarChaves();
  const env = { DB: criarBancoFalso(), FOTOS: criarR2Falso(), ASSETS: { async fetch() { return new Response("estatico", { status: 200 }); } }, ...extra };
  await garantirBanco(env.DB);
  return env;
}

// Troca o "fetch" global por um falso que responde conforme a lista de regras.
export function falsearRede(regras) {
  const original = globalThis.fetch, chamadas = [];
  globalThis.fetch = async (alvo, opcoes = {}) => {
    const url = String(alvo.url || alvo);
    chamadas.push({ url, opcoes });
    for (const [padrao, resposta] of regras) if (url.includes(padrao)) { const r = await (typeof resposta === "function" ? resposta(url, opcoes) : resposta); return new Response(JSON.stringify(r), { status: 200 }); }
    throw new Error("rede falsa: sem regra para " + url);
  };
  return { chamadas, restaurar: () => { globalThis.fetch = original; } };
}
