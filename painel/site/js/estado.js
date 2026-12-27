/* O que o painel guarda na memória enquanto está aberto. */
let dados = null;          // cardápio completo (o que está sendo editado)
let alterado = false;      // há mudança ainda não salva?
let saude = null;          // resposta de /api/saude
let aba = "pedidos";       // aba aberta
let subaba = "tamanhos";   // subaba de Produtos
let pedidos = [];
const abertos = new Set(); // cartões abertos, para não fecharem ao redesenhar
let passoConexao = 0;      // passo aberto no assistente de Conexões
const mapaTeste = { codigo: "", resultado: null };
function sessaoAcabou() { dados = null; iniciarPainel(); }
function marcarAlterado() { alterado = true; const b = buscar("#barra-salvar"); if (b) b.hidden = false; }
