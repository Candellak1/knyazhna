const { chromium } = require('playwright');
// Снимки ключевых состояний (статичный режим) и картинка для превью ссылки
const path = require('path');
const URL = process.argv[2] || 'http://localhost:8080/';
const OUT = path.join(__dirname, '..', 'docs', 'states') + path.sep;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read','clipboard-write'], reducedMotion: 'reduce' });
  const p = await ctx.newPage(); await p.goto(URL, { waitUntil: 'networkidle' });
  await p.screenshot({ path: OUT+'01-hero-initial.jpg', quality: 82 });
  await p.click('.gem-btn[data-pick=dance]'); await p.waitForTimeout(400);
  await p.screenshot({ path: OUT+'02-hero-gem-selected.jpg', quality: 82 });
  await p.click('#hero-cta'); await p.waitForTimeout(300);
  const req = await p.$('#builder');
  await p.click('.checks label:has(input[value=schedule])'); await p.waitForTimeout(400);
  await req.screenshot({ path: OUT+'03-request-selected.jpg', quality: 82 });
  await p.click('#copy'); await p.waitForTimeout(300);
  await req.screenshot({ path: OUT+'04-request-copied.jpg', quality: 82 });
  await p.click('#age-list label:has(input[value=adult])'); await p.waitForTimeout(400);
  await req.screenshot({ path: OUT+'05-request-empty.jpg', quality: 82 });
  await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('x')); document.execCommand = () => false; });
  await p.click('#copy'); await p.waitForTimeout(300);
  await req.screenshot({ path: OUT+'06-request-copy-error.jpg', quality: 82 });
  await ctx.close();
  const m = await b.newPage({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 });
  await m.goto(URL, { waitUntil: 'networkidle' }); await m.waitForTimeout(1800);
  await m.screenshot({ path: OUT+'07-mobile-360.jpg', quality: 80 });
  // og 1200x630
  const og = await b.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
  await og.goto(URL, { waitUntil: 'networkidle' });
  await og.addStyleTag({ content: '.header,.hero-strip,.actions,.lede,.gem-picker,.crown-caption{display:none!important}.hero{min-height:630px;padding-top:70px}.hero h1{font-size:7.4rem}' });
  await og.waitForTimeout(300);
  await og.screenshot({ path: path.join(__dirname, '..', 'assets', 'og.jpg'), quality: 85 });
  await b.close();
})();
