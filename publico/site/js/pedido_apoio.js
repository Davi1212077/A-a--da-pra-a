/* Tela de pedido enviado, confete e copiar texto. */
function linkZap(texto){return `https://wa.me/${BD.loja.whatsapp.replace(/\D/g,"")}?text=${encodeURIComponent(texto)}`}
function telaEnviado(p,texto,url){
  scrollTo({top:0,behavior:"instant"});
  areaPrincipal.innerHTML=`<div class="wrap estreito"><h2 id="fim">Pedido #${p.codigo} pronto</h2><p>Falta só tocar em enviar no WhatsApp. Se ele não abriu, use o botão abaixo ou copie a mensagem.</p><pre>${escapar(texto)}</pre>
  <div class="ctrl"><a class="btn verde" href="${escapar(url)}" target="_blank" rel="noopener">Abrir o WhatsApp</a><button class="btn claro" id="copia">Copiar mensagem</button><button class="link" data-ir="inicio">Voltar ao início</button></div></div>`;
  buscar("#copia").onclick=()=>copiar(texto,"Mensagem copiada");
  if(anima){animacao.from("#fim",{scale:.6,duration:.6,ease:"back.out(2)",transformOrigin:"left"});confete()}
}
function confete(){
  const cores=["#FFB627","#2E8B57","#E5484D","#4B1259","#2D9CDB"];
  for(let i=0;i<70;i++){const c=document.createElement("i");c.className="confete";c.style.background=cores[i%5];document.body.append(c);
    animacao.fromTo(c,{x:innerWidth/2,y:innerHeight*.35},{x:Math.random()*innerWidth,duration:1.8,ease:"power2.out"});
    animacao.to(c,{keyframes:[{y:innerHeight*(Math.random()*.25),duration:.5,ease:"power2.out"},{y:innerHeight+30,duration:1.3+Math.random(),ease:"power1.in"}],rotation:Math.random()*720,onComplete:()=>c.remove()})}
}
function copiar(txt,ok){
  const plano=()=>{const t=document.createElement("textarea");t.value=txt;document.body.append(t);t.select();let feito=false;try{feito=document.execCommand("copy")}catch(e){}t.remove();avisar(feito?ok:"Não deu para copiar. Selecione o texto e copie")};
  if(navigator.clipboard)navigator.clipboard.writeText(txt).then(()=>avisar(ok),plano);else plano();
}

