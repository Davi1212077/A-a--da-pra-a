/* Conversa com o servidor da loja (mesmo endereço do site, caminhos /api/...). */
let erroDeCarga = "";

// Sem "corpo" faz uma consulta (GET); com "corpo" envia dados (POST).
async function chamarServidor(caminho, corpo) {
  let resposta;
  try {
    const opcoes = corpo === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) };
    if (window.AbortSignal && AbortSignal.timeout) opcoes.signal = AbortSignal.timeout(30000);
    resposta = await (await fetch(caminho, opcoes)).json();
  } catch (e) {
    throw new Error("Não consegui falar com o servidor. Confira a internet e tente de novo.");
  }
  if (!resposta.ok) throw new Error(resposta.erro || "O servidor recusou o pedido.");
  return resposta;
}

// Busca o cardápio atualizado. Mostra a cópia guardada enquanto isso.
async function carregarCardapio() {
  try {
    const r = await chamarServidor("/api/cardapio");
    const novo = normalizar(r);
    const primeira = !dadosProntos;
    erroDeCarga = ""; dadosProntos = true;
    if (JSON.stringify(novo) === JSON.stringify(BD) && !primeira) return;
    BD = novo; gravar("cache", novo);
    if (primeira || ["", "#inicio"].includes(location.hash)) mostrar(); else atualizarTopo();
  } catch (e) {
    if (!dadosProntos) { erroDeCarga = e.message; telaCarregando(); } else avisar("Sem conexão: mostrando o último cardápio salvo");
  }
}

function telaCarregando() {
  areaPrincipal.innerHTML = erroDeCarga
    ? `<div class="wrap estreito vazio"><h2>Não consegui abrir o cardápio</h2><p style="margin:10px 0 20px">${escapar(erroDeCarga)}</p><button class="btn manga" id="de-novo">Tentar de novo</button></div>`
    : `<div class="wrap estreito vazio"><h2>Abrindo o cardápio...</h2></div>`;
  const b = buscar("#de-novo");
  if (b) b.onclick = () => { erroDeCarga = ""; telaCarregando(); carregarCardapio(); };
}
