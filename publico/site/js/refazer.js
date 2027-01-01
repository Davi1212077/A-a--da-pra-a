/* Aba "Pedir de novo" dentro da sacola: refaz um pedido antigo com um toque. */
function abasSacola(){
  const n=sacola.reduce((x,c)=>x+c.qtd,0);
  return `<div class="abas-sacola" role="tablist"><button type="button" role="tab" data-aba="sacola" aria-selected="${abaSacola==="sacola"}">Sacola${n?" ("+n+")":""}</button><button type="button" role="tab" data-aba="antigos" aria-selected="${abaSacola==="antigos"}">Pedir de novo</button></div>`;
}
function ligarAbasSacola(){
  buscarTodos("[data-aba]").forEach(b=>b.onclick=()=>{abaSacola=b.dataset.aba;telaCarrinho();scrollTo({top:0,behavior:"instant"})});
}
function resumoPedido(p){
  return (p.copos||[]).map(c=>{const t=acharId(BD.tamanhos,c.tam);return c.qtd+"x "+(t?t.ml+" ml":"copo")+(prod(c.base)?" de "+prod(c.base).nome:"")}).join("; ");
}
function telaPedirDeNovo(){
  const lista=pedidos.filter(p=>p.copos&&p.copos.length).slice(-5).reverse();
  areaPrincipal.innerHTML=`<div class="wrap estreito"><button class="voltar" data-ir="inicio">← Voltar ao cardápio</button>${abasSacola()}<h2>Pedir de novo</h2>
  ${lista.length?lista.map((p,i)=>`<article class="cartao"><b>Pedido #${escapar(String(p.codigo))}</b> <span class="suave">${escapar(new Date(p.hora).toLocaleDateString("pt-BR"))}</span><p class="suave">${escapar(resumoPedido(p))}</p><p style="margin-top:10px"><button class="btn mini" data-refazer="${i}">Colocar na sacola</button></p></article>`).join(""):`<p style="margin:12px 0">Quando você fizer um pedido, ele aparece aqui para pedir de novo com um toque.</p>`}</div>`;
  ligarAbasSacola();
  buscarTodos("[data-refazer]").forEach(b=>b.onclick=()=>{
    const ok=copiarProfundo(lista[+b.dataset.refazer].copos).filter(c=>acharId(BD.tamanhos,c.tam)&&disponivel(prod(c.base)));
    ok.forEach(c=>c.itens=c.itens.filter(i=>disponivel(prod(i))));
    if(!ok.length)return avisar("Os itens desse pedido estão esgotados");
    sacola.push(...ok);abaSacola="sacola";atualizarTopo();telaCarrinho();avisar("Colocado na sacola")});
}
