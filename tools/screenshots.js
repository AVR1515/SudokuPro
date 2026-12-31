/* Genera las capturas de docs/screenshots (usa datos de ejemplo para estadísticas) */
const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
const root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'screenshots');
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/json' };
const srv = http.createServer((q, r) => { let f = path.join(root, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[f.split('.').pop()] || 'text/plain' }); r.end(d); }); });
const sample = () => {
  const S = __sudoku.S, now = Date.now(), diffs = ['easy', 'medium', 'hard', 'expert'];
  S.history = []; for (let i = 0; i < 70; i++) { const ts = now - (i * 0.9 + Math.random()) * 864e5; const d = new Date(ts);
    const dk = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    S.history.push({ d: dk, ts, diff: diffs[i % 4], variant: i % 7 === 0 ? 'diagonal' : 'classic', mode: 'normal', t: 200 + ((i * 53) % 400) + (i % 4) * 150 - i, mist: i % 3 === 0 ? 1 : 0, hints: i % 5 === 0 ? 1 : 0, score: 1500, daily: i % 6 === 0, res: 'W' }); }
  S.history.reverse(); S.wins = 70; S.best = 20220; S.streak = { last: S.history[S.history.length - 1].d, n: 9, best: 14 };
  S.errs = { 1: 3, 2: 5, 3: 2, 4: 7, 5: 12, 6: 4, 7: 9, 8: 6, 9: 3 }; S.tech = { xwing: 1, 'naked-pair': 2 }; S.marathons = 1; S.practiceDone = 2;
  S.daily = { [S.history[S.history.length - 1].d]: { t: 300, score: 1000 } };
  S.ach = {}; ['first', 'w10', 'w50', 'clean1', 'str3', 'str7', 'hard', 'expert', 'daily7', 'learn', 'marathon', 'practice'].forEach((k) => { S.ach[k] = '2026-12-01'; });
  S.replays = [{ ts: now, diff: 'hard', variant: 'classic', t: 412, p: '0'.repeat(81), s: '1'.repeat(81), log: [] }];
};
(async () => {
  await new Promise((r) => srv.listen(8126, r)); const url = 'http://localhost:8126/', b = await chromium.launch(), errs = [];
  const mk = async (w, h, dsf, mobile) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, isMobile: !!mobile, hasTouch: !!mobile });
    const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(url); await p.waitForTimeout(250); await p.evaluate(() => { __sudoku.S.onboarded = true; document.querySelector('#modal').classList.add('hidden'); }); return p; };
  const play = async (p, variant, diff, mode, fill = 18) => {
    await p.evaluate(([v, m]) => { __sudoku.S.prefs.variant = v; __sudoku.S.prefs.mode = m; }, [variant, mode || 'normal']);
    await p.click('#btnNew'); await p.click(`[data-lv=${diff}]`); await p.waitForTimeout(500);
    await p.evaluate((f) => { const g = __sudoku.G; const e = g.v.map((v, i) => v ? -1 : i).filter((i) => i >= 0); e.slice(0, f).forEach((i) => { g.sel = i; __sudoku.input(g.s[i]); }); g.sel = e[f + 4]; __sudoku.render(); }, fill);
    await p.waitForTimeout(900); };
  // ----- Primera vez: bienvenida, prueba de nivel y niveles bloqueados (móvil, sin datos) -----
  {
    const fresh = async () => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      const q = await c.newPage(); q.on('pageerror', (e) => errs.push(e.message)); await q.goto(url); await q.waitForTimeout(400); return q; };
    const fill = (q, keep) => q.evaluate((k) => { const g = __sudoku.G; const e = g.v.map((v, i) => v ? -1 : i).filter((i) => i >= 0); e.slice(0, e.length - k).forEach((i) => { g.sel = i; __sudoku.input(g.s[i]); }); g.sel = e[e.length - 1]; __sudoku.render(); }, keep || 0);
    let q = await fresh(); await q.screenshot({ path: out + '/25-bienvenida-movil.png' });
    await q.click('#wTest'); await q.waitForTimeout(150); await q.screenshot({ path: out + '/26-prueba-intro-movil.png' });
    await q.click('#pGo'); await q.waitForTimeout(700); await fill(q, 3); await q.waitForTimeout(400); await q.screenshot({ path: out + '/27-prueba-ronda-movil.png' });
    await fill(q, 0); await q.waitForTimeout(400); await q.screenshot({ path: out + '/28-prueba-ronda-superada-movil.png' });
    await q.click('#pNext'); await q.waitForTimeout(700); await q.evaluate(() => { __sudoku.G.t = 9999; }); await fill(q, 0); await q.waitForTimeout(400);
    await q.screenshot({ path: out + '/29-prueba-resultado-movil.png' });
    await q.context().close();
    q = await fresh(); await q.click('#wNew'); await q.waitForTimeout(150); await q.click('#btnNew'); await q.waitForTimeout(250);
    await q.screenshot({ path: out + '/30-niveles-bloqueados-movil.png' }); await q.context().close();
  }
  // ----- Tableta -----
  let p = await mk(1180, 820, 1.5);
  await p.evaluate(sample); await p.reload(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + '/01-inicio-tablet.png' });
  await p.click('#btnNew'); await p.waitForTimeout(200); await p.screenshot({ path: out + '/02-nuevo-juego.png' });
  await p.click('[data-lv=hard]'); await p.waitForTimeout(500);
  await p.evaluate(() => { const g = __sudoku.G; const e = g.v.map((v, i) => v ? -1 : i).filter((i) => i >= 0); e.slice(0, 25).forEach((i) => { g.sel = i; __sudoku.input(g.s[i]); }); g.hints = 9; __sudoku.hint(); });
  await p.waitForTimeout(900); await p.screenshot({ path: out + '/03-juego-tablet-pista.png' });
  await p.evaluate(() => { __sudoku.applyHint(); const g = __sudoku.G; g.hints = 9; });
  await p.evaluate(() => document.querySelector('#hClose')?.click());
  await p.click('#btnGear'); await p.waitForTimeout(200); await p.screenshot({ path: out + '/04-menu-partida.png' }); await p.click('#mBack');
  await p.click('#btnPause'); await p.screenshot({ path: out + '/05-pausa.png' }); await p.click('#btnResume');
  await p.evaluate(() => { __sudoku.S.settings.themeMode = 'dark'; document.querySelector('#btnBack').click(); }); await p.evaluate(() => document.querySelector('#btnContinue').click()); await p.reload(); await p.waitForTimeout(300);
  await p.click('#btnContinue'); await p.waitForTimeout(400); await p.screenshot({ path: out + '/06-oscuro.png' });
  await p.evaluate(() => { __sudoku.S.settings.themeMode = 'light'; __sudoku.S.settings.palette = 'verde'; }); await p.reload(); await p.waitForTimeout(300);
  await play(p, 'diagonal', 'medium'); await p.screenshot({ path: out + '/07-variante-diagonal.png' });
  await p.click('#btnBack'); await play(p, 'mini', 'easy', 'timed', 10); await p.screenshot({ path: out + '/08-variante-mini-contrarreloj.png' });
  await p.evaluate(() => { __sudoku.S.settings.palette = 'azul'; }); await p.reload(); await p.waitForTimeout(300);
  await p.click('[data-tab=daily]'); await p.waitForTimeout(150); await p.screenshot({ path: out + '/09-retos-diarios.png' });
  await p.click('[data-tab=me]'); await p.waitForTimeout(200); await p.screenshot({ path: out + '/10-estadisticas-resumen.png', fullPage: false });
  await p.click('#meTabs .chip:has-text("Gráficas")'); await p.waitForTimeout(200); await p.screenshot({ path: out + '/11-estadisticas-graficas.png' });
  await p.click('#meTabs .chip:has-text("Logros")'); await p.waitForTimeout(200); await p.screenshot({ path: out + '/12-logros-metas.png' });
  await p.click('#meTabs .chip:has-text("Ajustes")'); await p.waitForTimeout(200); await p.screenshot({ path: out + '/13-ajustes.png' });
  await p.evaluate(() => __sudoku.startPractice('xwing')); await p.waitForTimeout(1800); await p.evaluate(() => { __sudoku.G.hints = 99; __sudoku.hint(); }); await p.waitForTimeout(500);
  await p.screenshot({ path: out + '/14-practica-xwing.png' });
  await p.evaluate(() => { __sudoku.applyHint(); const g = __sudoku.G; g.v = g.s.slice(); g.v[g.p.findIndex((x) => !x)] = 0; g.sel = g.p.findIndex((x) => !x); __sudoku.input(g.s[g.sel]); }); await p.waitForTimeout(600);
  await p.screenshot({ path: out + '/15-victoria.png' });
  // ----- Móvil -----
  p = await mk(390, 844, 2, true);
  await p.evaluate(sample); await p.reload(); await p.waitForTimeout(300); await p.screenshot({ path: out + '/16-inicio-movil.png' });
  await play(p, 'classic', 'hard', 'normal', 16); await p.screenshot({ path: out + '/17-juego-movil.png' });
  await p.evaluate(() => { const g = __sudoku.G; g.hints = 9; __sudoku.hint(); }); await p.waitForTimeout(500); await p.screenshot({ path: out + '/18-pista-movil.png' });
  await p.evaluate(() => { __sudoku.S.settings.themeMode = 'dark'; }); await p.reload(); await p.waitForTimeout(300); await p.click('#btnContinue'); await p.waitForTimeout(500);
  await p.screenshot({ path: out + '/19-juego-movil-oscuro.png' });
  await p.click('#btnBack'); await p.click('[data-tab=me]'); await p.click('#meTabs .chip:has-text("Gráficas")'); await p.waitForTimeout(200); await p.screenshot({ path: out + '/20-graficas-movil-oscuro.png' });
  console.log('errores JS:', errs); await b.close(); srv.close();
})();
