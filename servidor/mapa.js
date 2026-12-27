/* Distância de entrega (pelo Apps Script do mapa) e consulta de CEP (ViaCEP). */
import fretesRegras from "../compartilhado/frete.js";
import enderecos from "../compartilhado/endereco.js";
import { lerConfig } from "./cardapio.js";
import { limitar } from "./seguranca.js";
import { sha256Hex, limpo } from "./utilitarios.js";

const { taxaDistancia } = fretesRegras;
const { textoEndereco, cepValido, soDigitos, semAcento } = enderecos;

export const URL_MAPA = /^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/;
const VALIDADE_DISTANCIA = 30 * 86400, VALIDADE_CEP = 90 * 86400, LIMITE_DIARIO = 800;

// Pergunta ao Apps Script a distância entre dois endereços.
export async function perguntarMapa(segredos, origem, destino) {
  if (!URL_MAPA.test(segredos.mapaUrl || "") || !segredos.mapaChave) return { ok: false, erro: "O mapa ainda não foi ligado." };
  try {
    const r = await fetch(segredos.mapaUrl, {
      method: "POST", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ chave: segredos.mapaChave, origem, destino }), signal: AbortSignal.timeout(15000),
    });
    const dados = await r.json();
    if (!dados.ok) return { ok: false, erro: String(dados.erro || "O mapa recusou o pedido.") };
    return { ok: true, km: Number(dados.km), lat: Number(dados.lat), lng: Number(dados.lng), destino: limpo(dados.destino, 200) };
  } catch (e) {
    return { ok: false, erro: "O mapa não respondeu agora. Tente de novo em instantes." };
  }
}

// Frete por distância. "q" traz rua, número, bairro, cidade, cep ou lat/lng.
export async function calcularFrete(DB, loja, q) {
  const origem = loja.lojaLocal || [loja.endereco, loja.cidade].filter(String).join(", ");
  if (!origem) return { ok: false, erro: "A loja ainda não tem endereço no sistema." };
  const gps = Number.isFinite(q.lat) && Number.isFinite(q.lng) && Math.abs(q.lat) <= 90 && Math.abs(q.lng) <= 180;
  let destino;
  if (gps) destino = `${q.lat.toFixed(5)},${q.lng.toFixed(5)}`;
  else {
    if (String(q.rua || "").trim().length < 3) return { ok: false, erro: "Informe o endereço." };
    destino = textoEndereco({ rua: limpo(q.rua, 100), numero: limpo(q.numero, 10), semNumero: !!q.semNumero, bairro: limpo(q.bairro, 60), cidade: limpo(q.cidade, 60) || loja.cidade, cep: q.cep });
  }
  const chave = await sha256Hex(semAcento(origem) + "|" + semAcento(destino));
  const agora = Math.floor(Date.now() / 1000);
  let r = await DB.prepare("SELECT km, lat, lng, destino FROM distancias WHERE chave = ? AND criada > ?").bind(chave, agora - VALIDADE_DISTANCIA).first();
  if (!r) {
    if (!(await limitar(DB, "mapa:dia", LIMITE_DIARIO, 86400)).ok) return { ok: false, erro: "O mapa atingiu o limite de hoje. Escolha o seu bairro na lista." };
    const segredos = await lerConfig(DB, ["mapaUrl", "mapaChave"]);
    const rota = await perguntarMapa(segredos, origem, destino);
    if (!rota.ok) return rota;
    r = rota;
    await DB.prepare("INSERT OR REPLACE INTO distancias (chave, km, lat, lng, destino, criada) VALUES (?, ?, ?, ?, ?, ?)").bind(chave, r.km, r.lat, r.lng, r.destino, agora).run();
  }
  if (Number(loja.freteMax) > 0 && r.km > Number(loja.freteMax))
    return { ok: false, erro: `Esse endereço fica a ${String(r.km).replace(".", ",")} km. Entregamos até ${String(loja.freteMax).replace(".", ",")} km.` };
  return { ok: true, km: r.km, taxa: taxaDistancia(r.km, loja), destino: r.destino, lat: gps ? q.lat : r.lat, lng: gps ? q.lng : r.lng };
}

// Procura rua e bairro pelo CEP. Em cidade de CEP único, a rua vem vazia ("unico").
export async function buscarCep(DB, cepBruto) {
  if (!cepValido(cepBruto)) return { ok: false, erro: "CEP com 8 números." };
  const cep = soDigitos(cepBruto), agora = Math.floor(Date.now() / 1000);
  let dados;
  const guardado = await DB.prepare("SELECT dados FROM ceps WHERE cep = ? AND criada > ?").bind(cep, agora - VALIDADE_CEP).first();
  if (guardado) dados = JSON.parse(guardado.dados);
  else {
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: AbortSignal.timeout(6000) });
      dados = await r.json();
    } catch (e) {
      return { ok: false, erro: "Não consegui consultar o CEP agora. Digite a rua e o bairro." };
    }
    if (dados.erro) return { ok: false, erro: "CEP não encontrado. Confira os números ou digite a rua e o bairro." };
    dados = { rua: limpo(dados.logradouro, 100), bairro: limpo(dados.bairro, 60), cidade: limpo(dados.localidade, 60), uf: limpo(dados.uf, 2) };
    await DB.prepare("INSERT OR REPLACE INTO ceps (cep, dados, criada) VALUES (?, ?, ?)").bind(cep, JSON.stringify(dados), agora).run();
  }
  return { ok: true, cep, ...dados, unico: !dados.rua };
}
