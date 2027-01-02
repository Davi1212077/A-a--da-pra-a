const ICONE_ZAP='<svg class="icone-btn" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.600 15.100L2 22l5-1.300A10 10 0 1 0 12 2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8.500 7.500c-.5 1-.4 2.400.8 4.100s2.800 2.700 4.200 2.900c.8.100 1.600-.5 1.800-1.200l-1.900-1-.9.900c-1-.4-2-1.300-2.500-2.300l.8-.9-.9-2.100z" fill="currentColor"/></svg>';
const ICONE_COPO='<img class="icone" src="img/ico-copo.webp" alt="" width="44" height="44">', ICONE_SACOLA='<img class="icone" src="img/ico-sacola.webp" alt="" width="44" height="44">';
const ICONE_CARRINHO='<svg class="icone-btn" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 10.5a2 2 0 0 0 2 1.5h7.6a2 2 0 0 0 2-1.5L21 8H6.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="20" r="1.5" fill="currentColor"/><circle cx="17" cy="20" r="1.5" fill="currentColor"/></svg>';
/* Tela inicial: recipientes, combos em promoção, combos, categorias e mais pedidos. */
function novoCopo(modelo){
  editando=-1;
  copo={tam:"m",base:"",itens:[],semPo:false,colher:true,obs:"",apelido:"",qtd:1,...copiarProfundo(modelo||{})};
  copo.itens=copo.itens.filter(id=>disponivel(prod(id)));
  if(copo.base&&!disponivel(prod(copo.base)))copo.base="";
  passo=modelo?3:0;
}
const comboOk=c=>acharId(BD.tamanhos,c.tam)&&disponivel(prod(c.base))&&c.itens.every(i=>disponivel(prod(i)));
const copoDoCombo=c=>({tam:c.tam,base:c.base,itens:[...c.itens],combo:c.id});
function cartaoCombo(c){
  const agora=detalhar(copoDoCombo(c)).total, de=c.precoDe||detalhar({...copoDoCombo(c),combo:""}).total;
  return `<article class="combo ${c.promo?"promo":""}"><div class="mini-copo">${!c.foto&&/^c[1-4]$/.test(c.id)?`<img class="copo-padrao" src="img/combo-${c.id}.webp" alt="" loading="lazy">`:miniaturaCopo({foto:c.foto,nome:c.nome,base:c.base,itens:c.itens,ml:tam(c.tam).ml})}</div><div class="corpo-cartao">${c.promo?'<span class="selo">Promoção</span>':""}<h3>${escapar(c.nome)}</h3><p class="suave">${escapar(c.desc||nomes(c).join(", "))}</p>
  ${c.promo&&de>agora?`<p><span class="de">De ${formatarReais(de)}</span><br><span class="economia">Você economiza ${formatarReais(de-agora)}</span></p>`:""}
  <div class="pe"><span class="preco">${formatarReais(agora)}</span><button class="btn mini ${c.promo?"manga":""}" data-combo="${escapar(c.id)}">Quero este</button></div></div></article>`;
}
function telaInicio(){
  let destaques=["morango","pacoca","leitepo","avela","granola","banana"].map(prod).filter(p=>p&&p.ativo);
  if(!destaques.length)destaques=BD.produtos.filter(p=>p.cat!=="base"&&p.ativo).slice(0,6);
  const validos=BD.combos.filter(comboOk), promos=validos.filter(c=>c.promo), comuns=validos.filter(c=>!c.promo);
  const favs=favoritos.map(prod).filter(disponivel);
  const grupos=[...Object.entries(TIPOS_BASE).map(([k,n])=>[n,BD.produtos.filter(p=>p.cat==="base"&&p.ativo&&tipoBase(p)===k)]),
    ...["fruta","complemento","calda","extra"].map(k=>[CATS[k],BD.produtos.filter(p=>p.cat===k&&p.ativo)])].filter(g=>g[1].length);
  areaPrincipal.innerHTML=`
  ${BD.loja.banner?`<p class="banner">${escapar(BD.loja.banner)}</p>`:""}
  ${ler("pixpendente",null)?`<p class="banner pendente">Você tem um pagamento Pix em andamento. <a href="#pix">Continuar</a></p>`:""}
  <div class="abertura"><img class="heroi" src="img/heroi.webp" alt="Copo de açaí com banana e morango" width="574" height="552">
    <div class="wrap topo"><div class="texto-abertura"><h1><span class="nome1">${escapar(BD.loja.nome.split(" ")[0])}</span><span class="nome2">${escapar(BD.loja.nome.split(" ").slice(1).join(" "))}</span></h1></div></div>
    <div class="wrap resto"><div class="texto-abertura">
      <p>Escolha o recipiente, monte o açaí do seu jeito e envie o pedido pelo WhatsApp. Aberto todos os dias, das ${escapar(BD.loja.abre)} às ${escapar(BD.loja.fecha)}.</p>
      <div class="acoes"><a class="btn" href="#recipientes" data-rolar="recipientes">${ICONE_ZAP}Montar meu açaí</a>${validos.length?'<a class="btn claro" href="#combos" data-rolar="combos">Ver combos prontos</a>':""}</div>
    </div></div>
  </div>
  <div class="wrap">
    <section class="bloco" id="recipientes"><div class="titulo-sec">${ICONE_COPO}<div><h2>Recipientes</h2><p class="suave">Escolha o tamanho para começar a montar.</p></div></div>
      <div class="grade">${BD.tamanhos.map(t=>`<article class="combo recip"><span class="ml">${t.ml}<small>ml</small></span><div class="mini-copo">${t.foto?miniaturaCopo({foto:t.foto,nome:t.nome,ml:t.ml}):`<img class="copo-padrao" src="img/copo-${t.ml<=400?"p":t.ml<=600?"m":"g"}.webp" alt="" loading="lazy">`}</div><div class="corpo-cartao"><h3>${escapar(t.nome)}</h3><p class="suave">${t.ml} ml (${String(t.ml/1000).replace(".",",")} L)${t.desc?". "+escapar(t.desc):""}</p><span class="preco">${formatarReais(t.preco)}</span><button class="btn" data-recipiente="${escapar(t.id)}">${ICONE_CARRINHO}Escolher</button></div></article>`).join("")}</div></section>
    ${promos.length?`<section class="bloco" id="promocoes"><div class="titulo-sec">${ICONE_COPO}<h2>Combos em promoção</h2></div><div class="grade">${promos.map(cartaoCombo).join("")}</div></section>`:""}
    ${comuns.length?`<section class="bloco" id="combos"><div class="titulo-sec">${ICONE_COPO}<div><h2>Combos prontos</h2><p class="suave">Toque em um para ver o copo. Dá para mudar tudo.</p></div></div><div class="grade">${comuns.map(cartaoCombo).join("")}</div></section>`:""}
    <section class="bloco"><div class="titulo-sec">${ICONE_COPO}<h2>O que vai no recipiente</h2></div><div class="cardapio-completo">${grupos.map(([n,l])=>`<h3>${n}</h3><div class="lista">${l.map(p=>`<div class="linha-item">${figura(p)}<div><b>${escapar(p.nome)}</b>${p.esgotado?'<br><span class="suave">Esgotado hoje</span>':""}</div></div>`).join("")}</div>`).join("")}</div></section>
    <section class="bloco"><div class="titulo-sec">${ICONE_SACOLA}<h2>Os mais pedidos</h2></div>
      <div class="lista">${destaques.map(p=>`<div class="linha-item">${figura(p)}<div><b>${escapar(p.nome)}</b><br><span class="suave">${p.esgotado?"Esgotado hoje":escapar(p.desc||CATS[p.cat])}</span></div><span class="preco">${formatarReais(p.preco)}</span></div>`).join("")}</div>
    </section>
    ${favs.length?`<section class="bloco"><h2>Seus favoritos</h2><p>${favs.map(p=>escapar(p.nome)).join(", ")}</p></section>`:""}
  </div>
  <footer><div class="wrap"><b>${escapar(BD.loja.nome)}</b><span class="suave">${escapar(BD.loja.endereco)}</span><span class="suave">Todos os dias, ${escapar(BD.loja.abre)} às ${escapar(BD.loja.fecha)}</span></div><img class="folhas" src="img/folhas.webp" alt="" width="159" height="124"></footer>`;
  buscarTodos(".grade").forEach(g=>{
    const f=document.createElement("div");f.className="faixa";g.replaceWith(f);
    const ant=document.createElement("button"),prox=document.createElement("button");
    ant.type=prox.type="button";ant.className="seta ant";prox.className="seta prox";ant.textContent="‹";prox.textContent="›";
    ant.setAttribute("aria-label","Anteriores");prox.setAttribute("aria-label","Próximos");
    g.tabIndex=0;f.append(ant,g,prox);
    const passo=()=>Math.max(200,g.clientWidth*.8);
    ant.onclick=()=>g.scrollBy({left:-passo(),behavior:"smooth"});prox.onclick=()=>g.scrollBy({left:passo(),behavior:"smooth"});
    g.addEventListener("keydown",e=>{if(e.key==="ArrowRight"){e.preventDefault();prox.click()}else if(e.key==="ArrowLeft"){e.preventDefault();ant.click()}});
    const ver=()=>{ant.hidden=g.scrollLeft<4;prox.hidden=g.scrollLeft+g.clientWidth>=g.scrollWidth-4};
    g.addEventListener("scroll",ver,{passive:true});setTimeout(ver,0);addEventListener("resize",ver);
  });
  buscarTodos("[data-recipiente]").forEach(b=>b.onclick=()=>{novoCopo();copo.tam=b.dataset.recipiente;ir("montar")});
  buscarTodos("[data-combo]").forEach(b=>b.onclick=()=>{novoCopo(copoDoCombo(acharId(BD.combos,b.dataset.combo)));ir("montar")});
  buscarTodos("[data-rolar]").forEach(a=>a.onclick=e=>{e.preventDefault();const alvo=buscar("#"+a.dataset.rolar);if(alvo)alvo.scrollIntoView({behavior:"smooth",block:"start"})});
}

