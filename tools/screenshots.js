const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
const root = path.join(__dirname, '..'); const out = path.join(root, 'docs', 'screenshots');
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let f = path.join(root, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[f.split('.').pop()] || 'text/plain' }); r.end(d); }); });
(async () => {
  await new Promise((r) => srv.listen(8123, r)); const url = 'http://localhost:8123/';
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1.5 });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(url); await p.waitForTimeout(400);
  await p.screenshot({ path: out + '/01-inicio-tablet.png' });
  await p.click('#btnNew'); await p.waitForTimeout(200);
  await p.screenshot({ path: out + '/02-nuevo-juego.png' });
  await p.click('[data-lv=medium]'); await p.waitForTimeout(500);
  // seleccionar celda vacía y escribir dígitos correctos / notas
  await p.evaluate(() => { const g = __sudoku.G; const e = g.v.map((v, i) => v ? -1 : i).filter((i) => i >= 0);
    // rellenar ~20 celdas correctamente
    e.slice(0, 22).forEach((i) => { g.sel = i; __sudoku.input(g.s[i]); });
    g.notes = true; e.slice(30, 36).forEach((i) => { g.sel = i; [1, 4, 7].forEach((d) => __sudoku.input(d)); });
    g.notes = false; g.sel = e[26]; __sudoku.input(g.s[e[26]] % 9 + 1); // error
    g.sel = e[24]; __sudoku.render(); });
  await p.waitForTimeout(900); await p.screenshot({ path: out + '/03-juego-tablet.png' });
  // pausa
  await p.click('#btnPause'); await p.screenshot({ path: out + '/04-pausa.png' }); await p.click('#btnResume');
  // ajustes
  await p.click('#btnGear'); await p.waitForTimeout(150); await p.screenshot({ path: out + '/05-ajustes.png' }); await p.click('#sClose');
  // modo oscuro
  await p.evaluate(() => { document.body.classList.add('dark'); }); await p.screenshot({ path: out + '/06-oscuro.png' });
  await p.click('#btnBack'); await p.screenshot({ path: out + '/12-inicio-oscuro.png' }); await p.click('#btnContinue'); await p.waitForTimeout(200);
  await p.evaluate(() => { document.body.classList.remove('dark'); });
  // victoria
  await p.evaluate(() => { const g = __sudoku.G; g.v = g.s.slice(); g.v[g.p.findIndex((x) => !x)] = 0; g.sel = g.p.findIndex((x) => !x); __sudoku.render(); __sudoku.input(g.s[g.sel]); });
  await p.waitForTimeout(700); await p.screenshot({ path: out + '/07-victoria.png' });
  await p.click('#mHome'); await p.click('[data-tab=daily]'); await p.waitForTimeout(150); await p.screenshot({ path: out + '/08-retos-diarios.png' });
  await p.click('[data-tab=me]'); await p.waitForTimeout(150); await p.screenshot({ path: out + '/09-yo.png' });
  // teléfono vertical
  const m = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const q = await m.newPage(); q.on('pageerror', (e) => errs.push(e.message)); await q.goto(url); await q.waitForTimeout(300);
  await q.screenshot({ path: out + '/10-inicio-telefono.png' });
  await q.click('#btnNew'); await q.click('[data-lv=hard]'); await q.waitForTimeout(500);
  await q.evaluate(() => { const g = __sudoku.G; const e = g.v.map((v, i) => v ? -1 : i).filter((i) => i >= 0); e.slice(0, 15).forEach((i) => { g.sel = i; __sudoku.input(g.s[i]); }); g.sel = e[20]; __sudoku.render(); });
  await q.waitForTimeout(900); await q.screenshot({ path: out + '/11-juego-telefono.png' });
  // PWA: SW + offline
  await p.goto(url); await p.waitForTimeout(800);
  const sw = await p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()));
  await ctx.setOffline(true); await p.reload(); const offOk = await p.locator('.logo').count();
  console.log('SW registrado:', sw, '| carga offline:', offOk === 1, '| errores JS:', errs);
  await b.close(); srv.close();
})();
