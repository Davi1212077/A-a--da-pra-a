/* Assistente de Conexões: 3 passos. Tudo aqui se confere sozinho pelo servidor. */
const PASSOS = ["Cloudflare", "Mapa", "Teste final"];
const tudoLigado = () => !!saude && saude.d1 && saude.r2 && saude.access.ligado && saude.mapa.ligado;
const marca = (ok) => ok ? '<span class="ok">✔ pronto</span>' : '<span class="erro">✖ falta</span>';

async function abaConexoes() {
  saude = (await chamarServidor("saude"));
  if (!mapaTeste.codigo) mapaTeste.codigo = (await chamarServidor("mapa/codigo")).codigo;
  desenharConexoes();
}
function desenharConexoes() {
  const trilha = `<div class="trilha">${PASSOS.map((nome, i) => `<button type="button" class="no ${i === passoConexao ? "agora" : ""} ${(i === 0 && saude.access.ligado) || (i === 1 && saude.mapa.ligado) ? "pronto ligado" : ""}" data-passo="${i}"><i>${i + 1}</i>${nome}</button>`).join("")}</div>`;
  const passos = [passoCloudflare, passoMapa, passoFinal];
  buscar("#conteudo").innerHTML = `<section class="cartao">${trilha}<div style="margin-top:16px">${passos[passoConexao]()}</div></section>`;
  buscarTodos("[data-passo]").forEach((b) => b.onclick = () => { passoConexao = Number(b.dataset.passo); desenharConexoes(); });
  buscarTodos("[data-ir-passo]").forEach((b) => b.onclick = () => { passoConexao = Number(b.dataset.irPasso); desenharConexoes(); });
  ligarMapa(); atualizarBotaoConexoes();
}
function passoCloudflare() {
  return `<h3>Passo 1: Cloudflare</h3><p class="suave">Aqui o site confere se o banco, as fotos e a proteção de acesso estão funcionando.</p>
  <div class="tarefa" style="margin-top:14px"><div><b>Banco de dados (D1): ${marca(saude.d1)}</b></div></div>
  <div class="tarefa" style="margin-top:10px"><div><b>Fotos (R2): ${marca(saude.r2)}</b></div></div>
  <div class="tarefa" style="margin-top:10px"><div><b>Proteção Access: ${marca(saude.access.ligado)}</b>
    ${saude.access.ligado ? "" : '<span class="suave">No Cloudflare: Zero Trust → Access → Applications → adicione o endereço deste painel, permita só o seu e-mail e copie o "Application Audience (AUD)" e o nome da equipe para as variáveis ACCESS_AUD e ACCESS_TEAM do painel. O LEIA-ME mostra com fotos de onde clicar.</span>'}</div></div>
  <div class="tarefa" style="margin-top:10px"><div><b>Turnstile (anti-robô, opcional): ${saude.turnstile.chave && saude.turnstile.segredo ? marca(true) : '<span class="suave">desligado</span>'}</b></div></div>
  <div class="tarefa" style="margin-top:10px"><div><b>Pix com confirmação automática (Mercado Pago, opcional): ${saude.pixAuto ? marca(true) : '<span class="suave">desligado. A loja confirma o Pix na mão, na aba Pedidos.</span>'}</b></div></div>
  <button class="btn" style="margin-top:16px" data-ir-passo="1">Continuar para o mapa</button> <button class="btn claro mini" id="conferir-de-novo">Conferir de novo</button>`;
}
function passoMapa() {
  const m = saude.mapa;
  return `<h3>Passo 2: Mapa (cálculo da entrega por distância)</h3>
  <p class="suave">Só precisa se você quer cobrar a entrega por distância. Se preferir por bairro, pode pular.</p>
  <div class="tarefa" style="margin-top:14px"><span class="num">1</span><div><b>Copie este código</b>
    <textarea id="codigo-mapa" readonly rows="5" style="font:12px monospace">${escapar(mapaTeste.codigo)}</textarea><button class="btn mini claro" id="copiar-codigo">Copiar código</button></div></div>
  <div class="tarefa" style="margin-top:14px"><span class="num">2</span><div><b>Cole em script.google.com</b><span class="suave">Novo projeto → apague tudo → cole o código → Implantar → Nova implantação → App da Web → "Qualquer pessoa" → Implantar. Copie o link que termina em /exec.</span></div></div>
  <div class="tarefa" style="margin-top:14px"><span class="num">3</span><div><label class="campo">Cole o link aqui<input id="link-mapa" placeholder="https://script.google.com/macros/s/.../exec"></label>
    <button class="btn mini" id="salvar-link">Salvar link</button> ${m.configurado ? '<span class="ok">link salvo</span>' : ""}</div></div>
  <div class="tarefa" style="margin-top:14px"><span class="num">4</span><div><label class="campo">Endereço para testar<input id="endereco-teste" placeholder="Rua, número, bairro, cidade"></label>
    <button class="btn mini" id="testar-mapa" ${m.configurado ? "" : "disabled"}>Testar</button><p id="resultado-mapa" aria-live="polite">${mapaTeste.resultado || ""}</p></div></div>`;
}
function passoFinal() {
  const itens = [["Banco de dados", saude.d1], ["Fotos", saude.r2], ["Proteção Access", saude.access.ligado], ["Mapa funcionando", saude.mapa.ligado]];
  return `<h3>Passo 3: Teste final</h3>${itens.map(([n, ok]) => `<p style="margin-top:8px">${marca(ok)} ${n}</p>`).join("")}
  ${tudoLigado() ? '<p class="ok" style="margin-top:14px">Tudo ligado! Esta aba some quando você sair da tela.</p>' : '<p class="aviso" style="margin-top:14px">Falta alguma coisa. Volte ao passo indicado como "falta".</p>'}
  <button class="btn claro" style="margin-top:12px" id="conferir-de-novo">Conferir de novo</button>`;
}
function ligarMapa() {
  const de_novo = buscar("#conferir-de-novo"); if (de_novo) de_novo.onclick = async () => { saude = await chamarServidor("saude"); desenharConexoes(); };
  const copiar = buscar("#copiar-codigo");
  if (copiar) copiar.onclick = async () => { try { await navigator.clipboard.writeText(mapaTeste.codigo); avisar("Código copiado."); } catch (e) { buscar("#codigo-mapa").select(); avisar("Segure no texto e copie."); } };
  const salvar = buscar("#salvar-link");
  if (salvar) salvar.onclick = async () => { try { await chamarServidor("mapa/salvar", { corpo: { url: buscar("#link-mapa").value } }); saude = await chamarServidor("saude"); avisar("Link salvo."); desenharConexoes(); } catch (x) { avisar(x.message); } };
  const testar = buscar("#testar-mapa");
  if (testar) testar.onclick = async () => {
    const r = buscar("#resultado-mapa"); r.textContent = "Testando..."; r.className = "";
    try {
      const x = await chamarServidor("mapa/testar", { corpo: { endereco: buscar("#endereco-teste").value } });
      await chamarServidor("mapa/ligar", { corpo: {} }); saude = await chamarServidor("saude");
      mapaTeste.resultado = `<span class="ok">Funcionou: ${String(x.km).replace(".", ",")} km, entrega ${formatarReais(x.taxa)}. Cobrança por distância ligada.</span>`;
      dados = (await chamarServidor("dados")); desenharConexoes();
    } catch (x) { r.className = "erro"; r.textContent = x.message; }
  };
}
// O botão do canto: ponto verde com "+" quando tudo está ligado.
function atualizarBotaoConexoes() {
  const b = buscar("#botao-conexoes"); if (!b) return;
  b.hidden = !dados; b.classList.toggle("ligado", tudoLigado());
  buscar("#ponto-conexoes").hidden = !tudoLigado();
  const t = buscar("[data-aba=conexoes]"); if (t) t.hidden = tudoLigado() && aba !== "conexoes";
}
