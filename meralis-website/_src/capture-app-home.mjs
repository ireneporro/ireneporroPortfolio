// Captures _src/app-home.html to img/app-home.png (615x1296 CSS px at 2x). Run: node _src/capture-app-home.mjs
import { createRequire } from "module";
import { fileURLToPath } from "url";
import path from "path";
const require = createRequire("/Users/ireneporro/.npm/_npx/f0a362733743bae2/node_modules/");
const { chromium } = require("playwright");
const here = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 615, height: 1296 }, deviceScaleFactor: 2 });
await page.goto("file://" + path.join(here, "app-home.html"));
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: path.join(here, "..", "img", "app-home.png"), omitBackground: true });
await browser.close();
