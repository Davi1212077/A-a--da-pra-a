/* Desenhos dos ingredientes (SVG) e a figura de cada produto. */
function desenho(tipo,cor){
  const s={
    morango:'<path d="M0 17C-11 11-17 0-15-7c2-8 11-7 15-4 4-3 13-4 15 4 2 7-4 18-15 24z" fill="#E5484D"/><path d="M-9-10C-4-18 4-18 9-10 3-8-3-8-9-10z" fill="#2E8B57"/><g fill="#FFD9A0"><circle cx="-7" cy="-1" r="1.4"/><circle cx="5" cy="-2" r="1.4"/><circle cx="-1" cy="7" r="1.4"/></g>',
    banana:'<circle r="15" fill="#FFE38A"/><circle r="11" fill="#FFF3C4"/><g fill="#B98B3A"><circle cx="-3" cy="-2" r="1.7"/><circle cx="4" cy="-1" r="1.7"/><circle cy="4" r="1.7"/></g>',
    kiwi:'<circle r="16" fill="#8A6A2F"/><circle r="13.5" fill="#8CC63F"/><circle r="5" fill="#EFF8D0"/><g fill="#1F3A12"><circle cx="8" r="1.3"/><circle cx="-8" r="1.3"/><circle cy="8" r="1.3"/><circle cy="-8" r="1.3"/><circle cx="6" cy="6" r="1.3"/><circle cx="-6" cy="-6" r="1.3"/><circle cx="6" cy="-6" r="1.3"/><circle cx="-6" cy="6" r="1.3"/></g>',
    manga:'<g transform="rotate(14)"><rect x="-13" y="-13" width="26" height="26" rx="6" fill="#FF9F1C"/><rect x="-13" y="-13" width="26" height="9" rx="4" fill="#FFC14D"/></g>',
    uva:'<ellipse rx="12" ry="14" fill="#7B3FA0"/><ellipse cx="-4" cy="-5" rx="3" ry="4.5" fill="#C69BDD"/>',
    granola:'<g fill="#C98A3B"><circle cx="-7" cy="1" r="8"/><circle cx="6" cy="-4" r="7"/><circle cx="6" cy="8" r="7"/></g><g fill="#F0C173"><circle cx="-9" cy="-2" r="3"/><circle cx="7" cy="-6" r="2.5"/><circle cx="4" cy="8" r="3"/></g>',
    pacoca:'<path d="M-14 7-8-9 6-12 15 1 9 11-4 13z" fill="#D9A35B"/><g fill="#A86F2D"><circle cx="-4" cy="-1" r="2"/><circle cx="6" cy="3" r="2"/><circle cx="1" cy="-6" r="1.5"/></g>',
    po:'<g fill="#FFF9E8" stroke="#E5D3A6"><circle cx="-7" cy="3" r="7"/><circle cx="6" cy="1" r="9"/><circle cx="-1" cy="-6" r="6"/></g>',
    confete:'<circle cx="-8" cy="2" r="7" fill="#E5484D"/><circle cx="5" cy="-6" r="7" fill="#FFB627"/><circle cx="7" cy="8" r="7" fill="#2D9CDB"/>',
    coco:'<g fill="none" stroke="#FFFDF7" stroke-width="5" stroke-linecap="round"><path d="M-13 2q8-10 15-4"/><path d="M-6 10q10-1 16-9"/></g><path d="M-13 2q8-10 15-4" fill="none" stroke="#D8C7B0" stroke-width="1"/>',
    biscoito:'<circle r="15" fill="#2F1A12"/><circle r="10" fill="none" stroke="#6B4535" stroke-width="2" stroke-dasharray="3 3"/><path d="M-15 1h30" stroke="#FFF8EF" stroke-width="4"/>',
    sorvete:'<circle r="17" fill="#FFF1C9"/><path d="M-17 4q6 8 11 2 6 8 12 1 6 6 11-3l-3 9q-15 11-28 0z" fill="#F6DC9B"/>',
    calda:'<path d="M0-17C7-7 12-1 12 6a12 12 0 0 1-24 0c0-7 5-13 12-23z" fill="'+(cor||"#6A3B1F")+'" stroke="#00000022"/><ellipse cx="-5" cy="5" rx="2.5" ry="4.5" fill="#ffffff88"/>',
    base:'<circle r="17" fill="'+(cor||"#4B1259")+'"/><path d="M-10-2q10-11 20 0-10-3-20 0" fill="#ffffff66"/>'
  };
  return s[tipo]||s.granola;
}
const ICONES_PADRAO=new Set("trad zero banana-base cupu morango banana kiwi manga uva granola pacoca leitepo confete coco oreo condensado chocolate mel morango-calda avela ninho sorvete".split(" "));
const figura=p=>`<span class="foto${!p.foto&&ICONES_PADRAO.has(p.id)?" ico":""}">${p.foto?`<img src="${escapar(p.foto)}" alt="">`:ICONES_PADRAO.has(p.id)?`<img src="img/ing-${escapar(p.id)}.webp" alt="" loading="lazy">`:`<svg viewBox="-20 -20 40 40" aria-hidden="true">${desenho(p.arte,p.cor)}</svg>`}</span>`;

