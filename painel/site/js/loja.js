/* Aba Loja: dados da loja, horário, entrega, bairros, cupons e segurança. */
const loja_ = () => dados.loja;
function abaLoja() {
  const l = dados.loja;
  const simnao = (rotulo, k) => `<label class="check"><input type="checkbox" data-c="loja.${k}" data-t="simnao" ${l[k] === "sim" ? "checked" : ""}>${rotulo}</label>`;
  const distancia = l.freteModo === "distancia";
  buscar("#conteudo").innerHTML = `
  <section class="cartao"><h3>Dados da loja</h3><div class="edit" style="margin-top:12px">
    ${campoTexto("Nome da loja", "loja.nome", l.nome, 'maxlength="60"')}
    ${campoTexto("WhatsApp (55 + DDD + número)", "loja.whatsapp", l.whatsapp, 'inputmode="numeric"')}
    ${campoTexto("Chave Pix", "loja.pix", l.pix)}${campoTexto("Cidade", "loja.cidade", l.cidade)}
    <label class="campo cheio">Endereço da loja (rua, número e bairro)<input data-c="loja.endereco" value="${escapar(l.endereco)}"></label>
    <label class="campo cheio">Aviso no topo do site (deixe vazio para não mostrar)<input data-c="loja.banner" value="${escapar(l.banner)}" maxlength="120"></label></div></section>
  <section class="cartao"><h3>Horário</h3><div class="edit" style="margin-top:12px">
    <label class="campo">Abre<input type="time" data-c="loja.abre" value="${escapar(l.abre)}"></label>
    <label class="campo">Fecha<input type="time" data-c="loja.fecha" value="${escapar(l.fecha)}"></label>
    <label class="campo cheio">Situação<select data-c="loja.situacao">${opcoes([["auto", "Pelo horário"], ["aberto", "Sempre aberto"], ["fechado", "Fechado agora"]], l.situacao)}</select></label></div></section>
  <section class="cartao"><h3>Entrega</h3>
    <label class="campo" style="margin-top:12px">Como cobrar a entrega<select data-c="loja.freteModo" data-recalcular="1">${opcoes([["bairro", "Por bairro (tabela abaixo)"], ["distancia", "Por distância (precisa do mapa em Conexões)"]], l.freteModo)}</select></label>
    ${distancia ? `<div class="edit" style="margin-top:12px">${campoReais("Valor inicial (R$)", "loja.freteInicial", l.freteInicial)}${campoNumero("Km já incluídos no inicial", "loja.freteKmIncluso", l.freteKmIncluso)}
      ${campoReais("Cada km a mais (R$)", "loja.freteKm", l.freteKm)}${campoReais("Mínimo (R$)", "loja.freteMinimo", l.freteMinimo)}${campoNumero("Distância máxima (km)", "loja.freteMax", l.freteMax)}
      <div class="cheio">${simnao("Arredondar os km para cima", "freteArredonda")}${simnao("Se o mapa falhar, usar a tabela de bairros", "freteReserva")}</div>
      <p class="suave cheio" id="exemplo-frete"></p></div>` : ""}
    <h3 style="margin-top:18px">Bairros, setores e loteamentos${distancia ? " (reserva)" : ""}</h3>
    ${dados.bairros.map((b, i) => `<div class="ficha" style="margin-top:10px"><div class="edit" style="grid-template-columns:2fr 1fr auto;align-items:end">
      ${campoTexto("Nome", `bairros.${i}.nome`, b.nome)}${campoReais("Taxa (R$)", `bairros.${i}.taxa`, b.taxa)}
      <button type="button" class="btn mini claro" data-apagar="bairros.${i}" style="color:#B3261E">${ICONE_LIXO}<span></span></button></div></div>`).join("")}
    <button class="btn claro" style="margin-top:12px" data-novo-bairro>+ Novo bairro</button></section>
  <section class="cartao"><h3>Cupons</h3>${dados.cupons.map((c, i) => cartaoCupom(c, i)).join("") || '<p class="suave" style="margin-top:8px">Nenhum cupom criado.</p>'}
    <button class="btn claro" style="margin-top:12px" data-novo-cupom>+ Novo cupom</button></section>
  <section class="cartao"><h3>Privacidade e segurança</h3><div class="edit" style="margin-top:12px">
    ${campoNumero("Dias para guardar o endereço dos pedidos (0 = não guardar)", "loja.diasGuardarEndereco", l.diasGuardarEndereco)}
    ${campoTexto("Chave do Turnstile (opcional)", "loja.turnstileChave", l.turnstileChave)}
    ${campoTexto("Local da loja no mapa (opcional: latitude,longitude)", "loja.lojaLocal", l.lojaLocal)}</div>
    <p class="suave" style="margin-top:8px">Nome e telefone do cliente ficam só no celular dele e na mensagem do WhatsApp.</p></section>
  <section class="cartao"><h3>Trocar a senha</h3><form id="form-trocar" class="form"><label class="campo">Senha atual<input type="password" id="senha-atual" autocomplete="current-password"></label>
    <label class="campo">Senha nova<input type="password" id="senha-nova" autocomplete="new-password"></label><p class="erro cheio" id="erro-troca"></p>
    <button class="btn claro cheio" type="submit">Trocar senha</button></form>
    <button class="btn claro" style="margin-top:12px" id="sair">Sair do painel</button>
    <details style="margin-top:14px"><summary class="link" id="ver-registros">Ver tentativas suspeitas recentes</summary><div id="registros" class="suave"></div></details></section>`;
  const refazer = () => abaLoja();
  ligarCampos(buscar("#conteudo"), refazer);
  const ex = buscar("#exemplo-frete"); if (ex) ex.textContent = `Exemplo: entrega a 3 km custaria ${formatarReais(taxaDistancia(3, l))}.`;
  buscar("[data-novo-bairro]").onclick = () => { dados.bairros.push({ nome: "Novo bairro", taxa: 0 }); marcarAlterado(); abaLoja(); };
  buscar("[data-novo-cupom]").onclick = () => { dados.cupons.push({ codigo: "NOVO" + Math.floor(Math.random() * 90 + 10), desconto: 10, validade: "", ativo: true, restrito: false, minimo: 0, tamanhos: [], bases: [], combos: [], adicionais: [] }); abertos.add(dados.cupons.at(-1).codigo); marcarAlterado(); abaLoja(); };
  buscar("#form-trocar").onsubmit = async (e) => {
    e.preventDefault();
    try { await chamarServidor("senha/trocar", { corpo: { atual: buscar("#senha-atual").value, nova: buscar("#senha-nova").value } }); e.target.reset(); buscar("#erro-troca").textContent = ""; avisar("Senha trocada."); }
    catch (x) { buscar("#erro-troca").textContent = x.message; }
  };
  buscar("#sair").onclick = async () => { try { await chamarServidor("sair", { corpo: {} }); } catch (x) { /* já saiu */ } dados = null; iniciarPainel(); };
  buscar("#ver-registros").onclick = async () => {
    try { const r = (await chamarServidor("registros")).registros; buscar("#registros").innerHTML = r.length ? r.map((x) => `<p>${escapar(dataCurta(x.hora))} · ${escapar(x.tipo)} · ${escapar(x.ip)} ${escapar(x.detalhe || "")}</p>`).join("") : "<p>Nada suspeito até agora.</p>"; }
    catch (x) { avisar(x.message); }
  };
}
function cartaoCupom(c, i) {
  const k = `cupons.${i}`, lista = (campo, itens) => `<div class="cheio"><b>${campo[1]}</b><div class="chips" style="margin-top:6px">${itens.map(([id, nome]) => `<label><input type="checkbox" data-lista="${k}.${campo[0]}" data-valor="${escapar(id)}" ${c[campo[0]].includes(id) ? "checked" : ""}>${escapar(nome)}</label>`).join("") || '<span class="suave">Nada para escolher.</span>'}</div></div>`;
  return `<div class="ficha"><details class="cartao" data-id="${escapar(c.codigo)}" ${abertos.has(c.codigo) ? "open" : ""}>
    <summary><span>${escapar(c.codigo)}</span><span class="suave" style="margin-left:auto">${c.desconto}%${c.ativo ? "" : " · desligado"}</span></summary>
    <div class="edit">${campoTexto("Código (sem espaço)", k + ".codigo", c.codigo, 'maxlength="20"')}${campoNumero("Desconto (%)", k + ".desconto", c.desconto)}
    <label class="campo">Vale até<input type="date" data-c="${k}.validade" value="${escapar(c.validade)}"></label>${campoReais("Pedido mínimo (R$)", k + ".minimo", c.minimo)}
    <label class="check"><input type="checkbox" data-c="${k}.ativo" data-t="bool" ${c.ativo ? "checked" : ""}>Cupom ligado</label>
    <label class="check cheio"><input type="checkbox" data-c="${k}.restrito" data-t="bool" ${c.restrito ? "checked" : ""}>Vale só para o que eu marcar abaixo</label>
    ${lista(["tamanhos", "Tamanhos"], dados.tamanhos.map((t) => [t.id, t.nome]))}${lista(["bases", "Bases"], dados.produtos.filter((p) => p.cat === "base").map((p) => [p.id, p.nome]))}
    ${lista(["combos", "Combos"], dados.combos.map((x) => [x.id, x.nome]))}${lista(["adicionais", "Adicionais"], dados.produtos.filter((p) => p.cat !== "base").map((p) => [p.id, p.nome]))}</div></details>${botaoLixo(k, c.codigo)}</div>`;
}
