/* Sacola: copos, entrega, pagamento, cupom e contas. */
function telaCarrinho(){
  if(!sacola.length){areaPrincipal.innerHTML=`<div class="wrap estreito vazio"><h2>Sua sacola está vazia</h2><p style="margin:10px 0 20px">Escolha um recipiente ou um combo no cardápio.</p><button class="btn manga" data-ir="inicio">Voltar ao cardápio</button></div>`;return}
  areaPrincipal.innerHTML=`<div class="wrap estreito"><button class="voltar" data-ir="inicio">← Voltar ao cardápio</button><h2>Sua sacola</h2>
   ${sacola.map((c,i)=>`<article class="cartao copo-linha">${miniaturaCopo({foto:(c.combo&&(acharId(BD.combos,c.combo)||{}).foto)||tam(c.tam).foto,nome:tam(c.tam).nome,base:c.base,itens:c.itens,ml:tam(c.tam).ml})}<div class="info">
     <b>${c.apelido?escapar(c.apelido)+": ":""}Açaí ${tam(c.tam).ml} ml</b> <span class="preco">${formatarReais(detalhar(c).total*c.qtd)}</span>
     <p class="suave">${escapar([prod(c.base)?.nome,...nomes(c)].filter(Boolean).join(", "))}${c.semPo?". Sem leite em pó":""}${c.colher?"":". Sem colher"}${c.obs?". "+escapar(c.obs):""}</p>
     <div class="ctrl"><span class="qtd"><button data-q="${i}:-1" aria-label="Menos um">−</button><b>${c.qtd}</b><button data-q="${i}:1" aria-label="Mais um">+</button></span><button class="link" data-editar="${i}">Editar</button><button class="link" data-dup="${i}">Duplicar</button><button class="link" data-del="${i}">Remover</button></div></div></article>`).join("")}
   <p style="margin-top:14px"><button class="btn claro" data-ir="montar">Montar outro copo</button></p>
   <div class="cartao"><h3>Entrega</h3>${formDados()}<div id="frete"></div></div>
   <div class="cartao"><h3>Pagamento</h3><div class="chips" style="margin-top:10px">${[["pix","Pix"],["cartao","Cartão na entrega"],["dinheiro","Dinheiro"]].map(([v,n])=>`<label><input type="radio" name="pg" value="${v}" ${pagamento===v?"checked":""}>${n}</label>`).join("")}</div>
     <div id="pg-extra" style="margin-top:12px"></div>
     <h3 style="margin-top:16px">Cupons</h3><div id="cupons" class="chips" style="margin-top:8px"></div>
     <label class="campo" style="margin-top:12px">Tem um código?<input id="cupom" autocapitalize="characters" placeholder="" value="${escapar(cupom)}"></label><p id="cupom-msg" class="suave"></p></div>
   <div class="cartao"><div class="contas" id="contas"></div></div>
   ${aberto()?"":`<p class="aviso" style="margin-top:14px">A loja está fechada agora. Você pode enviar, e a resposta chega quando abrirmos.</p>`}
   <p class="erro" id="falta" role="alert" style="margin-top:10px"></p>
   <div id="turnstile" style="margin-top:12px"></div><button class="btn verde" id="finalizar" type="button" style="width:100%;margin-top:8px">${textoFinalizar()}</button></div>`;
  const cupons=()=>{const l=cuponsDaSacola(), el=buscar("#cupons");
    el.innerHTML=l.length?[{codigo:"",nome:"Sem cupom"},...l].map(c=>`<label><input type="radio" name="cup" value="${escapar(c.codigo)}" ${c.codigo.toUpperCase()===cupom.toUpperCase()?"checked":""}>${c.codigo?escapar(c.codigo)+" ("+c.desconto+"%)":c.nome}</label>`).join(""):'<p class="suave">Nenhum cupom para estes produtos agora.</p>';
    buscarTodos("input",el).forEach(r=>r.onchange=()=>{cupom=r.value;buscar("#cupom").value=cupom;atual()})};
  const atual=()=>{const k=contas();
    buscar("#contas").innerHTML=`<div><span>Subtotal</span><span>${formatarReais(k.sub)}</span></div>${k.desc?`<div class="ok"><span>Cupom ${escapar(k.cp.codigo)}</span><span>− ${formatarReais(k.desc)}</span></div>`:""}<div><span>Entrega${frete&&porDistancia()&&cliente.modo!=="retirada"?" ("+String(frete.km).replace(".",",")+" km)":""}</span><span>${cliente.modo==="retirada"?"Retirada na loja":k.entregaOk?formatarReais(k.taxa):porDistancia()?"Informe o endereço":"Escolha o bairro"}</span></div><div class="total"><span>Total</span><span>${formatarReais(k.total)}</span></div>`;
    buscar("#cupom-msg").textContent=!cupom?"":k.cp?`Desconto de ${k.cp.desconto}% aplicado`:"Esse cupom não vale para este pedido";
    buscar("#falta").textContent=""};
  const extra=()=>{const e=buscar("#pg-extra");
    e.innerHTML=pagamento==="pix"?`<p>Chave Pix: <b style="user-select:all">${escapar(BD.loja.pix)}</b> <button class="btn mini claro" id="copia-pix">Copiar</button></p>`:pagamento==="dinheiro"?`<label class="campo">Troco para quanto? (deixe vazio se não precisar)<input id="troco" inputmode="decimal" value="${escapar(troco)}"></label>`:"";
    if(buscar("#copia-pix"))buscar("#copia-pix").onclick=()=>copiar(BD.loja.pix,"Chave Pix copiada");
    if(buscar("#troco"))buscar("#troco").oninput=ev=>troco=ev.target.value};
  buscarTodos("[name=pg]").forEach(r=>r.onchange=()=>{pagamento=r.value;extra();buscar("#finalizar").textContent=textoFinalizar()});
  buscar("#cupom").oninput=e=>{cupom=e.target.value.trim();cupons();atual()};
  let espera, endereco=chaveEndereco(), modoAtual=cliente.modo;
  ligarDados(()=>{const novo=chaveEndereco();
    if(novo!==endereco){endereco=novo;frete=null;freteErro="";gps=null;freteVez++;freteBuscando=false;clearTimeout(espera);
      if(porDistancia()&&enderecoCompleto())espera=setTimeout(calcularEntrega,1500);
      mostrarFrete()}
    else if(cliente.modo!==modoAtual)mostrarFrete();
    modoAtual=cliente.modo;atual()});
  atualSacola=()=>{mostrarFrete();atual()};
  extra(); cupons(); mostrarFrete(); atual(); atualizarTopo();
  buscarTodos("[data-q]").forEach(b=>b.onclick=()=>{const [i,n]=b.dataset.q.split(":").map(Number);sacola[i].qtd=Math.min(20,Math.max(1,sacola[i].qtd+n));redesenharSacola()});
  buscarTodos("[data-editar]").forEach(b=>b.onclick=()=>{const i=+b.dataset.editar;novoCopo(sacola[i]);editando=i;passo=0;ir("montar")});
  buscarTodos("[data-dup]").forEach(b=>b.onclick=()=>{sacola.push(copiarProfundo(sacola[+b.dataset.dup]));redesenharSacola();avisar("Copo duplicado")});
  buscarTodos("[data-del]").forEach(b=>b.onclick=()=>{sacola.splice(+b.dataset.del,1);redesenharSacola();avisar("Copo removido")});
  buscar("#finalizar").onclick=finalizar;
  prepararTurnstile();
}
function redesenharSacola(){const y=scrollY;atualizarTopo();telaCarrinho();scrollTo({top:y,behavior:"instant"})}
