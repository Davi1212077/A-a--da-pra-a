/* Montagem do copo, passo a passo. */
/* A capa do copo: a foto que o dono escolheu para o combo ou para o recipiente. */
function capaDoCopo(){
  const combo=copo.combo?acharId(BD.combos,copo.combo):null, t=tam(copo.tam), foto=(combo&&combo.foto)||t.foto;
  return foto?`<img class="capa" src="${escapar(foto)}" alt="Foto: ${escapar(combo?combo.nome:t.nome)}">`:`<div class="capa vazia"><b>${t.ml} ml</b><span>${escapar(t.nome)}</span></div>`;
}
function telaMontar(){
  areaPrincipal.innerHTML=`<div class="wrap montar">
    <aside class="copo-fixo"><div id="desenho"></div><p class="legenda" id="legenda"></p></aside>
    <div style="min-width:0"><div class="passos">${PASSOS.map((n,i)=>`<button data-passo="${i}" aria-label="${n}" title="${n}"><span></span></button>`).join("")}</div><div id="passo"></div></div>
  </div>
  <div class="barra"><div class="wrap"><div><small>Total deste copo</small><span class="preco" id="total">R$ 0,00</span></div><button class="btn" id="avancar"></button></div></div>`;
  totalAtual=0;
  buscarTodos("[data-passo]").forEach(b=>b.onclick=()=>mudarPasso(+b.dataset.passo));
  buscar("#avancar").onclick=()=>{if(passo===3)adicionar();else mudarPasso(passo+1)};
  redesenhar(); telaPasso(1);
}
let totalAtual=0;
function redesenhar(){
  buscar("#desenho").innerHTML=capaDoCopo();
  buscar("#legenda").textContent=tam(copo.tam).nome+", "+tam(copo.tam).ml+" ml"+(prod(copo.base)?" de "+prod(copo.base).nome.toLowerCase():". Escolha a base");
  const novo=detalhar(copo).total*copo.qtd, el=buscar("#total");
  el.textContent=formatarReais(novo);
  totalAtual=novo;
}
function mudarPasso(n){
  if(n>0&&!copo.base){avisar("Escolha a base do açaí primeiro");n=0}
  const dir=n>=passo?1:-1; passo=n; telaPasso(dir);
  const alvo=buscar("#passo").getBoundingClientRect().top, limite=innerWidth<=760?buscar(".copo-fixo").getBoundingClientRect().bottom:100;
  if(alvo<limite)scrollTo({top:0,behavior:calmo?"auto":"smooth"});
}
function cartaoOpcao(p,extra,sel,fav){
  return `<div class="item-wrap" data-nome="${escapar(p.nome.toLowerCase())}">${fav?`<button class="fav ${favoritos.includes(p.id)?"on":""}" data-fav="${p.id}" aria-label="Favoritar ${escapar(p.nome)}" aria-pressed="${favoritos.includes(p.id)}">♥</button>`:""}
  <button class="op ${sel?"sel":""}" data-item="${p.id}" aria-pressed="${sel}" ${p.esgotado?"disabled":""}>${figura(p)}<b>${escapar(p.nome)}</b>${p.esgotado?"<small>Esgotado</small>":extra}</button></div>`;
}
function grupos(cats){
  const d=detalhar(copo);
  return cats.map(cat=>{
    const itens=BD.produtos.filter(p=>p.cat===cat&&p.ativo).sort((a,b)=>favoritos.includes(b.id)-favoritos.includes(a.id));
    let cota="";
    if(cat!=="extra"){const falta=d.t[cat]-d.usados[cat];cota=`<span class="cota ${falta>0?"":"pago"}">${falta>0?falta+(falta>1?" grátis restantes":" grátis restante"):"Os próximos são pagos"}</span>`}
    return `<div class="grupo"><h3>${CATS[cat]}</h3>${cota}</div><div class="opcoes">${itens.map(p=>{
      const sel=copo.itens.includes(p.id), cheio=cat==="extra"||d.usados[cat]>=d.t[cat];
      const v=sel?d.cobrado[p.id]:(cheio?p.preco:0);
      return cartaoOpcao(p,sel&&d.fechado?'<small class="gratis">No combo</small>':v?`<small>+ ${formatarReais(v)}</small>`:'<small class="gratis">Grátis</small>',sel,true)}).join("")}</div>`}).join("");
}
function telaPasso(dir){
  const el=buscar("#passo");
  buscarTodos("[data-passo]").forEach((b,i)=>{b.className=i===passo?"agora":i<passo?"feito":""});
  buscar("#avancar").textContent=passo===3?(editando>=0?"Salvar copo":"Pôr na sacola"):"Continuar";
  let h="";
  if(passo===0)h=`<h2>Escolha a base</h2>${Object.entries(TIPOS_BASE).map(([k,n])=>{const l=BD.produtos.filter(p=>p.cat==="base"&&p.ativo&&tipoBase(p)===k);return l.length?`<div class="grupo"><h3>${n}</h3></div><div class="opcoes">${l.map(p=>cartaoOpcao(p,`<small class="${p.preco?"":"gratis"}">${p.preco?"+ "+formatarReais(p.preco):escapar(p.desc)}</small>`,copo.base===p.id,false)).join("")}</div>`:""}).join("")}`;
  if(passo===1)h=`<h2>O que vai por cima?</h2><label class="sr" for="busca">Buscar ingrediente</label><input id="busca" type="search" placeholder="Buscar ingrediente" style="margin-top:12px"><div id="grupos">${grupos(["fruta","complemento","calda"])}</div>`;
  if(passo===2)h=`<h2>Quer caprichar?</h2><div id="grupos">${grupos(["extra"])}</div><div class="grupo"><h3>Observações</h3></div><div class="chips" style="margin-top:12px"><label><input type="checkbox" id="semPo" ${copo.semPo?"checked":""}>Sem leite em pó</label><label><input type="checkbox" id="colher" ${copo.colher?"checked":""}>Enviar colher</label></div><label class="campo" style="margin-top:12px">Recado para a loja<textarea id="obs" maxlength="200">${escapar(copo.obs)}</textarea></label>`;
  if(passo===3){const d=detalhar(copo);h=`<h2>Seu copo está pronto</h2>${copo.combo?`<p class="${d.fechado?"ok":"suave"}">${d.fechado?"Preço do combo "+escapar(d.fechado.nome):comboIntacto(copo,acharId(BD.combos,copo.combo))?"":"Você mudou o combo, então o preço agora é por item."}</p>`:""}<div class="cartao"><div class="contas">
    <div><span>Açaí ${d.t.ml} ml, ${escapar(prod(copo.base)?.nome||"")}</span><span>${d.fechado?formatarReais(d.total):formatarReais(d.t.preco+(prod(copo.base)?.preco||0))}</span></div>
    ${copo.itens.map(id=>`<div><span>${escapar(prod(id).nome)}</span><span>${d.fechado?"No combo":d.cobrado[id]?"+ "+formatarReais(d.cobrado[id]):"Grátis"}</span></div>`).join("")}
    <div class="total"><span>Cada copo</span><span>${formatarReais(d.total)}</span></div></div></div>
    <label class="campo" style="margin-top:14px">Nome no copo<input id="apelido" maxlength="24" placeholder="Ex.: o da Ana" value="${escapar(copo.apelido)}"></label>
    <div class="ctrl" style="margin-top:14px"><span>Quantidade</span><span class="qtd"><button id="menos" aria-label="Menos um">−</button><b id="q">${copo.qtd}</b><button id="mais" aria-label="Mais um">+</button></span><button class="btn mini claro" id="outro">Salvar e montar outro</button></div>`}
  el.innerHTML=h+`<div class="nav-passo"><button class="btn claro mini" id="voltar">${passo?"Voltar":editando>=0?"Voltar à sacola":"Voltar ao cardápio"}</button></div>`;
  buscar("#voltar").onclick=()=>{if(passo)return mudarPasso(passo-1);const para=editando>=0?"carrinho":"inicio";copo=null;editando=-1;ir(para)};
  ligarItens(el);
  const busca=buscar("#busca"); if(busca)busca.oninput=()=>buscarTodos(".item-wrap",el).forEach(w=>w.hidden=!w.dataset.nome.includes(busca.value.trim().toLowerCase()));
  if(passo===2){buscar("#semPo").onchange=e=>copo.semPo=e.target.checked;buscar("#colher").onchange=e=>copo.colher=e.target.checked;buscar("#obs").oninput=e=>copo.obs=e.target.value}
  if(passo===3){
    buscar("#apelido").oninput=e=>copo.apelido=e.target.value;
    const q=n=>{copo.qtd=Math.min(20,Math.max(1,copo.qtd+n));buscar("#q").textContent=copo.qtd;redesenhar()};
    buscar("#menos").onclick=()=>q(-1);buscar("#mais").onclick=()=>q(1);
    buscar("#outro").onclick=()=>{const t=copo.tam;guardarCopo();novoCopo();copo.tam=t;passo=0;atualizarTopo();redesenhar();telaPasso(1);avisar("Copo na sacola. Monte o próximo")};
  }
}
function ligarItens(el){
  buscarTodos("[data-item]",el).forEach(b=>b.onclick=()=>{
    const id=b.dataset.item,p=prod(id),eraBase=p.cat==="base",tinha=copo.itens.includes(id);
    const trocou=eraBase&&copo.base!==id;
    if(eraBase)copo.base=id; else if(tinha)copo.itens=copo.itens.filter(x=>x!==id); else copo.itens.push(id);
    redesenhar();
    /* atualiza só as opções, mantendo a busca e a rolagem */
    if(eraBase){buscarTodos("[data-item]",el).forEach(x=>{const s=x.dataset.item===copo.base;x.classList.toggle("sel",s);x.setAttribute("aria-pressed",s)})}
    else{const g=buscar("#grupos");g.innerHTML=grupos(passo===2?["extra"]:["fruta","complemento","calda"]);ligarItens(g);const s=buscar("#busca");if(s)s.oninput();const novo=buscar(`[data-item="${id}"]`,g);novo.focus({preventScroll:true});}
  });
  buscarTodos("[data-fav]",el).forEach(b=>b.onclick=()=>{const id=b.dataset.fav;favoritos=favoritos.includes(id)?favoritos.filter(x=>x!==id):[...favoritos,id];gravar("favoritos",favoritos);const on=favoritos.includes(id);b.classList.toggle("on",on);b.setAttribute("aria-pressed",on)});
}
function guardarCopo(){if(editando>=0)sacola[editando]=copo;else sacola.push(copo);editando=-1}
function adicionar(){
  if(!copo.base){avisar("Escolha a base do açaí primeiro");return mudarPasso(0)}
  guardarCopo();copo=null;ir("carrinho");
}

