/* Fotos dos produtos no R2: conferir, gravar, servir e apagar. */
import { hexAleatorio, CABECALHOS_SEGUROS } from "./utilitarios.js";
import { PADRAO_FOTO } from "./cardapio.js";

export const LIMITE_FOTO = 300 * 1024; // a loja já reduz a foto para 320 px antes de enviar

// Descobre o tipo olhando os primeiros bytes, não o nome do arquivo.
export function tipoDaImagem(b) {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (b.length > 12 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return { ext: "png", mime: "image/png" };
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return { ext: "webp", mime: "image/webp" };
  return null;
}

// Guarda a foto com um nome sorteado pelo servidor e devolve o endereço dela.
export async function salvarFoto(env, bytes) {
  if (bytes.length > LIMITE_FOTO) return { erro: "A foto é grande demais. Escolha uma menor." };
  const tipo = tipoDaImagem(bytes);
  if (!tipo) return { erro: "Esse arquivo não é uma foto JPEG, PNG ou WebP." };
  const nome = `${hexAleatorio(16)}.${tipo.ext}`;
  await env.FOTOS.put(`fotos/${nome}`, bytes, { httpMetadata: { contentType: tipo.mime } });
  return { url: `/fotos/${nome}` };
}

export async function apagarFoto(env, url) {
  if (PADRAO_FOTO.test(String(url))) await env.FOTOS.delete(String(url).slice(1));
}

// Entrega a foto ao navegador (endereço /fotos/xxxx.jpg).
export async function servirFoto(env, caminho) {
  if (!PADRAO_FOTO.test(caminho)) return new Response("Não encontrado", { status: 404, headers: CABECALHOS_SEGUROS });
  const objeto = await env.FOTOS.get(caminho.slice(1));
  if (!objeto) return new Response("Não encontrado", { status: 404, headers: CABECALHOS_SEGUROS });
  const h = new Headers({ ...CABECALHOS_SEGUROS, "Cache-Control": "public, max-age=31536000, immutable", "Content-Security-Policy": "default-src 'none'; sandbox" });
  objeto.writeHttpMetadata(h);
  h.set("ETag", objeto.httpEtag);
  return new Response(objeto.body, { headers: h });
}
