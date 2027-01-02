/* Tabelas do banco D1. Elas são criadas sozinhas na primeira abertura do site. */
import { DADOS_INICIAIS } from "./dados-iniciais.js";
import { gravarCardapio } from "./cardapio.js";

export const ESQUEMA = [
  `CREATE TABLE IF NOT EXISTS configuracao (chave TEXT PRIMARY KEY, valor TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS tamanhos (id TEXT PRIMARY KEY, nome TEXT NOT NULL, ml INTEGER NOT NULL, preco INTEGER NOT NULL,
     fruta INTEGER NOT NULL DEFAULT 0, complemento INTEGER NOT NULL DEFAULT 0, calda INTEGER NOT NULL DEFAULT 0,
     descricao TEXT NOT NULL DEFAULT '', foto TEXT NOT NULL DEFAULT '', ordem INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS produtos (id TEXT PRIMARY KEY, categoria TEXT NOT NULL, nome TEXT NOT NULL, descricao TEXT NOT NULL DEFAULT '',
     preco INTEGER NOT NULL, arte TEXT NOT NULL DEFAULT '', cor TEXT NOT NULL DEFAULT '', foto TEXT NOT NULL DEFAULT '',
     ativo INTEGER NOT NULL DEFAULT 1, esgotado INTEGER NOT NULL DEFAULT 0, tipo TEXT NOT NULL DEFAULT '', ordem INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS combos (id TEXT PRIMARY KEY, nome TEXT NOT NULL, descricao TEXT NOT NULL DEFAULT '', tamanho TEXT NOT NULL,
     base TEXT NOT NULL, preco INTEGER NOT NULL DEFAULT 0, promocao INTEGER NOT NULL DEFAULT 0, preco_de INTEGER NOT NULL DEFAULT 0,
     preco_promocao INTEGER NOT NULL DEFAULT 0, foto TEXT NOT NULL DEFAULT '', ordem INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS combo_itens (combo TEXT NOT NULL REFERENCES combos(id) ON DELETE CASCADE,
     produto TEXT NOT NULL REFERENCES produtos(id) ON DELETE CASCADE, ordem INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (combo, produto))`,
  `CREATE TABLE IF NOT EXISTS bairros (nome TEXT PRIMARY KEY, taxa INTEGER NOT NULL, ordem INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS cupons (codigo TEXT PRIMARY KEY, desconto INTEGER NOT NULL, validade TEXT NOT NULL DEFAULT '',
     ativo INTEGER NOT NULL DEFAULT 1, restrito INTEGER NOT NULL DEFAULT 0, minimo INTEGER NOT NULL DEFAULT 0, ordem INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS cupom_alvos (cupom TEXT NOT NULL REFERENCES cupons(codigo) ON DELETE CASCADE,
     tipo TEXT NOT NULL CHECK (tipo IN ('tamanho','base','combo','adicional')), alvo TEXT NOT NULL, PRIMARY KEY (cupom, tipo, alvo))`,
  `CREATE TABLE IF NOT EXISTS pedidos (codigo TEXT PRIMARY KEY, hora TEXT NOT NULL, bairro TEXT NOT NULL, itens TEXT NOT NULL,
     subtotal INTEGER NOT NULL, desconto INTEGER NOT NULL, entrega INTEGER NOT NULL, total INTEGER NOT NULL,
     usado INTEGER NOT NULL DEFAULT 0, distancia REAL NOT NULL DEFAULT 0, endereco TEXT,
     pago INTEGER NOT NULL DEFAULT 0, segredo TEXT NOT NULL DEFAULT '', mp_id TEXT NOT NULL DEFAULT '', checado INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS distancias (chave TEXT PRIMARY KEY, km REAL NOT NULL, lat REAL, lng REAL, destino TEXT NOT NULL DEFAULT '', criada INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ceps (cep TEXT PRIMARY KEY, dados TEXT NOT NULL, criada INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessoes (id TEXT PRIMARY KEY, criada INTEGER NOT NULL, expira INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS tentativas (chave TEXT PRIMARY KEY, contagem INTEGER NOT NULL, inicio INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS registros (id INTEGER PRIMARY KEY AUTOINCREMENT, hora TEXT NOT NULL, tipo TEXT NOT NULL, ip TEXT NOT NULL, detalhe TEXT NOT NULL DEFAULT '')`,
];

// Colunas novas para bancos que já existiam (se a coluna já existe, o erro é esperado e ignorado).
const MIGRACOES = [
  "ALTER TABLE pedidos ADD COLUMN pago INTEGER NOT NULL DEFAULT 0",
  "ALTER TABLE pedidos ADD COLUMN segredo TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE pedidos ADD COLUMN mp_id TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE pedidos ADD COLUMN checado INTEGER NOT NULL DEFAULT 0",
];

let pronto = false;

// Cria as tabelas (se faltarem) e grava o cardápio de exemplo uma única vez.
export async function garantirBanco(DB) {
  if (pronto) return;
  await DB.batch(ESQUEMA.map((sql) => DB.prepare(sql)));
  for (const sql of MIGRACOES) { try { await DB.prepare(sql).run(); } catch { /* a coluna já existe */ } }
  const jaIniciado = await DB.prepare("SELECT valor FROM configuracao WHERE chave = 'iniciado'").first();
  if (!jaIniciado) {
    await gravarCardapio(DB, DADOS_INICIAIS, [DB.prepare("INSERT OR IGNORE INTO configuracao (chave, valor) VALUES ('iniciado', '1')")]);
  }
  pronto = true;
}

// Só para os testes: força recriar o estado.
export const reiniciarVerificacao = () => { pronto = false; };
