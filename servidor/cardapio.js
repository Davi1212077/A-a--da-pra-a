/* Ler e gravar o cardápio no D1 e conferir tudo que chega do painel. */
import cuponsRegras from "../compartilhado/cupons.js";
import { DADOS_INICIAIS } from "./dados-iniciais.js";
import { dataHoje } from "./utilitarios.js";

const { cupomValendo } = cuponsRegras;

const NUMERICAS = ["freteMinimo", "freteInicial", "freteKm", "freteKmIncluso", "freteMax", "diasGuardarEndereco"];
const PUBLICAS = ["nome", "whatsapp", "pix", "endereco", "abre", "fecha", "situacao", "banner", "cidade", "freteModo", "freteMinimo",
  "freteInicial", "freteKm", "freteKmIncluso", "freteMax", "freteArredonda", "freteReserva", "mapaOk", "turnstileChave"];
// Tudo que o dono pode editar na aba Loja. (mapaOk só muda pelo passo do mapa.)
const EDITAVEIS = PUBLICAS.filter((k) => k !== "mapaOk").concat(["lojaLocal", "diasGuardarEndereco"]);
const ALVOS = { tamanho: "tamanhos", base: "bases", combo: "combos", adicional: "adicionais" };

const bool = (v) => (v ? 1 : 0);

// Insere várias linhas de uma vez, em pedaços (o D1 aceita até 100 valores por comando).
function inserirLinhas(DB, tabela, colunas, linhas, verbo = "INSERT") {
  const comandos = [], porComando = Math.max(1, Math.floor(100 / colunas.length));
  for (let i = 0; i < linhas.length; i += porComando) {
    const parte = linhas.slice(i, i + porComando);
    const marcas = parte.map(() => "(" + colunas.map(() => "?").join(",") + ")").join(",");
    comandos.push(DB.prepare(`${verbo} INTO ${tabela} (${colunas.join(",")}) VALUES ${marcas}`).bind(...parte.flat()));
  }
  return comandos;
}

export async function lerConfig(DB, chaves) {
  const r = await DB.prepare("SELECT chave, valor FROM configuracao").all();
  const todos = Object.fromEntries(r.results.map((l) => [l.chave, l.valor]));
  return chaves ? Object.fromEntries(chaves.map((k) => [k, todos[k] ?? ""])) : todos;
}

export const gravarConfig = (DB, chave, valor) =>
  DB.prepare("INSERT INTO configuracao (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor").bind(chave, String(valor)).run();

// nivel "publico": só o que o cliente pode ver. nivel "completo": tudo, menos segredos (painel e pedidos).
export async function lerCardapio(DB, nivel = "publico") {
  const [prod, tam, com, itens, bai, cup, alvos, cfg] = (await DB.batch([
    DB.prepare("SELECT id, categoria, nome, descricao, preco, arte, cor, foto, ativo, esgotado, tipo FROM produtos ORDER BY ordem"),
    DB.prepare("SELECT id, nome, ml, preco, fruta, complemento, calda, descricao, foto FROM tamanhos ORDER BY ordem"),
    DB.prepare("SELECT id, nome, descricao, tamanho, base, preco, promocao, preco_de, preco_promocao, foto FROM combos ORDER BY ordem"),
    DB.prepare("SELECT combo, produto FROM combo_itens ORDER BY ordem"),
    DB.prepare("SELECT nome, taxa FROM bairros ORDER BY ordem"),
    DB.prepare("SELECT codigo, desconto, validade, ativo, restrito, minimo FROM cupons ORDER BY ordem"),
    DB.prepare("SELECT cupom, tipo, alvo FROM cupom_alvos"),
    DB.prepare("SELECT chave, valor FROM configuracao"),
  ])).map((r) => r.results);

  const guardado = Object.fromEntries(cfg.map((l) => [l.chave, l.valor]));
  const loja = {};
  (nivel === "publico" ? PUBLICAS : PUBLICAS.concat(["lojaLocal", "diasGuardarEndereco"])).forEach((k) => {
    const v = guardado[k] ?? DADOS_INICIAIS.loja[k] ?? "";
    loja[k] = NUMERICAS.includes(k) ? Number(v) || 0 : v;
  });

  const cupons = cup.map((c) => {
    const o = { codigo: c.codigo, desconto: c.desconto, validade: c.validade, ativo: !!c.ativo, restrito: !!c.restrito, minimo: c.minimo,
      tamanhos: [], bases: [], combos: [], adicionais: [] };
    alvos.filter((a) => a.cupom === c.codigo).forEach((a) => o[ALVOS[a.tipo]].push(a.alvo));
    return o;
  });

  return {
    loja,
    produtos: prod.map((p) => ({ id: p.id, cat: p.categoria, nome: p.nome, desc: p.descricao, preco: p.preco, arte: p.arte, cor: p.cor,
      foto: p.foto, ativo: !!p.ativo, esgotado: !!p.esgotado, tipo: p.tipo })),
    tamanhos: tam.map((t) => ({ id: t.id, nome: t.nome, ml: t.ml, preco: t.preco, fruta: t.fruta, complemento: t.complemento, calda: t.calda, desc: t.descricao, foto: t.foto })),
    combos: com.map((c) => ({ id: c.id, nome: c.nome, desc: c.descricao, tam: c.tamanho, base: c.base, preco: c.preco, promo: !!c.promocao,
      precoDe: c.preco_de, precoPromo: c.preco_promocao, foto: c.foto, itens: itens.filter((i) => i.combo === c.id).map((i) => i.produto) })),
    bairros: bai.map((b) => ({ nome: b.nome, taxa: b.taxa })),
    cupons: nivel === "publico" ? cupons.filter((c) => cupomValendo(c, dataHoje())) : cupons,
  };
}

// Troca TODO o cardápio de uma vez (tudo ou nada). "dados" já passou por validarDados.
export async function gravarCardapio(DB, dados, extras = []) {
  const l = dados.loja || {};
  const comandos = [
    DB.prepare("DELETE FROM combo_itens"), DB.prepare("DELETE FROM cupom_alvos"), DB.prepare("DELETE FROM combos"),
    DB.prepare("DELETE FROM cupons"), DB.prepare("DELETE FROM produtos"), DB.prepare("DELETE FROM tamanhos"), DB.prepare("DELETE FROM bairros"),
    ...inserirLinhas(DB, "tamanhos", ["id", "nome", "ml", "preco", "fruta", "complemento", "calda", "descricao", "foto", "ordem"],
      dados.tamanhos.map((t, i) => [t.id, t.nome, t.ml, t.preco, t.fruta, t.complemento, t.calda, t.desc || "", t.foto || "", i])),
    ...inserirLinhas(DB, "produtos", ["id", "categoria", "nome", "descricao", "preco", "arte", "cor", "foto", "ativo", "esgotado", "tipo", "ordem"],
      dados.produtos.map((p, i) => [p.id, p.cat, p.nome, p.desc || "", p.preco, p.arte || "", p.cor || "", p.foto || "", bool(p.ativo), bool(p.esgotado), p.tipo || "", i])),
    ...inserirLinhas(DB, "combos", ["id", "nome", "descricao", "tamanho", "base", "preco", "promocao", "preco_de", "preco_promocao", "foto", "ordem"],
      dados.combos.map((c, i) => [c.id, c.nome, c.desc || "", c.tam, c.base, c.preco, bool(c.promo), c.precoDe, c.precoPromo, c.foto || "", i])),
    ...inserirLinhas(DB, "combo_itens", ["combo", "produto", "ordem"], dados.combos.flatMap((c) => c.itens.map((p, i) => [c.id, p, i]))),
    ...inserirLinhas(DB, "bairros", ["nome", "taxa", "ordem"], dados.bairros.map((b, i) => [b.nome, b.taxa, i])),
    ...inserirLinhas(DB, "cupons", ["codigo", "desconto", "validade", "ativo", "restrito", "minimo", "ordem"],
      dados.cupons.map((c, i) => [c.codigo, c.desconto, c.validade || "", bool(c.ativo), bool(c.restrito), c.minimo || 0, i])),
    ...inserirLinhas(DB, "cupom_alvos", ["cupom", "tipo", "alvo"],
      dados.cupons.flatMap((c) => Object.entries(ALVOS).flatMap(([tipo, campo]) => (c[campo] || []).map((a) => [c.codigo, tipo, a])))),
    ...inserirLinhas(DB, "configuracao", ["chave", "valor"],
      Object.keys(l).filter((k) => EDITAVEIS.includes(k) || k === "mapaOk").map((k) => [k, String(l[k])]), "INSERT OR REPLACE"),
    ...extras,
  ];
  await DB.batch(comandos);
}

/* ---------- conferência do que vem do painel ---------- */
const ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,39}$/;
export const PADRAO_FOTO = /^\/fotos\/[a-f0-9]{32}\.(jpg|png|webp)$/;
const CATEGORIAS = ["base", "fruta", "complemento", "calda", "extra"];

function texto(v, rotulo, min, max) {
  const t = String(v == null ? "" : v).replace(/\s+/g, " ").trim();
  if (t.length < min || t.length > max) throw new Error(`${rotulo}: use de ${min} a ${max} letras.`);
  return t;
}
function inteiro(v, rotulo, min, max) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${rotulo}: número inválido.`);
  return n;
}
function lista(v, rotulo, maximo) {
  if (!Array.isArray(v) || v.length > maximo) throw new Error(`${rotulo}: lista inválida.`);
  return v;
}
function idsUnicos(itens, rotulo) {
  const vistos = new Set();
  itens.forEach((x) => { if (vistos.has(x.id)) throw new Error(`${rotulo}: código repetido (${x.id}).`); vistos.add(x.id); });
}

export function validarDados(d, lojaAtual = {}) {
  try {
    if (!d || typeof d !== "object") throw new Error("Dados inválidos.");
    const entrada = d.loja || {}, loja = {};
    loja.nome = texto(entrada.nome, "Nome da loja", 1, 60);
    loja.whatsapp = String(entrada.whatsapp || "").replace(/\D/g, "");
    if (!/^55\d{10,11}$/.test(loja.whatsapp)) throw new Error("WhatsApp: use 55 + DDD + número.");
    loja.pix = texto(entrada.pix, "Chave Pix", 0, 100);
    loja.endereco = texto(entrada.endereco, "Endereço da loja", 0, 200);
    loja.cidade = texto(entrada.cidade, "Cidade", 0, 60);
    loja.banner = texto(entrada.banner, "Aviso no topo", 0, 120);
    ["abre", "fecha"].forEach((k) => { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(entrada[k]))) throw new Error("Horário: use hh:mm."); loja[k] = entrada[k]; });
    if (!["auto", "aberto", "fechado"].includes(entrada.situacao)) throw new Error("Situação inválida.");
    loja.situacao = entrada.situacao;
    if (!["bairro", "distancia"].includes(entrada.freteModo)) throw new Error("Forma de cobrar a entrega inválida.");
    loja.freteModo = entrada.freteModo;
    if (loja.freteModo === "distancia" && lojaAtual.mapaOk !== "sim") throw new Error("Teste o mapa em Conexões antes de cobrar por distância.");
    ["freteMinimo", "freteInicial", "freteKm"].forEach((k) => { loja[k] = inteiro(entrada[k], k, 0, 100000); });
    loja.freteKmIncluso = Number(entrada.freteKmIncluso); loja.freteMax = Number(entrada.freteMax);
    if (!(loja.freteKmIncluso >= 0 && loja.freteKmIncluso <= 100) || !(loja.freteMax >= 0 && loja.freteMax <= 200)) throw new Error("Quilômetros inválidos.");
    ["freteArredonda", "freteReserva"].forEach((k) => { if (!["sim", "nao"].includes(entrada[k])) throw new Error("Opção de frete inválida."); loja[k] = entrada[k]; });
    loja.lojaLocal = texto(entrada.lojaLocal, "Local da loja", 0, 40);
    if (loja.lojaLocal && !/^-?\d{1,3}(\.\d+)?,-?\d{1,3}(\.\d+)?$/.test(loja.lojaLocal)) throw new Error("Local da loja inválido.");
    loja.diasGuardarEndereco = inteiro(entrada.diasGuardarEndereco ?? 3, "Dias para guardar o endereço", 0, 30);
    loja.turnstileChave = texto(entrada.turnstileChave, "Chave do Turnstile", 0, 60);
    if (loja.turnstileChave && !/^[\w-]{10,60}$/.test(loja.turnstileChave)) throw new Error("Chave do Turnstile inválida.");

    const tamanhos = lista(d.tamanhos, "Tamanhos", 20).map((t) => ({
      id: String(t.id), nome: texto(t.nome, "Nome do tamanho", 1, 40), ml: inteiro(t.ml, "Mililitros", 1, 5000), preco: inteiro(t.preco, "Preço do tamanho", 0, 100000),
      fruta: inteiro(t.fruta, "Frutas grátis", 0, 20), complemento: inteiro(t.complemento, "Complementos grátis", 0, 20), calda: inteiro(t.calda, "Caldas grátis", 0, 20),
      desc: texto(t.desc, "Descrição do tamanho", 0, 120), foto: fotoValida(t.foto) }));
    if (!tamanhos.length) throw new Error("Deixe pelo menos um tamanho.");
    tamanhos.forEach((t) => { if (!ID.test(t.id)) throw new Error("Código de tamanho inválido."); });
    idsUnicos(tamanhos, "Tamanhos");

    const produtos = lista(d.produtos, "Produtos", 300).map((p) => {
      const foto = String(p.foto || "");
      if (foto && !PADRAO_FOTO.test(foto)) throw new Error("Foto inválida.");
      const cor = String(p.cor || "");
      if (cor && !/^#[0-9a-fA-F]{6}$/.test(cor)) throw new Error("Cor inválida.");
      if (!CATEGORIAS.includes(p.cat)) throw new Error("Categoria inválida.");
      if (!["", "acai", "sorvete", "outro"].includes(p.tipo || "")) throw new Error("Tipo de base inválido.");
      if (!ID.test(String(p.id))) throw new Error("Código de produto inválido.");
      return { id: String(p.id), cat: p.cat, nome: texto(p.nome, "Nome do produto", 1, 60), desc: texto(p.desc, "Descrição", 0, 120),
        preco: inteiro(p.preco, "Preço do produto", 0, 100000), arte: texto(p.arte, "Desenho", 0, 30), cor, foto,
        ativo: !!p.ativo, esgotado: !!p.esgotado, tipo: p.tipo || "" };
    });
    idsUnicos(produtos, "Produtos");
    if (!produtos.some((p) => p.cat === "base")) throw new Error("Deixe pelo menos uma base.");
    const idsProduto = new Set(produtos.map((p) => p.id)), idsTamanho = new Set(tamanhos.map((t) => t.id));

    const combos = lista(d.combos || [], "Combos", 100).map((c) => {
      if (!ID.test(String(c.id))) throw new Error("Código de combo inválido.");
      if (!idsTamanho.has(c.tam)) throw new Error(`Combo ${c.nome}: tamanho não existe mais.`);
      if (!idsProduto.has(c.base)) throw new Error(`Combo ${c.nome}: base não existe mais.`);
      const r = { id: String(c.id), nome: texto(c.nome, "Nome do combo", 1, 60), desc: texto(c.desc, "Descrição do combo", 0, 120), tam: c.tam, base: c.base,
        preco: inteiro(c.preco, "Preço do combo", 0, 100000), promo: !!c.promo, precoDe: inteiro(c.precoDe || 0, "Preço antigo", 0, 100000),
        precoPromo: inteiro(c.precoPromo || 0, "Preço promocional", 0, 100000), foto: fotoValida(c.foto),
        itens: [...new Set(lista(c.itens || [], "Itens do combo", 40).map(String).filter((id) => idsProduto.has(id)))] };
      if (r.promo && !(r.precoPromo > 0)) throw new Error(`Coloque o preço promocional de ${r.nome}.`);
      return r;
    });
    idsUnicos(combos, "Combos");
    const idsCombo = new Set(combos.map((c) => c.id));

    const bairros = lista(d.bairros || [], "Bairros", 200).map((b) => ({ nome: texto(b.nome, "Nome do bairro", 1, 60), taxa: inteiro(b.taxa, "Taxa do bairro", 0, 100000) }));
    if (new Set(bairros.map((b) => b.nome.toLowerCase())).size !== bairros.length) throw new Error("Bairros: há nomes repetidos.");

    const cupons = lista(d.cupons || [], "Cupons", 100).map((c) => {
      const codigo = String(c.codigo || "").trim().toUpperCase();
      if (!/^[A-Z0-9_-]{2,20}$/.test(codigo)) throw new Error("Cupom: use de 2 a 20 letras ou números, sem espaço.");
      const validade = String(c.validade || "");
      if (validade && !/^\d{4}-\d{2}-\d{2}$/.test(validade)) throw new Error(`Cupom ${codigo}: data inválida.`);
      const pegar = (campo, existe) => [...new Set(lista(c[campo] || [], `Cupom ${codigo}`, 60).map(String).filter((id) => existe.has(id)))];
      return { codigo, desconto: inteiro(c.desconto, `Desconto do cupom ${codigo}`, 1, 100), validade, ativo: !!c.ativo, restrito: !!c.restrito,
        minimo: inteiro(c.minimo || 0, `Mínimo do cupom ${codigo}`, 0, 1000000),
        tamanhos: pegar("tamanhos", idsTamanho), bases: pegar("bases", idsProduto), combos: pegar("combos", idsCombo), adicionais: pegar("adicionais", idsProduto) };
    });
    if (new Set(cupons.map((c) => c.codigo)).size !== cupons.length) throw new Error("Cupons: há códigos repetidos.");

    return { ok: true, dados: { loja, tamanhos, produtos, combos, bairros, cupons } };
  } catch (e) {
    return { ok: false, erro: e.message };
  }
}

// Endereços de foto usados por um conjunto de produtos (para apagar as que ficaram sem uso).
export const fotosUsadas = (...listas) => new Set(listas.flat().map((p) => p.foto).filter(Boolean));
function fotoValida(f) { const foto = String(f || ""); if (foto && !PADRAO_FOTO.test(foto)) throw new Error("Foto inválida."); return foto; }
