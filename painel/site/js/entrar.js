/* Tela de entrada: criar a senha (primeira vez) ou entrar. */
function telaEntrada(estado) {
  const nova = !estado.senhaCriada;
  areaPrincipal.innerHTML = `<section class="cartao">
    <h2>${nova ? "Crie a senha do painel" : "Entrar no painel"}</h2>
    <p class="suave" style="margin-top:6px">${nova ? "Use 10 letras ou mais, misturando letras e números. Anote em um lugar seguro e não conte para ninguém." : "Digite a senha do dono."}</p>
    ${estado.access ? "" : '<p class="aviso" style="margin-top:12px">A proteção do Cloudflare Access ainda não está ligada. Siga o passo 1 da aba Conexões assim que entrar.</p>'}
    <form id="form-entrada" class="form" autocomplete="on">
      <label class="campo cheio">Senha<input id="senha" name="senha" type="password" autocomplete="${nova ? "new-password" : "current-password"}" required></label>
      ${nova ? '<label class="campo cheio">Repita a senha<input id="senha2" type="password" autocomplete="new-password" required></label>' : ""}
      <p class="erro cheio" id="erro-entrada" role="alert"></p>
      <button class="btn cheio" type="submit">${nova ? "Criar senha e entrar" : "Entrar"}</button>
    </form></section>`;
  buscar("#form-entrada").onsubmit = async (e) => {
    e.preventDefault();
    const senha = buscar("#senha").value, falha = buscar("#erro-entrada");
    if (nova && senha !== buscar("#senha2").value) { falha.textContent = "As duas senhas precisam ser iguais."; return; }
    try { await chamarServidor(nova ? "senha/criar" : "entrar", { corpo: { senha } }); iniciarPainel(); }
    catch (x) { falha.textContent = x.message; }
  };
  buscar("#senha").focus();
}
