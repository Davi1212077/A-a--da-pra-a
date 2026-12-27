/* Funções pequenas usadas por toda a loja. */
const buscar = (seletor, dentro = document) => dentro.querySelector(seletor);
const buscarTodos = (seletor, dentro = document) => [...dentro.querySelectorAll(seletor)];
const areaPrincipal = buscar("#app");
const copiarProfundo = (objeto) => JSON.parse(JSON.stringify(objeto));
// Dados guardados só neste aparelho (sacola, favoritos, dados do cliente...).
const ler = (chave, padrao) => { try { const v = localStorage.getItem("acai." + chave); return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; } };
const gravar = (chave, valor) => { try { localStorage.setItem("acai." + chave, JSON.stringify(valor)); return true; } catch (e) { return false; } };
const apagar = (chave) => { try { localStorage.removeItem("acai." + chave); } catch (e) { /* sem armazenamento */ } };
const formatarReais = (centavos) => "R$ " + (centavos / 100).toFixed(2).replace(".", ",");
const escapar = (texto) => String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const paraCentavos = (v) => Math.max(0, Math.round(parseFloat(String(v).replace(",", ".")) * 100) || 0);
const animacao = window.gsap;
const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
const anima = !!animacao && !calmo;
if (animacao && window.ScrollTrigger) animacao.registerPlugin(ScrollTrigger);
