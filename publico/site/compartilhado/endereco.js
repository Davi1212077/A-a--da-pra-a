/* Regras do endereço de entrega: CEP, bairro/setor/loteamento, rua, número e referência. */
(function (raiz) {
  "use strict";

  const soDigitos = function (texto) { return String(texto == null ? "" : texto).replace(/\D/g, ""); };
  const cepValido = function (cep) { return soDigitos(cep).length === 8; };
  function formatarCep(cep) {
    const d = soDigitos(cep).slice(0, 8);
    return d.length > 5 ? d.slice(0, 5) + "-" + d.slice(5) : d;
  }
  // Minúsculas, sem acento e sem espaço sobrando, para comparar nomes de bairro.
  function semAcento(texto) {
    return String(texto == null ? "" : texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  }
  // Procura na lista de bairros atendidos o que tem o mesmo nome (ignora acento e maiúscula).
  function acharBairro(lista, nome) {
    const alvo = semAcento(nome);
    if (!alvo) return null;
    return (lista || []).filter(function (b) { return semAcento(b.nome) === alvo; })[0] || null;
  }

  // Confere os campos. Devolve a mensagem de erro, ou "" se estiver tudo certo.
  function validarEndereco(e) {
    if (!cepValido(e.cep)) return "Informe o CEP com 8 números.";
    if (String(e.bairro || "").trim().length < 2) return "Informe o bairro, setor ou loteamento.";
    if (String(e.rua || "").trim().length < 3) return "Informe a rua.";
    if (!e.semNumero && !String(e.numero || "").trim()) return "Informe o número ou marque \"sem número\".";
    return "";
  }

  // Texto de uma linha para mapa e mensagem: "Rua X, 10, Setor Y, Cidade, 77000-000".
  function textoEndereco(e) {
    const numero = e.semNumero ? "sem número" : String(e.numero || "").trim();
    return [String(e.rua || "").trim(), numero, String(e.bairro || "").trim(), String(e.cidade || "").trim(),
      e.cep ? formatarCep(e.cep) : ""].filter(String).join(", ");
  }

  const regras = { soDigitos: soDigitos, cepValido: cepValido, formatarCep: formatarCep, semAcento: semAcento,
    acharBairro: acharBairro, validarEndereco: validarEndereco, textoEndereco: textoEndereco };
  if (typeof module !== "undefined" && module.exports) module.exports = regras;
  else Object.assign(raiz, regras);
})(typeof globalThis !== "undefined" ? globalThis : this);
