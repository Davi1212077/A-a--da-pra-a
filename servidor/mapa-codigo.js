/* Código do pequeno Apps Script que calcula a rota. O painel mostra este texto,
   já com a chave secreta, para o dono copiar. (A cópia em mapa/Code.gs é gerada daqui.) */

export function gerarCodigoMapa(chave) {
  return `/* Mapa da açaiteria: só calcula a distância de entrega. Não guarda nada. */
var CHAVE = '${chave}';

function doGet() { return saida({ok: true, app: 'acai-mapa'}); }

function doPost(e) {
  var q;
  try { q = JSON.parse(e.postData.contents); } catch (x) { return saida({ok: false, erro: 'Pedido inválido.'}); }
  if (!q || q.chave !== CHAVE) return saida({ok: false, erro: 'Chave errada.'});
  var origem = String(q.origem || '').slice(0, 200), destino = String(q.destino || '').slice(0, 200);
  if (origem.length < 3 || destino.length < 3) return saida({ok: false, erro: 'Endereço incompleto.'});
  var cache = CacheService.getScriptCache();
  var id = 'r' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, origem + '|' + destino));
  var salvo = cache.get(id);
  if (salvo) return saida(JSON.parse(salvo));
  var r;
  try {
    r = Maps.newDirectionFinder().setOrigin(origem).setDestination(destino).setRegion('br').setLanguage('pt-BR')
      .setMode(Maps.DirectionFinder.Mode.DRIVING).getDirections();
  } catch (x) { return saida({ok: false, erro: 'O mapa não respondeu.'}); }
  if (!r || !r.routes || !r.routes.length) return saida({ok: false, erro: 'Endereço não encontrado.'});
  var trecho = r.routes[0].legs[0];
  var res = {ok: true, km: Math.round(trecho.distance.value / 100) / 10, lat: trecho.end_location.lat, lng: trecho.end_location.lng, destino: trecho.end_address || ''};
  cache.put(id, JSON.stringify(res), 21600);
  return saida(res);
}

function saida(objeto) { return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON); }
`;
}
