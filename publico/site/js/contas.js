/* Contas da sacola: subtotal, cupom, entrega e total. As regras de preço ficam em compartilhado/. */
const detalhar=copo=>precoCopo(copo,BD);
const nomes=c=>c.itens.map(id=>prod(id)?.nome).filter(Boolean);
const subtotal=()=>sacola.reduce((s,c)=>s+detalhar(c).total*c.qtd,0);
const hoje=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const cuponsDaSacola=()=>BD.cupons.filter(c=>cupomValendo(c,hoje())&&descontoCupom(c,sacola,BD)>0);
const modoDistancia=()=>BD.loja.freteModo==="distancia"&&BD.loja.mapaOk==="sim";
const porDistancia=()=>modoDistancia()&&!usarBairro;
function contas(){
  const sub=subtotal();
  const cp=cuponsDaSacola().find(c=>c.codigo.toUpperCase()===cupom.toUpperCase());
  const desc=cp?descontoCupom(cp,sacola,BD):0;
  const bairro=acharBairro(BD.bairros,cliente.bairro);
  let taxa=0, entregaOk=true;
  if(cliente.modo!=="retirada"){
    if(porDistancia()){entregaOk=!!frete;taxa=frete?frete.taxa:0}
    else{entregaOk=!!bairro;taxa=bairro?bairro.taxa:0}
  }
  return {sub,cp,desc,taxa,bairro,entregaOk,total:sub-desc+taxa};
}
function aberto(){
  if(BD.loja.situacao!=="auto")return BD.loja.situacao==="aberto";
  const d=new Date(), agora=d.getHours()*60+d.getMinutes();
  const min=h=>{const [a,b]=h.split(":").map(Number);return a*60+b};
  const i=min(BD.loja.abre), f=min(BD.loja.fecha);
  return i<=f?agora>=i&&agora<f:agora>=i||agora<f;
}
