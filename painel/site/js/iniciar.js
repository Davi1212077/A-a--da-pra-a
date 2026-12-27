/* Começo do painel: descobre se precisa criar senha, entrar ou já pode editar. */
const ABAS = [["pedidos", "Pedidos"], ["produtos", "Produtos"], ["loja", "Loja"], ["conexoes", "Conexões"]];
async function iniciarPainel() {
  try {
    const estado = await chamarServidor("estado");
    if (!estado.logado) { buscar("#botao-conexoes").hidden = true; return telaEntrada(estado); }
    dados = await chamarServidor("dados"); alterado = false;
    saude = await chamarServidor("saude").catch(() => null);
    desenharCasca();
  } catch (x) { areaPrincipal.innerHTML = `<p class="cartao erro">${escapar(x.message)}</p>`; }
}
function desenharCasca() {
  areaPrincipal.innerHTML = `<nav class="abas" aria-label="Seções">${ABAS.map(([id, nome]) => `<button type="button" class="btn mini ${id === aba ? "" : "claro"}" data-aba="${id}">${nome}</button>`).join("")}</nav>
    <div id="conteudo"></div>
    <div class="salvar" id="barra-salvar" hidden><span id="mensagem-salvar" style="flex:1">Você mudou coisas. Salve para o site mostrar.</span>
    <button class="btn mini" id="salvar" type="button">Salvar</button><button class="btn claro mini" id="descartar" type="button">Descartar</button></div>`;
  buscarTodos("[data-aba]").forEach((b) => b.onclick = () => irParaAba(b.dataset.aba));
  buscar("#salvar").onclick = salvarTudo;
  buscar("#descartar").onclick = async () => { dados = await chamarServidor("dados"); alterado = false; buscar("#barra-salvar").hidden = true; irParaAba(aba); avisar("Mudanças descartadas."); };
  buscar("#botao-conexoes").onclick = () => irParaAba("conexoes");
  irParaAba(aba);
}
async function irParaAba(nome) {
  aba = nome;
  buscarTodos("[data-aba]").forEach((b) => { b.classList.toggle("claro", b.dataset.aba !== nome); });
  const conteudo = buscar("#conteudo");
  try {
    if (nome === "pedidos") await abaPedidos();
    else if (nome === "produtos") abaProdutos();
    else if (nome === "loja") abaLoja();
    else await abaConexoes();
  } catch (x) { conteudo.innerHTML = `<p class="cartao erro">${escapar(x.message)}</p>`; }
  atualizarBotaoConexoes();
}
async function salvarTudo() {
  const botao = buscar("#salvar"); botao.disabled = true;
  try { await chamarServidor("dados", { metodo: "PUT", corpo: dados }); dados = await chamarServidor("dados"); alterado = false; buscar("#barra-salvar").hidden = true; avisar("Salvo! O site já mostra as mudanças."); irParaAba(aba); }
  catch (x) { avisar(x.message); } finally { botao.disabled = false; }
}
iniciarPainel();
