/* Confere o "crachá" do Cloudflare Access (login por código no e-mail) que chega em cada pedido ao painel. */

let chavesGuardadas = { time: 0, dominio: "", lista: null };

const decodificar = (texto) => Uint8Array.from(atob(texto.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const lerParte = (texto) => JSON.parse(new TextDecoder().decode(decodificar(texto)));

async function buscarChaves(dominio) {
  if (chavesGuardadas.lista && chavesGuardadas.dominio === dominio && Date.now() - chavesGuardadas.time < 3600000) return chavesGuardadas.lista;
  const r = await fetch(`https://${dominio}/cdn-cgi/access/certs`, { signal: AbortSignal.timeout(6000) });
  const lista = (await r.json()).keys;
  chavesGuardadas = { time: Date.now(), dominio, lista };
  return lista;
}

export const accessLigado = (env) => !!(env.ACCESS_TEAM && env.ACCESS_AUD);

// Devolve true se o Access está desligado (nada a conferir) ou se o crachá é verdadeiro.
export async function acessoPermitido(request, env) {
  if (!accessLigado(env)) return true;
  const ficha = request.headers.get("Cf-Access-Jwt-Assertion") || "";
  const partes = ficha.split(".");
  if (partes.length !== 3) return false;
  try {
    const dominio = `${String(env.ACCESS_TEAM).replace(/\.cloudflareaccess\.com$/, "")}.cloudflareaccess.com`;
    const cabecalho = lerParte(partes[0]), dados = lerParte(partes[1]);
    if (cabecalho.alg !== "RS256") return false;
    const jwk = (await buscarChaves(dominio)).find((k) => k.kid === cabecalho.kid);
    if (!jwk) return false;
    const chave = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const assinaturaOk = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", chave, decodificar(partes[2]), new TextEncoder().encode(partes[0] + "." + partes[1]));
    const aud = [].concat(dados.aud || []);
    return assinaturaOk && aud.includes(env.ACCESS_AUD) && dados.iss === `https://${dominio}` && dados.exp * 1000 > Date.now();
  } catch (e) {
    return false;
  }
}

export const reiniciarChaves = () => { chavesGuardadas = { time: 0, dominio: "", lista: null }; };
