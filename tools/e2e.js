const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
const root = path.join(__dirname, '..');
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/json' };
const srv = http.createServer((q, r) => { let f = path.join(root, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[f.split('.').pop()] || 'text/plain' }); r.end(d); }); });
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLA') + ' ' + m); if (!c) fails++; };
(async () => {
  await new Promise((r) => srv.listen(8125, r)); const url = 'http://localhost:8125/';
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(url); await p.waitForTimeout(300);
  const start = async (variant, mode, diff) => {
    await p.evaluate(([v, m]) => { const S = __sudoku.S; S.prefs.variant = v; S.prefs.mode = m; }, [variant, mode]);
    await p.click('#btnNew'); await p.click(`[data-lv=${diff}]`); await p.waitForTimeout(450);
  };
  // 1) Variantes
  for (const v of ['classic', 'diagonal', 'mini']) {
    await start(v, 'normal', 'medium');
    const n = await p.evaluate(() => document.querySelectorAll('.cell').length), np = await p.evaluate(() => document.querySelectorAll('.num').length);
    ok(n === (v === 'mini' ? 36 : 81) && np === (v === 'mini' ? 6 : 9), `variante ${v}: ${n} celdas, ${np} teclas`);
    if (v === 'diagonal') ok(await p.evaluate(() => document.querySelectorAll('.cell.dg').length) === 17, 'diagonal marcada (17 celdas)');
    await p.click('#btnBack');
  }
  // 2) Pistas que enseñan: aplicar hasta resolver (classic expert)
  await start('classic', 'normal', 'expert');
  let techs = new Set(), steps = 0;
  for (; steps < 400; steps++) {
    const done = await p.evaluate(() => __sudoku.G.over); if (done) break;
    await p.evaluate(() => { __sudoku.G.hints = 99; __sudoku.hint(); });
    const t = await p.evaluate(() => document.querySelector('#hintbox .ht')?.textContent || ''); techs.add(t);
    const txt = await p.evaluate(() => document.querySelector('#hintbox p')?.textContent || '');
    if (!txt) { ok(false, 'caja de pista vacía'); break; }
    await p.evaluate(() => __sudoku.applyHint());
    if (await p.evaluate(() => !!document.querySelector('#modal:not(.hidden) #mNew'))) break;
  }
  ok(await p.evaluate(() => __sudoku.G.over), `resuelto solo con pistas en ${steps} pasos (${[...techs].length} tipos: ${[...techs].map((x) => x.replace('💡 ', '').split(' (')[0]).join(', ')})`);
  ok(await p.evaluate(() => __sudoku.S.history.length === 1 && __sudoku.S.history[0].hints > 0), 'historial registra victoria con pistas');
  await p.screenshot({ path: '/tmp/claude-0/s/234522846653/scratchpad/win.png' });
  // repetición
  await p.click('#mReplay'); await p.waitForTimeout(600);
  ok(await p.evaluate(() => document.querySelectorAll('#rp .rc').length === 81), 'repetición muestra tablero');
  await p.click('[data-close]'); await p.click('#mHome').catch(() => {});
  await p.evaluate(() => document.querySelector('#modal').classList.add('hidden'));
  // 3) Modos
  await p.evaluate(() => { document.querySelector('#btnBack') && 0; });
  await p.evaluate(() => document.querySelector('[data-tab=home]').click());
  await start('mini', 'timed', 'easy');
  ok(await p.evaluate(() => __sudoku.G.limitSec === 360 && /⏱/.test(document.querySelector('#clock').textContent)), 'contrarreloj con cuenta atrás');
  await p.evaluate(() => { __sudoku.G.t = __sudoku.G.limitSec - 1; });
  await p.waitForTimeout(2200);
  ok(await p.evaluate(() => /Se acabó el tiempo/.test(document.querySelector('#sheet').textContent)), 'fin por tiempo');
  await p.click('#mHome'); 
  await start('classic', 'flawless', 'easy');
  await p.evaluate(() => { const g = __sudoku.G; const i = g.v.findIndex((x) => !x); g.sel = i; __sudoku.input(g.s[i] % 9 + 1); });
  ok(await p.evaluate(() => /Demasiados errores/.test(document.querySelector('#sheet').textContent) && !document.querySelector('#mCont')), 'sin errores: 1 fallo y pierdes (sin continuar)');
  await p.click('#mHome');
  await start('mini', 'marathon', 'easy');
  for (let k = 1; k <= 5; k++) {
    await p.evaluate(() => { const g = __sudoku.G; g.v = g.s.slice(); g.v[g.p.findIndex((x) => !x)] = 0; g.sel = g.p.findIndex((x) => !x); __sudoku.input(g.s[g.sel]); });
    await p.waitForTimeout(300);
    if (k < 5) { ok(await p.evaluate((k) => new RegExp(`Puzzle ${k}/5`).test(document.querySelector('#sheet').textContent), k), `maratón ${k}/5`); await p.click('#mNext'); await p.waitForTimeout(500); }
  }
  ok(await p.evaluate(() => __sudoku.S.marathons === 1), 'maratón completado');
  await p.click('#mHome');
  // 4) Práctica
  for (const t of ['naked-pair', 'pointing', 'claiming', 'hidden-pair', 'xwing']) {
    await p.evaluate((t) => __sudoku.startPractice(t), t); await p.waitForTimeout(1500);
    const g = await p.evaluate(() => ({ pr: __sudoku.G.practice, ok: document.querySelector('#modal').classList.contains('hidden') }));
    await p.evaluate(() => { __sudoku.G.hints = 99; __sudoku.hint(); });
    const tech = await p.evaluate(() => document.querySelector('#hintbox .ht')?.textContent);
    ok(g.pr === t && /💡/.test(tech), `práctica ${t} → pista: ${tech}`);
    await p.click('#btnBack');
  }
  // 5) Importar y enlace
  const puz = '530070000600195000098000060800060003400803001700020006060000280000419005000080079';
  ok(await p.evaluate((x) => __sudoku.startImported(x, 'classic') === '', puz), 'importar puzzle válido');
  await p.click('#btnBack');
  ok(await p.evaluate(() => __sudoku.startImported('1'.repeat(81), 'classic') !== ''), 'rechaza puzzle inválido');
  await p.goto('about:blank'); await p.goto(url + '#p=' + puz + '&v=classic'); await p.waitForTimeout(600);
  ok(await p.evaluate(() => !!__sudoku.G && __sudoku.G.imported), 'abre puzzle desde enlace #p=');
  // 6) Pestaña Yo
  await p.click('#btnBack'); await p.click('[data-tab=me]');
  for (const sub of ['Resumen', 'Gráficas', 'Logros', 'Ajustes']) { await p.click(`#meTabs .chip:text("${sub}")`); await p.waitForTimeout(100); }
  await p.click('#meTabs .chip:text("Resumen")');
  ok(await p.evaluate(() => document.querySelectorAll('.tile').length > 0 && /Victorias/.test(document.body.textContent)), 'resumen de estadísticas');
  await p.screenshot({ path: '/tmp/claude-0/s/234522846653/scratchpad/me.png' });
  await p.click('#meTabs .chip:text("Logros")'); ok(await p.evaluate(() => document.querySelectorAll('.ach.on').length >= 2), 'logros desbloqueados: ' + await p.evaluate(() => document.querySelectorAll('.ach.on').length));
  // backup
  const code = await p.evaluate(async () => { document.querySelector('#meTabs .chip:last-child').click(); document.querySelector('#dCopy').click(); await new Promise((r) => setTimeout(r, 300)); return navigator.clipboard.readText(); });
  ok(/^SP1:/.test(code), 'código de copia generado (' + code.length + ' car.)');
  await p.evaluate(() => { __sudoku.S.wins = 0; });
  await p.click('#dImp'); await p.fill('#impCode', code); await p.click('#impGo2'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => __sudoku.S.wins >= 6), 'importar código restaura progreso (wins=' + await p.evaluate(() => __sudoku.S.wins) + ')');
  // temas y ajustes
  await p.evaluate(() => { const S = __sudoku.S; S.settings.palette = 'verde'; S.settings.themeMode = 'dark'; S.settings.hc = true; S.settings.cb = true; S.settings.bigDigits = true; S.settings.quick = true; });
  await p.reload(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.body.classList.contains('dark')), 'tema oscuro persistente');
  await p.screenshot({ path: '/tmp/claude-0/s/234522846653/scratchpad/dark.png' });
  console.log('Errores JS:', errs); fails += errs.length ? 1 : 0;
  await b.close(); srv.close(); process.exit(fails ? 1 : 0);
})();
