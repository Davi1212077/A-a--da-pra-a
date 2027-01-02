/* Casca do site: avisos, cabeçalho e troca de telas. */
let toastT;
function avisar(msg){const t=buscar("#toast");t.textContent=msg;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,2600);if(anima)animacao.fromTo(t,{y:20,opacity:0},{y:0,opacity:1,duration:.3})}
function atualizarTopo(){
  buscar("#nome-loja").textContent=BD.loja.nome;
  const s=buscar("#status"),a=aberto();s.classList.toggle("off",!a);s.lastElementChild.textContent=a?"Aberto":"Fechado";s.title=a?"Aberto":"Fechado";
  const n=sacola.reduce((x,c)=>x+c.qtd,0), b=buscar("#qtd-sacola");
  if(anima&&+b.textContent!==n)animacao.fromTo(".sacola",{scale:1.25},{scale:1,duration:.5,ease:"elastic.out(1,.4)"});
  b.textContent=n; gravar("sacola",sacola);
}
function ir(rota){if(location.hash==="#"+rota)mostrar();else location.hash=rota}
function mostrar(){
  clearInterval(relogioPix);
  if(window.ScrollTrigger)ScrollTrigger.getAll().forEach(t=>t.kill());
  if(animacao)animacao.killTweensOf(".flutua");
  const r=location.hash.slice(1)||"inicio";
  if(r!=="carrinho")abaSacola="sacola";
  if(!dadosProntos)return telaCarregando();
  {const antes=sacola.length;
    sacola=sacola.filter(c=>acharId(BD.tamanhos,c.tam)&&prod(c.base));sacola.forEach(c=>c.itens=c.itens.filter(prod));
    if(sacola.length<antes)setTimeout(()=>avisar("Um copo saiu da sacola porque não está mais no cardápio"),50)}
  document.body.dataset.tela=r==="inicio"||!r?"inicio":"interna";
  atualizarTopo(); scrollTo({top:0,behavior:"instant"});
  if(r==="montar"){if(!copo)novoCopo();telaMontar()}
  else if(r==="carrinho")telaCarrinho();
  else if(r==="pix")retomarPix();
  else telaInicio();
}
addEventListener("hashchange",mostrar);
document.addEventListener("click",e=>{const b=e.target.closest("[data-ir]");if(!b)return;if(b.dataset.ir==="montar"){copo=null;editando=-1}ir(b.dataset.ir)});

