/* Aba Produtos: tamanhos, bases, adicionais, combos e promoções. Cada item tem uma lixeira. */
const SUBABAS = [["tamanhos", "Tamanhos"], ["bases", "Bases"], ["adicionais", "Adicionais"], ["combos", "Combos"], ["promocoes", "Promoções"]];
const GRUPOS_BASE = [["acai", "Açaí"], ["sorvete", "Sorvetes"], ["outro", "Outras bases"]];
const GRUPOS_ADICIONAL = [["fruta", "Frutas"], ["complemento", "Complementos"], ["calda", "Caldas"], ["extra", "Extras pagos"]];

// ---- ligação entre os campos da tela e os dados em memória ----
function acharCaminho(caminho) {
  const partes = caminho.split("."), ultimo = partes.pop();
  let alvo = dados; partes.forEach((p) => { alvo = alvo[p]; });
  return [alvo, ultimo];
}
function ligarCampos(raiz, aoMudarEstrutura) {
  buscarTodos("[data-c]", raiz).forEach((el) => {
    el.oninput = el.onchange = () => {
      const [alvo, chave] = acharCaminho(el.dataset.c), t = el.dataset.t || "texto";
      alvo[chave] = t === "reais" ? paraCentavos(el.value) : t === "inteiro" ? Math.max(0, Math.round(Number(el.value) || 0)) : t === "numero" ? Number(String(el.value).replace(",", ".")) || 0
        : t === "bool" ? el.checked : t === "simnao" ? (el.checked ? "sim" : "nao") : el.value;
      marcarAlterado();
      if (el.dataset.nome) { const r = buscar("#" + el.dataset.nome); if (r) r.textContent = el.value || "(sem nome)"; }
      if (el.dataset.recalcular && aoMudarEstrutura) aoMudarEstrutura();
    };
  });
  buscarTodos("[data-lista]", raiz).forEach((el) => {
    el.onchange = () => {
      const [alvo, chave] = acharCaminho(el.dataset.lista), lista = new Set(alvo[chave]);
      el.checked ? lista.add(el.dataset.valor) : lista.delete(el.dataset.valor); alvo[chave] = [...lista]; marcarAlterado();
    };
  });
  buscarTodos("details[data-id]", raiz).forEach((d) => { d.ontoggle = () => { d.open ? abertos.add(d.dataset.id) : abertos.delete(d.dataset.id); }; });
  buscarTodos("[data-apagar]", raiz).forEach((b) => b.onclick = () => {
    if (!b.classList.contains("armado")) { b.classList.add("armado"); b.lastChild.textContent = "Apagar?"; setTimeout(() => { b.classList.remove("armado"); b.lastChild.textContent = ""; }, 3000); return; }
    const [alvo, indice] = acharCaminho(b.dataset.apagar); alvo.splice(Number(indice), 1);
    removerReferencias(b.dataset.id); marcarAlterado(); aoMudarEstrutura();
  });
  buscarTodos("[data-foto-arquivo]", raiz).forEach((el) => el.onchange = async () => {
    const arquivo = el.files[0]; if (!arquivo) return;
    try { avisar("Enviando a foto..."); const url = await enviarFoto(arquivo); const [alvo] = acharCaminho(el.dataset.fotoArquivo + ".foto"); alvo.foto = url; marcarAlterado(); aoMudarEstrutura(); avisar("Foto pronta. Lembre de salvar."); }
    catch (x) { avisar(x.message); }
  });
  buscarTodos("[data-tirar-foto]", raiz).forEach((b) => b.onclick = () => { const [alvo] = acharCaminho(b.dataset.tirarFoto + ".foto"); alvo.foto = ""; marcarAlterado(); aoMudarEstrutura(); });
}
// Quando um produto/tamanho/combo é apagado, tira ele dos combos e cupons (o servidor também confere).
function removerReferencias(id) {
  if (!id) return;
  dados.combos.forEach((c) => { c.itens = c.itens.filter((x) => x !== id); });
  dados.cupons.forEach((c) => ["tamanhos", "bases", "combos", "adicionais"].forEach((k) => { c[k] = c[k].filter((x) => x !== id); }));
  dados.combos = dados.combos.filter((c) => c.tam !== id && c.base !== id);
}
// Corta a foto em quadrado de 320 px e manda como JPEG.
async function enviarFoto(arquivo) {
  const imagem = await createImageBitmap(arquivo), lado = Math.min(imagem.width, imagem.height), tela = document.createElement("canvas");
  tela.width = tela.height = 320;
  tela.getContext("2d").drawImage(imagem, (imagem.width - lado) / 2, (imagem.height - lado) / 2, lado, lado, 0, 0, 320, 320);
  const blob = await new Promise((ok) => tela.toBlob(ok, "image/jpeg", 0.82));
  return (await chamarServidor("foto", { corpo: blob })).url;
}
function novoCodigo(prefixo, lista) {
  let id; do { id = prefixo + Math.random().toString(36).slice(2, 7); } while (lista.some((x) => x.id === id));
  return id;
}
const botaoLixo = (caminho, id) => `<button type="button" class="lixo" data-apagar="${caminho}" data-id="${escapar(id)}" aria-label="Apagar">${ICONE_LIXO}<span></span></button>`;
const campoTexto = (rotulo, caminho, valor, extra = "") => `<label class="campo">${rotulo}<input data-c="${caminho}" value="${escapar(valor)}" ${extra}></label>`;
const campoReais = (rotulo, caminho, centavos) => `<label class="campo">${rotulo}<input data-c="${caminho}" data-t="reais" inputmode="decimal" value="${emReais(centavos)}"></label>`;
const campoNumero = (rotulo, caminho, valor) => `<label class="campo">${rotulo}<input data-c="${caminho}" data-t="inteiro" inputmode="numeric" value="${valor}"></label>`;
const opcoes = (lista, atual) => lista.map(([v, r]) => `<option value="${escapar(v)}" ${v === atual ? "selected" : ""}>${escapar(r)}</option>`).join("");
const nomeLitros = (ml) => ml >= 1000 ? `${String(ml / 1000).replace(".", ",")} L` : `${ml} ml`;

function fotoDoProduto(p, caminho) {
  return `<div class="cheio ctrl">${p.foto ? `<img class="foto" src="${escapar(p.foto)}" alt="" width="64" height="64" style="width:64px;height:64px;object-fit:cover">` : '<span class="suave">Sem foto: o site usa o desenho.</span>'}
    <label class="btn mini claro">${p.foto ? "Trocar foto" : "Enviar foto"}<input type="file" accept="image/*" data-foto-arquivo="${caminho}" class="sr"></label>
    ${p.foto ? `<button type="button" class="btn mini claro" data-tirar-foto="${caminho}">Tirar foto</button>` : ""}</div>`;
}
const ICONE_CAMERA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
const miniaturaFoto = (item) => `<span class="foto">${item.foto ? `<img src="${escapar(item.foto)}" alt="">` : ICONE_CAMERA}</span>`;
const botaoFotoRapida = (item, caminho) => `<label class="foto-rapida">${item.foto ? "Trocar foto" : "+ Foto"}<input type="file" accept="image/*" data-foto-arquivo="${caminho}" class="sr"></label>`;
function cartaoProduto(p, i, extra) {
  const caminho = `produtos.${i}`;
  return `<div class="ficha"><details class="cartao" data-id="${escapar(p.id)}" ${abertos.has(p.id) ? "open" : ""}>
    <summary>${miniaturaFoto(p)}<span id=""n-${escapar(p.id)}">${escapar(p.nome || "(sem nome)")}</span><span class="preco" style="margin-left:auto">${formatarReais(p.preco)}</span></summary>
    <div class="edit">${campoTexto("Nome", caminho + ".nome", p.nome, `data-nome="n-${escapar(p.id)}" maxlength="60"`)}${campoReais("Preço (R$)", caminho + ".preco", p.preco)}
    <label class="campo cheio">Descrição<input data-c="${caminho}.desc" value="${escapar(p.desc)}" maxlength="120"></label>${extra}
    <label class="check"><input type="checkbox" data-c="${caminho}.ativo" data-t="bool" ${p.ativo ? "checked" : ""}>Aparece no site</label>
    <label class="check"><input type="checkbox" data-c="${caminho}.esgotado" data-t="bool" ${p.esgotado ? "checked" : ""}>Acabou hoje</label>
    <label class="campo">Cor<input type="color" data-c="${caminho}.cor" value="${escapar(p.cor || "#7B2D8E")}"></label>
    ${fotoDoProduto(p, caminho)}</div></details>
    ${botaoFotoRapida(p, caminho)}${botaoLixo(caminho, p.id)}</div>`;
}

function subTamanhos() {
  return dados.tamanhos.map((t, i) => { const c = `tamanhos.${i}`;
    return `<div class="ficha"><details class="cartao" data-id="${escapar(t.id)}" ${abertos.has(t.id) ? "open" : ""}>
    <summary>${miniaturaFoto(t)}<span id="n-${escapar(t.id)}">${escapar(t.nome)}</span><span class="suave" style="margin-left:auto">${nomeLitros(t.ml)} · ${formatarReais(t.preco)}</span></summary>
    <div class="edit">${campoTexto("Nome", c + ".nome", t.nome, `data-nome="n-${escapar(t.id)}"`)}${campoReais("Preço (R$)", c + ".preco", t.preco)}
    ${campoNumero("Tamanho em ml (1000 ml = 1 litro)", c + ".ml", t.ml)}${campoTexto("Descrição", c + ".desc", t.desc)}
    ${campoNumero("Frutas grátis", c + ".fruta", t.fruta)}${campoNumero("Complementos grátis", c + ".complemento", t.complemento)}${campoNumero("Caldas grátis", c + ".calda", t.calda)}
    ${fotoDoProduto(t, c)}</div></details>${botaoFotoRapida(t, c)}${botaoLixo(c, t.id)}</div>`; }).join("")
    + '<button class="btn claro" data-novo="tamanho">+ Novo tamanho</button>';
}
function subLista(grupos, campo, titulo) {
  return grupos.map(([valor, rotulo]) => {
    const itens = dados.produtos.map((p, i) => [p, i]).filter(([p]) => campo === "tipo" ? (p.cat === "base" && (p.tipo || "outro") === valor) : p.cat === valor);
    return `<h3 style="margin-top:20px">${rotulo}</h3>${itens.map(([p, i]) => cartaoProduto(p, i, campo === "tipo"
      ? `<label class="campo">Grupo<select data-c="produtos.${i}.tipo" data-recalcular="1">${opcoes(GRUPOS_BASE, p.tipo || "outro")}</select></label>`
      : `<label class="campo">Grupo<select data-c="produtos.${i}.cat" data-recalcular="1">${opcoes(GRUPOS_ADICIONAL, p.cat)}</select></label>`)).join("")
      || '<p class="suave" style="margin-top:8px">Nada aqui ainda.</p>'}<button class="btn claro" style="margin-top:12px" data-novo="${campo}:${valor}">+ Novo em ${rotulo.toLowerCase()}</button>`;
  }).join("");
}
function subCombos() {
  const bases = dados.produtos.filter((p) => p.cat === "base"), extras = dados.produtos.filter((p) => p.cat !== "base");
  return dados.combos.map((c, i) => { const k = `combos.${i}`;
    return `<div class="ficha"><details class="cartao" data-id="${escapar(c.id)}" ${abertos.has(c.id) ? "open" : ""}>
    <summary>${miniaturaFoto(c)}<span id="n-${escapar(c.id)}">${escapar(c.nome)}</span><span class="preco" style="margin-left:auto">${formatarReais(c.preco)}</span></summary>
    <div class="edit">${campoTexto("Nome", k + ".nome", c.nome, `data-nome="n-${escapar(c.id)}"`)}${campoReais("Preço (R$)", k + ".preco", c.preco)}
    <label class="campo cheio">Descrição<input data-c="${k}.desc" value="${escapar(c.desc)}"></label>
    <label class="campo">Tamanho<select data-c="${k}.tam">${opcoes(dados.tamanhos.map((t) => [t.id, t.nome]), c.tam)}</select></label>
    <label class="campo">Base<select data-c="${k}.base">${opcoes(bases.map((b) => [b.id, b.nome]), c.base)}</select></label>
    <div class="cheio"><b>O que vai no combo</b><div class="chips" style="margin-top:8px">${extras.map((p) => `<label><input type="checkbox" data-lista="${k}.itens" data-valor="${escapar(p.id)}" ${c.itens.includes(p.id) ? "checked" : ""}>${escapar(p.nome)}</label>`).join("")}</div></div>
    ${fotoDoProduto(c, k)}</div></details>${botaoFotoRapida(c, k)}${botaoLixo(k, c.id)}</div>`; }).join("") + '<button class="btn claro" data-novo="combo">+ Novo combo</button>';
}
function subPromocoes() {
  if (!dados.combos.length) return '<p class="cartao suave">Crie um combo primeiro, depois volte aqui para colocá-lo em promoção.</p>';
  return '<p class="suave">Marque os combos que estão em promoção e escreva o preço de antes e o preço de agora.</p>' + dados.combos.map((c, i) => { const k = `combos.${i}`;
    return `<div class="cartao"><label class="check"><input type="checkbox" data-c="${k}.promo" data-t="bool" ${c.promo ? "checked" : ""}><b>${escapar(c.nome)}</b></label>
    <div class="edit" style="margin-top:10px">${campoReais("Preço de antes (R$)", k + ".precoDe", c.precoDe)}${campoReais("Preço de agora (R$)", k + ".precoPromo", c.precoPromo)}</div></div>`; }).join("");
}

function abaProdutos() {
  const corpo = { tamanhos: subTamanhos, bases: () => subLista(GRUPOS_BASE, "tipo"), adicionais: () => subLista(GRUPOS_ADICIONAL, "cat"), combos: subCombos, promocoes: subPromocoes }[subaba]();
  buscar("#conteudo").innerHTML = `<div class="subabas">${SUBABAS.map(([id, nome]) => `<button type="button" data-sub="${id}" class="${id === subaba ? "on" : ""}">${nome}</button>`).join("")}</div>${corpo}`;
  const refazer = () => abaProdutos();
  buscarTodos("[data-sub]").forEach((b) => b.onclick = () => { subaba = b.dataset.sub; abaProdutos(); });
  ligarCampos(buscar("#conteudo"), refazer);
  buscarTodos("[data-novo]").forEach((b) => b.onclick = () => {
    const [tipo, grupo] = b.dataset.novo.split(":");
    if (tipo === "tamanho") dados.tamanhos.push({ id: novoCodigo("t", dados.tamanhos), nome: "Novo tamanho", ml: 300, preco: 0, fruta: 1, complemento: 1, calda: 1, desc: "", foto: "" });
    else if (tipo === "combo") dados.combos.push({ id: novoCodigo("c", dados.combos), nome: "Novo combo", desc: "", tam: dados.tamanhos[0].id, base: dados.produtos.find((p) => p.cat === "base").id, preco: 0, promo: false, precoDe: 0, precoPromo: 0, foto: "", itens: [] });
    else dados.produtos.push({ id: novoCodigo("p", dados.produtos), cat: tipo === "tipo" ? "base" : grupo, nome: "Novo item", desc: "", preco: 0, arte: "", cor: "#7B2D8E", foto: "", ativo: true, esgotado: false, tipo: tipo === "tipo" ? grupo : "" });
    const novo = (tipo === "tamanho" ? dados.tamanhos : tipo === "combo" ? dados.combos : dados.produtos).at(-1); abertos.add(novo.id);
    marcarAlterado(); abaProdutos();
  });
}
