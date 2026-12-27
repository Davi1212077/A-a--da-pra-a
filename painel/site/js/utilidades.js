/* Funções pequenas usadas por todo o painel. */
const buscar = (seletor, dentro = document) => dentro.querySelector(seletor);
const buscarTodos = (seletor, dentro = document) => [...dentro.querySelectorAll(seletor)];
const areaPrincipal = buscar("#app");
const escapar = (texto) => String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const formatarReais = (centavos) => "R$ " + (centavos / 100).toFixed(2).replace(".", ",");
const paraCentavos = (v) => Math.max(0, Math.round(parseFloat(String(v).replace(",", ".")) * 100) || 0);
const emReais = (centavos) => (centavos / 100).toFixed(2).replace(".", ",");

let tempoAviso;
function avisar(texto) {
  const el = buscar("#toast"); el.textContent = texto; el.hidden = false;
  clearTimeout(tempoAviso); tempoAviso = setTimeout(() => { el.hidden = true; }, 3200);
}

// Fala com o servidor do painel. Se a sessão acabou, volta para a tela de entrada.
async function chamarServidor(caminho, opcoes = {}) {
  const corpo = opcoes.corpo;
  const resposta = await fetch("/api/" + caminho, {
    method: opcoes.metodo || (corpo === undefined ? "GET" : "POST"), credentials: "same-origin",
    headers: corpo === undefined || corpo instanceof Blob ? {} : { "Content-Type": "application/json" },
    body: corpo === undefined ? undefined : corpo instanceof Blob ? corpo : JSON.stringify(corpo),
  });
  let r = {};
  try { r = await resposta.json(); } catch (e) { /* resposta sem JSON */ }
  if (resposta.status === 401 && caminho !== "entrar" && caminho !== "senha/trocar") { sessaoAcabou(); throw new Error("Entre de novo."); }
  if (!resposta.ok || r.ok === false) throw new Error(r.erro || "Não deu certo. Tente de novo.");
  return r;
}

// Desenho da lixeira (usado nos botões de apagar).
const ICONE_LIXO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>';
