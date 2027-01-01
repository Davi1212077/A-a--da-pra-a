/* Tela de pedido enviado, confete e copiar texto. */
function linkZap(texto){return `https://wa.me/${BD.loja.whatsapp.replace(/\D/g,"")}?text=${encodeURIComponent(texto)}`}
function telaEnviado(p,texto,url){
  scrollTo({top:0,behavior:"instant"});
  areaPrincipal.innerHTML=`<div class="wrap estreito"><h2 id="fim">Pedido #${p.codigo} pronto</h2><p>Falta só tocar em enviar no WhatsApp. Se ele não abriu, use o botão abaixo ou copie a mensagem.</p><pre>${escapar(texto)}</pre>
  <div class="ctrl"><a class="btn verde" href="${escapar(url)}" target="_blank" rel="noopener">Abrir o WhatsApp</a><button class="btn claro" id="copia">Copiar mensagem</button><button class="link" data-ir="inicio">Voltar ao início</button></div></div>`;
  buscar("#copia").onclick=()=>copiar(texto,"Mensagem copiada");
  if(anima){animacao.from("#fim",{scale:.6,duration:.6,ease:"back.out(2)",transformOrigin:"left"});confete()}
}
/* Tela do Pix: QR code com o valor do pedido. Só depois de pagar o cliente vai para o WhatsApp. */
function telaPix(p,texto,url){
  scrollTo({top:0,behavior:"instant"});
  const codigoPix=montarPix({chave:BD.loja.pix,centavos:p.total,nome:BD.loja.nome,cidade:BD.loja.cidade,txid:"ACAI"+String(p.codigo)});
  if(!codigoPix){telaEnviado(p,texto,url);return}
  areaPrincipal.innerHTML=`<div class="wrap estreito pix"><h2 id="fim">Pague o pedido #${escapar(String(p.codigo))} com Pix</h2>
  <p>Abra o app do seu banco, escolha <b>Pix</b> e leia o QR code (ou use o copia e cola). O valor já vem preenchido.</p>
  <div class="pix-qr">${qrSvg(codigoPix,264)}</div>
  <p class="pix-valor">${formatarReais(p.total)}</p>
  <p class="suave">Para: <b>${escapar(BD.loja.nome)}</b> · chave ${escapar(BD.loja.pix)}</p>
  <label class="campo">Pix copia e cola<textarea id="pix-codigo" readonly rows="4">${escapar(codigoPix)}</textarea></label>
  <div class="ctrl"><button class="btn claro" id="copia-codigo" type="button">Copiar código Pix</button></div>
  <p class="aviso">Depois de pagar, toque no botão verde. Ele abre o WhatsApp com o seu pedido pronto, para a loja conferir o pagamento e começar o preparo.</p>
  <div class="ctrl"><a class="btn verde" id="ja-paguei" href="${escapar(url)}" target="_blank" rel="noopener">Já paguei, enviar no WhatsApp</a></div>
  <p class="suave">Prefere outra forma de pagar? <button class="link" id="sem-pix" type="button">Enviar o pedido sem pagar agora</button></p></div>`;
  buscar("#copia-codigo").onclick=()=>copiar(codigoPix,"Código Pix copiado");
  buscar("#pix-codigo").onclick=ev=>ev.target.select();
  buscar("#ja-paguei").addEventListener("click",()=>setTimeout(()=>telaEnviado(p,texto,url),400));
  buscar("#sem-pix").onclick=()=>{const t2=texto.replace(/Pix \(cliente avisou[^\n]*/,"Pix (ainda não pago, combinar com a loja)");telaEnviado(p,t2,linkZap(t2))};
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

