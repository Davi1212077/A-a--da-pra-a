/* Sobe a loja e o painel no computador, com banco e fotos de mentira, para testar no navegador. */
import http from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";
import { criarAmbiente } from "./falsos.js";
import publico from "../publico/src/index.js";
import painel from "../painel/src/index.js";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png" };

// Faz o papel do "ASSETS" da Cloudflare: entrega os arquivos da pasta site, com os cabeçalhos do arquivo _headers.
function criarAssets(pastaSite) {
  const regras = readFileSync(join(pastaSite, "_headers"), "utf8").split("\n").filter((l) => l.startsWith("  ")).map((l) => l.trim().split(/:\s(.+)/).slice(0, 2));
  return { async fetch(request) {
    let caminho = decodeURIComponent(new URL(request.url).pathname);
    if (caminho.endsWith("/")) caminho += "index.html";
    const arquivo = join(pastaSite, caminho);
    if (!arquivo.startsWith(pastaSite) || !existsSync(arquivo) || !statSync(arquivo).isFile() || caminho.endsWith("_headers"))
      return new Response("Não encontrado", { status: 404 });
    const h = new Headers({ "Content-Type": TIPOS[extname(arquivo)] || "application/octet-stream" });
    regras.forEach(([k, v]) => h.set(k, v));
    return new Response(readFileSync(arquivo), { headers: h });
  } };
}

export async function iniciar({ portaLoja = 8801, portaPainel = 8802, extra = {}, extraPainel = {} } = {}) {
  const base = await criarAmbiente(extra);
  const envLoja = { ...base, ASSETS: criarAssets(join(raiz, "publico/site")) };
  const envPainel = { ...base, ...extraPainel, ASSETS: criarAssets(join(raiz, "painel/site")) };
  const servir = (worker, env, porta) => new Promise((ok) => {
    const s = http.createServer(async (req, res) => {
      const partes = []; for await (const p of req) partes.push(p);
      const corpo = Buffer.concat(partes);
      const cab = new Headers(); Object.entries(req.headers).forEach(([k, v]) => cab.set(k, v));
      if (!cab.get("cf-connecting-ip")) cab.set("CF-Connecting-IP", "127.0.0.1");
      const r = await worker.fetch(new Request(`http://localhost:${porta}${req.url}`, { method: req.method, headers: cab, body: ["GET", "HEAD"].includes(req.method) ? undefined : corpo }), env);
      const saida = {}; r.headers.forEach((v, k) => { saida[k] = v; });
      const cookies = r.headers.getSetCookie ? r.headers.getSetCookie() : []; if (cookies.length) saida["set-cookie"] = cookies.map((c) => c.replace("; Secure", "")); // sem HTTPS local
      res.writeHead(r.status, saida); res.end(Buffer.from(await r.arrayBuffer()));
    });
    s.listen(porta, () => ok(s));
  });
  const servidores = [await servir(publico, envLoja, portaLoja), await servir(painel, envPainel, portaPainel)];
  return { env: base, loja: `http://localhost:${portaLoja}`, painel: `http://localhost:${portaPainel}`, parar: () => servidores.forEach((s) => s.close()) };
}
