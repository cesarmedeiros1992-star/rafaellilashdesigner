// Gera os PNGs do PWA a partir de public/icons/icon.svg (requer Playwright/Chromium).
// Uso: node scripts/gen-icons.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { readFileSync } from "node:fs";
const svg = readFileSync(new URL("../public/icons/icon.svg", import.meta.url), "utf8");
const b64 = Buffer.from(svg).toString("base64");
const browser = await chromium.launch();
const out = [["icon-192.png", 192, false], ["icon-512.png", 512, false], ["icon-maskable-512.png", 512, true], ["apple-touch-icon.png", 180, true]];
for (const [name, size, full] of out) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  // maskable/apple: fundo cheio e conteúdo na zona segura (80%)
  const html = full
    ? `<body style="margin:0;background:#F3E7E1;display:grid;place-items:center;height:100vh"><img src="data:image/svg+xml;base64,${b64}" style="width:80%;height:80%"></body>`
    : `<body style="margin:0;background:transparent"><img src="data:image/svg+xml;base64,${b64}" style="width:100%;height:100%;display:block"></body>`;
  await page.setContent(html);
  await page.screenshot({ path: new URL(`../public/icons/${name}`, import.meta.url).pathname, omitBackground: !full });
  await page.close();
}
await browser.close();
console.log("ícones gerados");
