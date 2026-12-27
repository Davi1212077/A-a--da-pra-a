/* Prepara a pasta do app Android: copia o site para apps/<app>/www e liga o endereço do servidor.
   Uso: node ferramentas/preparar-app.js cliente|dono
   Endereços (opcionais): variáveis de ambiente URL_LOJA e URL_PAINEL, por exemplo https://acai-da-praca.NOME.workers.dev */
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";

const app = process.argv[2];
const APPS = {
  cliente: { origem: "publico/site", nome: "Açaí da Praça", id: "br.com.acaidapraca.cliente", url: process.env.URL_LOJA || "" },
  dono: { origem: "painel/site", nome: "Açaí da Praça Dono", id: "br.com.acaidapraca.dono", url: process.env.URL_PAINEL || "" },
};
if (!APPS[app]) { console.error("Use: node ferramentas/preparar-app.js cliente|dono"); process.exit(1); }
const { origem, nome, id, url } = APPS[app];
if (url && !/^https:\/\/[\w.-]+(\/)?$/.test(url)) { console.error("O endereço precisa começar com https:// e não ter nada depois do domínio: " + url); process.exit(1); }

const pasta = `apps/${app}`, www = `${pasta}/www`;
rmSync(www, { recursive: true, force: true }); mkdirSync(www, { recursive: true });
cpSync(origem, www, { recursive: true });
rmSync(`${www}/_headers`, { force: true });

let html = readFileSync(`${www}/index.html`, "utf8");
if (app === "cliente") {
  writeFileSync(`${www}/js/config-app.js`, `window.URL_DO_SERVIDOR = ${JSON.stringify(url)};\n`);
  cpSync("apps/comum/api-base.js", `${www}/js/api-base.js`);
  html = html.replace(/<script src="/, '<script src="js/config-app.js"></script>\n<script src="js/api-base.js"></script>\n<script src="');
  writeFileSync(`${www}/index.html`, html);
}

const config = {
  appId: id, appName: nome, webDir: "www",
  server: { androidScheme: "https", ...(app === "dono" && url ? { url } : {}) },
  plugins: { CapacitorHttp: { enabled: app === "cliente" } },
};
writeFileSync(`${pasta}/capacitor.config.json`, JSON.stringify(config, null, 2) + "\n");
console.log(`App ${app} pronto em ${www}` + (url ? ` (servidor: ${url})` : " (sem endereço de servidor: as telas abrem, mas nada carrega)"));
