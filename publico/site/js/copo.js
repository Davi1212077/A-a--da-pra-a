/* O copo de açaí desenhado em SVG: peças, enchimento e animação. */
let uid=0;
const VAGAS=[[78,92],[120,86],[162,92],[99,80],[141,78],[60,97],[180,97],[120,66],[92,62],[148,61],[108,98],[138,99],[75,74],[165,75],[120,48],[100,45],[141,44],[66,86],[174,84],[120,30]];
const DENTRO=[[92,170],[150,205],[105,245],[140,148],[82,135],[160,160],[120,270],[125,190]];
function pecas(itens){
  const solidos=itens.map(prod).filter(p=>p&&p.arte!=="calda");
  if(!solidos.length)return "";
  const n=Math.min(VAGAS.length,Math.max(8,solidos.length*3));
  let fora="";
  for(let i=0;i<n;i++){
    const p=solidos[i%solidos.length],[x,y]=VAGAS[i];
    fora+=`<g transform="translate(${x} ${y}) rotate(${(i*47)%50-25})"><g class="peca" data-id="${p.id}">${desenho(p.arte,p.cor)}</g></g>`;
  }
  return fora;
}
function svgCopo({base,itens=[],ml=500,classe=""}={}){
  const id="c"+(++uid), b=prod(base), escala=ml<=300?.8:ml<=500?.9:1;
  const caldas=itens.map(prod).filter(p=>p&&p.arte==="calda");
  const dentro=itens.map(prod).filter(p=>p&&p.cat==="fruta").flatMap((p,i)=>[0,1].map(j=>{const [x,y]=DENTRO[(i*2+j)%DENTRO.length];return `<g transform="translate(${x} ${y}) scale(.8)" opacity=".92">${desenho(p.arte,p.cor)}</g>`})).join("");
  const fios=caldas.map((c,i)=>{const y=72+i*11;return `<path class="fio" d="M55 ${y+18}Q70 ${y-20} 88 ${y}T122 ${y-8}T154 ${y}T187 ${y+14}" fill="none" stroke="${escapar(c.cor||"#6A3B1F")}" stroke-width="7" stroke-linecap="round"/><path class="pingo" d="M${62+i*30} 112v${22+i*9}" stroke="${escapar(c.cor||"#6A3B1F")}" stroke-width="7" stroke-linecap="round"/>`}).join("");
  return `<svg class="${classe}" viewBox="0 0 240 320" role="img" aria-label="Desenho do seu copo de ${ml} ml">
  <defs><clipPath id="${id}"><path d="M36 106H204L178 300Q177 308 168 308H72Q63 308 62 300Z"/></clipPath></defs>
  <ellipse cx="120" cy="311" rx="${70*escala}" ry="7" fill="#1D0324" opacity=".18"/>
  <g class="corpo" transform="translate(120 308) scale(${escala}) translate(-120 -308)">
    <path d="M36 106H204L178 300Q177 308 168 308H72Q63 308 62 300Z" fill="#fff" opacity=".75"/>
    <g clip-path="url(#${id})"><g class="liquido" ${b?"":'style="display:none"'}>
      <path d="M20 122q25-16 50 0t50 0 50 0 50 0V320H20Z" fill="${escapar(b?b.cor:"#4B1259")}"/>
      <path d="M30 188q50 22 95 0t95 8" fill="none" stroke="#fff" stroke-width="9" opacity=".12"/>
      <path d="M30 250q50-20 95 0t95-6" fill="none" stroke="#fff" stroke-width="6" opacity=".1"/>
      <g class="dentro">${dentro}</g></g></g>
    <g class="topo">${pecas(itens)}${fios}</g>
    <path d="M36 106H204L178 300Q177 308 168 308H72Q63 308 62 300Z" fill="none" stroke="#CDB3D4" stroke-width="4"/>
    <path d="M55 125 74 288" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".45"/>
    <rect x="28" y="100" width="184" height="12" rx="6" fill="#fff" stroke="#CDB3D4" stroke-width="3"/>
    <g transform="translate(120 215)"><circle r="30" fill="#FFB627"/><text y="2" text-anchor="middle" font-family="'Baloo 2',sans-serif" font-weight="800" font-size="22" fill="#2B0736">${ml}</text><text y="18" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="12" fill="#2B0736">ml</text></g>
  </g></svg>`;
}
/* Miniatura: a foto do dono, ou o desenho do copo quando ainda não há foto. */
function miniaturaCopo({foto="",nome="",base,itens=[],ml=500}={}){
  return foto?`<img class="capa-mini" src="${escapar(foto)}" alt="Foto: ${escapar(nome)}" loading="lazy">`:svgCopo({base,itens,ml});
}
function encherCopo(el,atraso=0){
  if(!anima||!el)return;
  const tl=animacao.timeline({delay:atraso});
  const liq=buscar(".liquido",el), pc=buscarTodos(".peca",el), fios=buscarTodos(".fio,.pingo",el);
  if(liq)tl.from(liq,{y:200,duration:.9,ease:"power2.out"});
  if(pc.length)tl.from(pc,{y:-110,opacity:0,duration:.55,stagger:.04,ease:"bounce.out"},"-=.35");
  desenharFios(fios,tl);
}
function desenharFios(fios,tl){
  fios.forEach(f=>{const n=f.getTotalLength?f.getTotalLength():300;tl.fromTo(f,{strokeDasharray:n,strokeDashoffset:n},{strokeDashoffset:0,duration:.6,ease:"power1.inOut",clearProps:"strokeDasharray,strokeDashoffset"},"-=.35")});
}
