/* Dados do cliente e entrega: nome, telefone, CEP, bairro/setor/loteamento, rua, número e referência. */

// Lê o formulário e guarda no celular. Bairro, rua e CEP ficam só neste aparelho.
function salvarCliente() {
  const f = buscar("#form-dados"); if (!f) return;
  cliente = { ...cliente, nome: f.nome.value.trim(), fone: f.fone.value.trim(), modo: f.modo.value, cep: soDigitos(f.cep.value),
    bairro: f.bairro.value.trim(), rua: f.rua.value.trim(), numero: f.numero.value.trim(), semNumero: f.semNumero.checked, ref: f.ref.value.trim() };
  gravar("cliente", cliente);
}

const chaveEndereco = () => [cliente.cep, cliente.rua, cliente.numero, cliente.semNumero, cliente.bairro].join("|");
const enderecoCompleto = () => !validarEndereco(cliente);

function formDados() {
  const lista = !modoDistancia();
  const achado = acharBairro(BD.bairros, cliente.bairro);
  const campoBairro = lista
    ? `<label class="campo cheio">Bairro, setor ou loteamento<select id="bairro" name="bairro"><option value="">Escolha</option>${BD.bairros.map((b) => `<option ${achado && achado.nome === b.nome ? "selected" : ""}>${escapar(b.nome)}</option>`).join("")}</select></label>`
    : `<label class="campo cheio">Bairro, setor ou loteamento<input id="bairro" name="bairro" autocomplete="address-level3" value="${escapar(cliente.bairro)}"></label>`;
  return `<form class="form" id="form-dados" novalidate>
   <label class="campo">Nome<input id="nome" name="nome" autocomplete="name" value="${escapar(cliente.nome)}"></label>
   <label class="campo">Telefone<input id="fone" name="fone" type="tel" autocomplete="tel" value="${escapar(cliente.fone)}"></label>
   <div class="cheio chips" role="radiogroup" aria-label="Como receber">
     <label><input type="radio" name="modo" value="entrega" ${cliente.modo !== "retirada" ? "checked" : ""}>Entrega</label>
     <label><input type="radio" name="modo" value="retirada" ${cliente.modo === "retirada" ? "checked" : ""}>Retirar na loja</label></div>
   <div class="cheio form so-entrega" style="margin:0" ${cliente.modo === "retirada" ? "hidden" : ""}>
     <label class="campo">CEP<input id="cep" name="cep" inputmode="numeric" autocomplete="postal-code" maxlength="9" placeholder="00000-000" value="${escapar(formatarCep(cliente.cep))}"></label>
     <p class="suave" id="cep-msg" role="status" style="align-self:end"></p>
     ${campoBairro}
     <label class="campo cheio">Rua<input id="rua" name="rua" autocomplete="address-line1" value="${escapar(cliente.rua)}"></label>
     <label class="campo">Número<input id="numero" name="numero" inputmode="numeric" autocomplete="off" value="${escapar(cliente.numero)}" ${cliente.semNumero ? "disabled" : ""}></label>
     <label class="check" style="align-self:end;min-height:48px"><input type="checkbox" name="semNumero" ${cliente.semNumero ? "checked" : ""}>Sem número</label>
     <label class="campo cheio">Ponto de referência (opcional)<input id="ref" name="ref" maxlength="100" value="${escapar(cliente.ref)}"></label></div>
  </form><p class="suave" style="margin-top:8px">Fica salvo só neste celular. <button class="link" id="apagar-dados" type="button">Apagar meus dados</button></p>`;
}

let cepVez = 0, ultimoCep = "";
const mensagemCep = (texto, ruim) => { const m = buscar("#cep-msg"); if (m) { m.textContent = texto; m.className = ruim ? "erro" : "suave"; } };

// Quando o CEP tem 8 números, procura rua e bairro e preenche o que achar.
async function consultarCep(f, aoMudar) {
  const cep = soDigitos(f.cep.value);
  if (cep.length !== 8) { ultimoCep = ""; return mensagemCep(""); }
  if (cep === ultimoCep) return;
  ultimoCep = cep;
  const vez = ++cepVez; mensagemCep("Procurando o endereço...");
  try {
    const r = await chamarServidor("/api/cep?cep=" + cep);
    if (vez !== cepVez) return;
    cliente.cidade = r.cidade || "";
    if (r.unico) { mensagemCep("Esse CEP é de toda a cidade. Digite a rua e o bairro."); }
    else {
      f.rua.value = r.rua;
      if (modoDistancia()) f.bairro.value = r.bairro;
      else {
        const b = acharBairro(BD.bairros, r.bairro);
        f.bairro.value = b ? b.nome : "";
        mensagemCep(b ? "" : `Não achei "${r.bairro}" na lista de entrega. Escolha o seu bairro na lista.`, !b);
      }
      if (modoDistancia()) mensagemCep("");
    }
  } catch (x) {
    if (vez === cepVez) { cliente.cidade = ""; mensagemCep(x.message, true); }
  }
  salvarCliente(); if (aoMudar) aoMudar();
}

function ligarDados(aoMudar) {
  const f = buscar("#form-dados");
  f.onsubmit = (e) => e.preventDefault();
  f.oninput = f.onchange = (e) => {
    if (e.target.name === "cep") { const p = formatarCep(e.target.value); if (p !== e.target.value) e.target.value = p; }
    if (e.target.name === "semNumero") { f.numero.disabled = f.semNumero.checked; if (f.semNumero.checked) f.numero.value = ""; }
    salvarCliente(); buscar(".so-entrega", f).hidden = cliente.modo === "retirada";
    if (e.target.name === "cep") consultarCep(f, aoMudar);
    if (aoMudar) aoMudar();
  };
  buscar("#apagar-dados").onclick = () => {
    apagar("cliente"); cliente = { ...CLIENTE_VAZIO }; ultimoCep = ""; f.reset();
    buscarTodos("input:not([type=radio]):not([type=checkbox])", f).forEach((i) => (i.value = ""));
    f.bairro.value = ""; f.modo.value = "entrega"; f.semNumero.checked = false; f.numero.disabled = false; mensagemCep("");
    buscar(".so-entrega", f).hidden = false; avisar("Seus dados foram apagados deste celular"); if (aoMudar) aoMudar();
  };
}

/* ---- frete por distância ---- */
let atualSacola = () => {};
function mostrarFrete() {
  const el = buscar("#frete"); if (!el) return;
  if (!modoDistancia() || cliente.modo === "retirada") return (el.innerHTML = "");
  el.innerHTML = usarBairro ? `<div class="entrega"><span>Usando a taxa do bairro.</span><button class="link" id="por-mapa" type="button">Calcular pelo mapa</button></div>` :
    `<div class="entrega">${freteBuscando ? "<b>Calculando a entrega...</b>" : frete ? `<b class="ok">Entrega ${formatarReais(frete.taxa)}, a ${String(frete.km).replace(".", ",")} km</b><span class="suave">${gps ? "Pela sua localização" : "Endereço no mapa: " + escapar(frete.destino)}</span>` : freteErro ? `<b class="erro">${escapar(freteErro)}</b>` : "<span>Preencha o endereço para calcular a entrega.</span>"}
     <button class="btn mini" id="calc" type="button">Calcular pelo endereço</button><button class="btn mini claro" id="gps" type="button">Usar minha localização</button><span class="suave">Use a localização só se você estiver no local da entrega.</span>
     ${freteErro && BD.loja.freteReserva === "sim" ? '<button class="link" id="por-bairro" type="button">Escolher meu bairro na lista</button>' : ""}</div>`;
  const troca = (v) => { usarBairro = v; cliente.bairro = ""; gravar("cliente", cliente); frete = null; freteErro = ""; telaCarrinho(); };
  if (buscar("#por-mapa")) buscar("#por-mapa").onclick = () => troca(false);
  if (buscar("#por-bairro")) buscar("#por-bairro").onclick = () => troca(true);
  if (buscar("#calc")) buscar("#calc").onclick = () => { salvarCliente(); gps = null; calcularEntrega(); };
  if (buscar("#gps")) buscar("#gps").onclick = () => {
    const falhou = () => { freteBuscando = false; freteErro = "Não consegui a sua localização. Autorize no navegador ou calcule pelo endereço."; atualSacola(); };
    if (!navigator.geolocation) return falhou();
    freteBuscando = true; atualSacola();
    navigator.geolocation.getCurrentPosition((p) => { gps = { lat: p.coords.latitude, lng: p.coords.longitude }; calcularEntrega(); }, falhou, { enableHighAccuracy: true, timeout: 15000 });
  };
}

async function calcularEntrega() {
  if (!gps && !enderecoCompleto()) { freteErro = "Preencha o CEP, o bairro, a rua e o número."; return atualSacola(); }
  const vez = ++freteVez; freteBuscando = true; frete = null; freteErro = ""; atualSacola();
  try {
    const r = await chamarServidor("/api/frete", { cep: cliente.cep, rua: cliente.rua, numero: cliente.numero, semNumero: cliente.semNumero,
      bairro: cliente.bairro, cidade: cliente.cidade, lat: gps ? gps.lat : null, lng: gps ? gps.lng : null });
    if (vez !== freteVez) return;
    frete = r;
  } catch (x) { if (vez !== freteVez) return; freteErro = x.message; }
  freteBuscando = false; atualSacola();
}
