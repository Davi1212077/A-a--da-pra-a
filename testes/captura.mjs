import { createRequire } from "node:module";
import { iniciar } from "./servidor-local.js";
const { chromium } = createRequire(import.meta.url)("playwright");
const srv = await iniciar(); const nav = await chromium.launch();
for (const [n, w, h] of [["m", 390, 844], ["d", 1200, 900]]) {
  const p = await (await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage();
  await p.route(/^https?:\/\/(?!127|localhost)/, (r) => r.abort());
  await p.goto(srv.loja); await p.waitForSelector("[data-recipiente]"); await p.waitForTimeout(500);
  await p.screenshot({ path: `/tmp/home-${n}.png`, fullPage: true });
}
await nav.close(); srv.parar();
