/* Tela de pedido enviado, confete e copiar texto. */
function linkZap(texto){return `https://wa.me/${BD.loja.whatsapp.replace(/\D/g,"")}?text=${encodeURIComponent(texto)}`}
function telaEnviado(p,texto,url){
  scrollTo({top:0,behavior:"instant"});
  areaPrincipal.innerHTML=`<div class="wrap estreito"><h2 id="fim">Pedido #${p.codigo} pronto</h2><p>Falta só tocar em enviar no WhatsApp. Se ele não abriu, use o botão abaixo ou copie a mensagem.</p><pre>${escapar(texto)}</pre>
  <div class="ctrl"><a class="btn verde" href="${escapar(url)}" target="_blank" rel="noopener">Abrir o WhatsApp</a><button class="btn claro" id="copia">Copiar mensagem</button><button class="link" data-ir="inicio">Voltar ao início</button></div></div>`;
  buscar("#copia").onclick=()=>copiar(texto,"Mensagem copiada");
  if(anima){animacao.from("#fim",{scale:.6,duration:.6,ease:"back.out(2)",transformOrigin:"left"});confete()}
}
/* Tela do Pix: QR code com o valor. O botão do WhatsApp só libera depois que o pagamento é confirmado. */
let relogioPix=0;
const textoPago=(texto,por)=>texto.replace(/Pix \(aguardando[^\n]*/,por==="sistema"?"Pix PAGO (confirmado pelo sistema)":"Pix PAGO (confirmado pela loja)");
function telaPix(p,texto){
  scrollTo({top:0,behavior:"instant"});clearInterval(relogioPix);
  const codigoPix=(p.pix&&p.pix.copia)||montarPix({chave:BD.loja.pix,centavos:p.total,nome:BD.loja.nome,cidade:BD.loja.cidade,txid:"ACAI"+String(p.codigo)});
  if(!codigoPix||!p.pix){telaEnviado(p,texto,linkZap(texto));return}
  gravar("pixpendente",{p:{codigo:p.codigo,total:p.total,pix:p.pix,linhas:p.linhas,sub:p.sub,desc:p.desc,cupom:p.cupom,taxa:p.taxa,km:p.km,lat:p.lat,lng:p.lng,cliente:p.cliente,pagamento:p.pagamento},texto});
  areaPrincipal.innerHTML=`<div class="wrap estreito pix"><h2 id="fim">Pague o pedido #${escapar(String(p.codigo))} com Pix</h2>
  <p>Abra o app do seu banco, escolha <b>Pix</b> e leia o QR code (ou use o copia e cola). O valor já vem preenchido.</p>
  <div class="pix-qr">${qrSvg(codigoPix,264)}</div>
  <p class="pix-valor">${formatarReais(p.total)}</p>
  <p class="suave">Para: <b>${escapar(BD.loja.nome)}</b></p>
  <label class="campo">Pix copia e cola<textarea id="pix-codigo" readonly rows="4">${escapar(codigoPix)}</textarea></label>
  <div class="ctrl"><button class="btn claro" id="copia-codigo" type="button">Copiar código Pix</button></div>
  <div class="aviso" id="pix-estado" role="status"><b>Aguardando o pagamento…</b><br>${p.pix.auto?"Assim que o Pix cair, esta tela libera o botão do WhatsApp sozinha.":"A loja confere o Pix no banco e libera o botão. Pode levar alguns minutos."} Não feche esta página.</div>
  <div class="ctrl" id="pix-acao"><button class="btn verde" type="button" disabled>Enviar pelo WhatsApp (libera após o pagamento)</button></div></div>`;
  buscar("#copia-codigo").onclick=()=>copiar(codigoPix,"Código Pix copiado");
  buscar("#pix-codigo").onclick=ev=>ev.target.select();
  const inicio=Date.now();
  const conferir=async()=>{
    if(!buscar("#pix-acao")||Date.now()-inicio>45*60000){clearInterval(relogioPix);return}
    try{
      const r=await fetch(`/api/pedido/pago?codigo=${encodeURIComponent(p.codigo)}&s=${encodeURIComponent(p.pix.segredo)}`).then(x=>x.json());
      if(!r.ok||!r.pago||!buscar("#pix-acao"))return;
      clearInterval(relogioPix);
      const t2=textoPago(texto,r.por),url=linkZap(t2);
      buscar("#pix-estado").className="aviso ok";buscar("#pix-estado").innerHTML="<b>Pagamento confirmado!</b> Agora é só enviar o pedido para a loja.";
      buscar("#pix-acao").innerHTML=`<a class="btn verde" id="ja-paguei" href="${escapar(url)}" target="_blank" rel="noopener">Pagamento confirmado: enviar no WhatsApp</a>`;
      buscar("#ja-paguei").addEventListener("click",()=>setTimeout(()=>{gravar("pixpendente",null);telaEnviado(p,t2,url)},400));
    }catch{}
  };
  relogioPix=setInterval(conferir,4000);conferir();
}
function retomarPix(){
  const g=ler("pixpendente",null);
  if(!g||!g.p){ir("inicio");return}
  telaPix(g.p,g.texto);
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

