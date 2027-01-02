/* Aba Pedidos: lista, busca por código, conferir mensagem colada e marcar como atendido. */
async function abaPedidos() {
  pedidos = (await chamarServidor("pedidos")).pedidos;
  desenharPedidos();
}
function dataCurta(iso) { try { return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } }
function desenharPedidos(filtro = "", mensagem = "") {
  const f = filtro.trim().toUpperCase();
  const lista = pedidos.filter((p) => !f || p.codigo.includes(f));
  const achado = (mensagem.match(/#([A-Z]{5})\b/) || [])[1];
  const conferencia = !mensagem ? "" : achado && pedidos.find((p) => p.codigo === achado)
    ? `<p class="ok">Pedido ${achado} encontrado. Confira o total: ${formatarReais(pedidos.find((p) => p.codigo === achado).total)}.</p>`
    : '<p class="erro">Não achei esse pedido. Cuidado: a mensagem pode ter sido alterada.</p>';
  areaPrincipal.querySelector("#conteudo").innerHTML = `
    <div class="cartao"><label class="campo">Buscar pelo código<input id="busca" placeholder="Ex.: ABCDE" value="${escapar(filtro)}" maxlength="5"></label>
    <label class="campo" style="margin-top:12px">Conferir mensagem recebida no WhatsApp<textarea id="mensagem" placeholder="Cole aqui a mensagem do cliente">${escapar(mensagem)}</textarea></label>
    <div id="resultado-conferencia" style="margin-top:8px">${conferencia}</div></div>
    ${lista.length ? lista.map((p) => `<article class="cartao ficha" style="${p.usado ? "opacity:.6" : ""}">
      <h3>#${escapar(p.codigo)} · ${formatarReais(p.total)}</h3>
      <p class="suave">${escapar(dataCurta(p.hora))}${p.bairro ? " · " + escapar(p.bairro) : ""}</p>
      <ul>${p.linhas.map((l) => `<li>${escapar(l)}</li>`).join("")}</ul>
      ${p.endereco ? `<p style="margin-top:8px"><b>Entrega:</b> ${escapar(p.endereco)}</p>` : ""}
      ${p.pix ? `<p style="margin-top:8px">${p.pix === "pago" ? '<span class="ok">Pix pago</span>' : '<b style="color:#B8500C">Aguardando Pix</b> <button class="btn mini" data-pago="' + escapar(p.codigo) + '">Confirmar que recebi o Pix</button>'}</p>` : ""}
      <div class="ctrl">${p.usado ? '<span class="ok">Atendido</span>' : `<button class="btn mini verde" data-atender="${escapar(p.codigo)}">Marcar como atendido</button>`}</div></article>`).join("")
      : '<p class="cartao suave">Nenhum pedido por aqui ainda. Quando um cliente enviar, ele aparece nesta lista.</p>'}`;
  buscar("#busca").oninput = (e) => { desenharPedidos(e.target.value, buscar("#mensagem").value); buscar("#busca").focus(); };
  buscar("#mensagem").oninput = (e) => { buscar("#resultado-conferencia").innerHTML = ""; clearTimeout(buscar("#mensagem")._t); buscar("#mensagem")._t = setTimeout(() => { const v = e.target.value; desenharPedidos(buscar("#busca").value, v); buscar("#mensagem").focus(); }, 400); };
  buscarTodos("[data-pago]").forEach((b) => b.onclick = async () => {
    try { await chamarServidor("pedidos/pago", { corpo: { codigo: b.dataset.pago } }); pedidos.find((p) => p.codigo === b.dataset.pago).pix = "pago"; desenharPedidos(buscar("#busca").value); avisar("Pix confirmado. O cliente já pode enviar o pedido."); }
    catch (x) { avisar(x.message); }
  });
  buscarTodos("[data-atender]").forEach((b) => b.onclick = async () => {
    try { await chamarServidor("pedidos/usar", { corpo: { codigo: b.dataset.atender } }); pedidos.find((p) => p.codigo === b.dataset.atender).usado = true; desenharPedidos(buscar("#busca").value); avisar("Pedido marcado como atendido."); }
    catch (x) { avisar(x.message); }
  });
}
