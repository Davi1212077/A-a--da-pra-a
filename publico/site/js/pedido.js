/* Fechar o pedido: confere os campos, registra no servidor e monta a mensagem do WhatsApp. */
let fichaTurnstile = "";

// Se a loja ligou o Turnstile (verificação anti-robô), mostra o quadradinho na sacola.
function prepararTurnstile() {
  const chave = BD.loja.turnstileChave, alvo = buscar("#turnstile");
  fichaTurnstile = "";
  if (!chave || !alvo) return;
  const desenhar = () => window.turnstile && window.turnstile.render(alvo, { sitekey: chave, callback: (f) => { fichaTurnstile = f; }, "expired-callback": () => { fichaTurnstile = ""; } });
  if (window.turnstile) return desenhar();
  const s = document.createElement("script");
  s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true; s.onload = desenhar;
  document.head.append(s);
}

function mensagem(p) {
  const c = p.cliente, retirada = c.modo === "retirada";
  const onde = textoEndereco(c);
  const l = [`*NOVO PEDIDO #${p.codigo}*`, `Cliente: ${c.nome}`, `Telefone: ${c.fone}`,
    retirada ? "Retirada na loja" : `Entrega: ${onde}${c.ref ? " (" + c.ref + ")" : ""}`, ""];
  p.linhas.forEach((x) => l.push(x));
  l.push("", `Subtotal: ${formatarReais(p.sub)}${p.desc ? ` | Cupom ${p.cupom}: -${formatarReais(p.desc)}` : ""} | Entrega: ${formatarReais(p.taxa)}${p.km ? ` (${String(p.km).replace(".", ",")} km)` : ""}`,
    `*Total: ${formatarReais(p.total)}* | ${p.pagamento}`);
  if (!retirada) {
    const ponto = p.lat != null && p.lng != null ? `${Number(p.lat).toFixed(6)},${Number(p.lng).toFixed(6)}` : encodeURIComponent(onde);
    l.push("", `Localização para entrega: https://www.google.com/maps/search/?api=1&query=${ponto}`);
  }
  return l.join("\n");
}

const usaPix = () => pagamento === "pix" && !!(BD.loja.pix || "").trim();
function textoFinalizar() { return usaPix() ? "Finalizar e pagar com Pix" : "Finalizar pedido no WhatsApp"; }

function descreverPagamento(total) {
  const troco_ = paraCentavos(troco);
  return pagamento === "pix" ? (usaPix() ? "Pix (aguardando confirmação do pagamento)" : "Pix") : pagamento === "cartao" ? "Cartão na entrega" : "Dinheiro" + (troco_ > total ? `, troco para ${formatarReais(troco_)}` : ", sem troco");
}

function finalizar(e) {
  salvarCliente();
  const botao = e.currentTarget;
  if (botao.dataset.enviando) return;
  const k = contas(), falta = [];
  if (!cliente.nome) falta.push("nome");
  if (cliente.fone.replace(/\D/g, "").length < 8) falta.push("telefone");
  if (cliente.modo !== "retirada") {
    if (!cepValido(cliente.cep)) falta.push("CEP");
    if (!cliente.bairro) falta.push("bairro, setor ou loteamento");
    else if (!k.entregaOk) falta.push(porDistancia() ? "calcular a entrega" : "bairro da lista");
    if (cliente.rua.length < 3) falta.push("rua");
    if (!cliente.semNumero && !cliente.numero) falta.push("número (ou marque sem número)");
  }
  if (BD.loja.turnstileChave && !fichaTurnstile) falta.push("confirmar que você é uma pessoa");
  const esgotado = sacola.flatMap((c) => [c.base, ...c.itens]).find((id) => !disponivel(prod(id)));
  if (falta.length || esgotado) {
    buscar("#falta").textContent = esgotado ? `${prod(esgotado)?.nome || "Um item"} acabou. Edite o copo para continuar.` : "Falta preencher: " + falta.join(", ") + ".";
    if (anima) animacao.fromTo("#falta", { x: -10 }, { x: 0, duration: .5, ease: "elastic.out(1,.2)" });
    return;
  }
  botao.dataset.enviando = "1"; botao.textContent = "Registrando seu pedido...";
  const cli = copiarProfundo(cliente), antes = k.total, copos = copiarProfundo(sacola);
  chamarServidor("/api/pedido", { copos, modo: cli.modo, cupom, pagamento: usaPix() ? "pix" : pagamento, usarBairro, turnstile: fichaTurnstile,
    endereco: { cep: cli.cep, bairro: cli.bairro, rua: cli.rua, numero: cli.numero, semNumero: cli.semNumero, cidade: cli.cidade, referencia: cli.ref },
    local: { lat: gps ? gps.lat : null, lng: gps ? gps.lng : null } }).then((r) => {
    const pixAtivo = usaPix(), p = { lat: gps?.lat, lng: gps?.lng, ...r, cliente: cli, pagamento: descreverPagamento(r.total) }, texto = mensagem(p);
    pedidos.push({ codigo: r.codigo, hora: new Date().toISOString(), copos }); pedidos = pedidos.slice(-30); gravar("pedidos", pedidos);
    sacola = []; cupom = ""; troco = ""; atualizarTopo();
    if (pixAtivo && r.pix) telaPix(p, texto); else telaEnviado(p, texto, linkZap(texto));
    if (r.total !== antes) avisar("O preço foi atualizado. Confira o total na mensagem");
  }).catch((x) => {
    delete botao.dataset.enviando; botao.textContent = textoFinalizar();
    buscar("#falta").textContent = x.message; fichaTurnstile = ""; if (window.turnstile) window.turnstile.reset();
    carregarCardapio();
  });
}
