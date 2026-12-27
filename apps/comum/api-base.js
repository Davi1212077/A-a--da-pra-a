/* Só para o app do cliente: manda as chamadas "/api/..." e as fotos "/fotos/..." para o endereço do servidor da loja. */
(function () {
  var base = String(window.URL_DO_SERVIDOR || "").replace(/\/$/, "");
  if (!base) return;
  var original = window.fetch.bind(window);
  window.fetch = function (url, opcoes) {
    var cabeca = typeof url === "string" && url.charAt(0) === "/";
    return original(cabeca ? base + url : url, opcoes).then(function (r) {
      if (!cabeca) return r;
      return r.text().then(function (t) {
        // As fotos chegam como "/fotos/...". No app elas precisam apontar para o servidor.
        return new Response(t.split('"/fotos/').join('"' + base + '/fotos/'), { status: r.status, headers: r.headers });
      });
    });
  };
})();
