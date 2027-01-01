/* O que a loja sabe em cada momento: cardápio, dados do cliente e sacola. */
const CATS = { fruta: "Frutas", complemento: "Complementos", calda: "Caldas", extra: "Extras pagos", base: "Bases" };
const PASSOS = ["Base", "Frutas e complementos", "Extras", "Revisão"];
const LOJA_MINIMA = { nome: "Açaí", whatsapp: "", pix: "", endereco: "", abre: "00:00", fecha: "23:59", situacao: "auto", banner: "", cidade: "",
  freteModo: "bairro", freteReserva: "sim", mapaOk: "", turnstileChave: "" };
const CLIENTE_VAZIO = { nome: "", fone: "", modo: "entrega", cep: "", bairro: "", rua: "", numero: "", semNumero: false, ref: "", cidade: "" };

function normalizar(dados) {
  const d = { ...dados };
  d.loja = { ...LOJA_MINIMA, ...d.loja };
  d.produtos = (d.produtos || []).map((p) => ({ tipo: "", ...p }));
  d.tamanhos = (d.tamanhos || []).map((t) => ({ desc: "", ...t }));
  d.combos = d.combos || [];
  d.bairros = d.bairros || [];
  d.cupons = (d.cupons || []).map((c) => ({ tamanhos: [], bases: [], combos: [], adicionais: [], restrito: false, minimo: 0, ...c }));
  return d;
}

const cardapioGuardado = ler("cache", null);
let dadosProntos = !!(cardapioGuardado && cardapioGuardado.tamanhos && cardapioGuardado.tamanhos.length);
let BD = normalizar(dadosProntos ? cardapioGuardado : {});
let cliente = { ...CLIENTE_VAZIO, ...ler("cliente", {}) };
let sacola = ler("sacola", []), favoritos = ler("favoritos", []), pedidos = ler("pedidos", []);
let abaSacola = "sacola", frete = null, freteErro = "", freteBuscando = false, gps = null, usarBairro = false, freteVez = 0, copo = null, passo = 0, editando = -1, cupom = "", pagamento = "pix", troco = "";
const prod = (id) => BD.produtos.find((p) => p.id === id);
const tam = (id) => BD.tamanhos.find((t) => t.id === id) || BD.tamanhos[0];
const disponivel = (p) => p && p.ativo && !p.esgotado;
