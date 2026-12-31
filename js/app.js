/* SudokuPro – lógica de la aplicación */
(function () {
  'use strict';
  const GEN = window.SudokuGen;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const LV = GEN.LEVELS;
  const LV_KEYS = Object.keys(LV);
  const BASE_PTS = { easy: 30, medium: 60, hard: 100, expert: 150, master: 200 };
  const LV_DESC = { easy: 'Para empezar', medium: 'Un poco de reto', hard: 'Piénsalo bien', expert: 'Solo para valientes', master: 'El máximo desafío' };

  /* ---------- Almacenamiento ---------- */
  const KEY = 'sudokupro.v1';
  const defaults = () => ({
    settings: { hlUnits: true, hlSame: true, showErr: true, autoNotes: true, limit: true, unlimitedHints: false, dark: false, timer: true },
    stats: {}, daily: {}, best: 0, wins: 0, streak: { last: '', n: 0 }, game: null,
  });
  let S;
  try { S = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || '{}')); S.settings = Object.assign(defaults().settings, S.settings); }
  catch (e) { S = defaults(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

  /* ---------- Utilidades ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (t) => (t >= 3600 ? Math.floor(t / 3600) + ':' : '') + pad(Math.floor(t / 60) % 60) + ':' + pad(t % 60);
  const dkey = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const MONTHS = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const MON3 = ['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];
  const dayLabel = (k) => { const [y, m, d] = k.split('-').map(Number); return d + ' ' + MON3[m - 1]; };
  const DAILY_LV = ['expert', 'easy', 'medium', 'hard', 'medium', 'hard', 'expert']; // domingo..sábado
  const dailyLevel = (k) => { const [y, m, d] = k.split('-').map(Number); return DAILY_LV[new Date(y, m - 1, d).getDay()]; };
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hidden'), 1800);
  }

  /* ---------- Estado de partida ---------- */
  let G = null;           // partida actual
  let hist = [];          // historial para deshacer
  let cells = [];
  let tab = 'home';

  const filledCount = () => { let n = 0; for (let i = 0; i < 81; i++) if (!G.p[i] && G.v[i] === G.s[i]) n++; return n; };
  const emptyTotal = () => { let n = 0; for (let i = 0; i < 81; i++) if (!G.p[i]) n++; return n; };

  /* ---------- Pantallas ---------- */
  function show(name) {
    tab = name;
    document.body.classList.toggle('ingame', name === 'game');
    ['home', 'game', 'daily', 'me'].forEach((s) => $('#' + s).classList.toggle('hidden', s !== name));
    $('#tabs').classList.toggle('hidden', name === 'game');
    $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    if (name === 'home') renderHome();
    if (name === 'daily') renderDaily();
    if (name === 'me') renderMe();
    if (name === 'game') { layout(); render(); }
  }

  function renderHome() {
    $('#dailyTitle').textContent = dayLabel(dkey());
    $('#streakN').textContent = streakNow();
    $('.streak').classList.toggle('on', streakNow() > 0);
    $('#bestScore').textContent = S.best.toLocaleString('es');
    $('#winsTitle').textContent = S.wins;
    const g = S.game;
    $('#btnContinue').disabled = !g || g.over;
    $('#contTitle').textContent = g && !g.over ? (g.daily ? 'Reto ' + dayLabel(g.daily) : LV[g.diff].label) + ' · ' + fmt(g.t) : 'Ninguna';
  }
  function streakNow() {
    const s = S.streak; if (!s.last) return 0;
    const y = new Date(); y.setDate(y.getDate() - 1);
    return s.last === dkey() || s.last === dkey(y) ? s.n : 0;
  }

  /* ---------- Generación / inicio ---------- */
  function startGame(diff, seed, daily) {
    openSheet('<h2>Generando…</h2><p>Creando un mapa único para ti</p>');
    setTimeout(() => {
      const p = GEN.generate(diff, seed, 3000);
      closeSheet();
      G = {
        diff, daily: daily || null, p: Array.from(p.puzzle), s: Array.from(p.solution), v: Array.from(p.puzzle),
        n: new Array(81).fill(0), sel: -1, mist: 0, score: 0, t: 0, hints: 3, notes: false, paused: false, over: false,
      };
      hist = [];
      S.game = G; save();
      $('#lblDate').textContent = daily ? 'Reto' : 'Fecha';
      show('game');
    }, 30);
  }
  function resume() {
    if (!S.game || S.game.over) return;
    G = S.game; hist = []; G.paused = false;
    $('#lblDate').textContent = G.daily ? 'Reto' : 'Fecha';
    show('game');
  }
  function hasProgress() { return G && S.game === G && !G.over && (G.t > 5 || G.v.some((x, i) => x !== G.p[i])); }
  function askNew() {
    const pick = () => {
      openSheet('<h2>Nuevo juego</h2><p>Elige la dificultad</p>' +
        LV_KEYS.map((k) => `<button class="lv" data-lv="${k}">${LV[k].label}<small>${LV_DESC[k]}</small></button>`).join('') +
        '<button class="btn alt" data-close>Cancelar</button>');
      $$('.lv', $('#sheet')).forEach((b) => b.onclick = () => startGame(b.dataset.lv));
    };
    pick();
  }

  /* ---------- Tablero ---------- */
  function buildBoard() {
    const b = $('#board'); b.innerHTML = ''; cells = [];
    for (let i = 0; i < 81; i++) {
      const c = document.createElement('div');
      c.className = 'cell' + (i % 9 % 3 === 2 && i % 9 !== 8 ? ' cr' : '') + (((i / 9) | 0) % 3 === 2 && i < 72 ? ' rb' : '');
      c.setAttribute('role', 'gridcell');
      c.innerHTML = '<span class="v"></span><div class="n"></div>';
      c.onpointerdown = (e) => { e.preventDefault(); if (G && !G.paused) { G.sel = i; render(); } };
      b.appendChild(c); cells.push(c);
    }
    const np = $('#numpad'); np.innerHTML = '';
    for (let d = 1; d <= 9; d++) {
      const bt = document.createElement('button');
      bt.className = 'num'; bt.dataset.d = d; bt.innerHTML = d + '<small></small>';
      bt.onpointerdown = (e) => { e.preventDefault(); input(d); };
      np.appendChild(bt);
    }
  }

  function render() {
    if (!G) return;
    const st = S.settings, sel = G.sel, sv = sel >= 0 ? G.v[sel] : 0;
    const sr = (sel / 9) | 0, sc = sel % 9, sb = GEN.BOX(sel);
    const counts = new Array(10).fill(0);
    for (let i = 0; i < 81; i++) if (G.v[i] && G.v[i] === G.s[i]) counts[G.v[i]]++;
    for (let i = 0; i < 81; i++) {
      const el = cells[i], v = G.v[i];
      let cls = el.className.replace(/ ?\b(given|peer|same|sel|err)\b/g, '');
      if (G.p[i]) cls += ' given';
      if (sel >= 0) {
        if (i === sel) cls += ' sel';
        else if (sv && v === sv && st.hlSame) cls += ' same';
        else if (st.hlUnits && ((i / 9 | 0) === sr || i % 9 === sc || GEN.BOX(i) === sb)) cls += ' peer';
      }
      if (v && v !== G.s[i] && st.showErr) cls += ' err';
      if (el.className !== cls) el.className = cls;
      const vs = el.firstChild, ns = el.lastChild;
      vs.textContent = v || '';
      if (!v && G.n[i]) {
        let h = '';
        for (let d = 1; d <= 9; d++) h += (G.n[i] & (1 << (d - 1))) ? `<i${sv === d && st.hlSame ? ' class="hl"' : ''}>${d}</i>` : '<i></i>';
        if (ns.innerHTML !== h) ns.innerHTML = h;
      } else if (ns.innerHTML) ns.innerHTML = '';
    }
    $$('.num').forEach((b) => {
      const d = +b.dataset.d; b.classList.toggle('done', counts[d] >= 9);
      b.lastChild.textContent = 9 - counts[d] < 9 && counts[d] < 9 ? 9 - counts[d] : '';
    });
    $('#progress').textContent = filledCount() + '/' + emptyTotal();
    $('#stScore').textContent = G.score.toLocaleString('es');
    $('#stMist').textContent = G.mist + (st.limit ? '/3' : '');
    $('#stDate').textContent = dayLabel(G.daily || dkey());
    $('#stBest').textContent = S.best.toLocaleString('es');
    $('#notesBadge').textContent = G.notes ? 'ON' : 'OFF';
    $('#notesBadge').classList.toggle('off', !G.notes);
    $('#tNotes').classList.toggle('active', G.notes);
    const hb = $('#hintBadge');
    hb.textContent = st.unlimitedHints ? '∞' : G.hints;
    $('#tHint').disabled = !st.unlimitedHints && G.hints <= 0;
    $('#tUndo').disabled = !hist.length;
    $('#clock').style.display = st.timer ? '' : 'none';
    $('#clock').textContent = fmt(G.t); $('#stTime').textContent = fmt(G.t);
    $('#pauseCover').classList.toggle('hidden', !G.paused);
    $('#btnPause use').setAttribute('href', G.paused ? '#i-play' : '#i-pause');
  }

  /* ---------- Acciones ---------- */
  function snap() { hist.push({ v: G.v.slice(), n: G.n.slice() }); if (hist.length > 200) hist.shift(); }

  function input(d) {
    if (!G || G.over || G.paused || G.sel < 0) return;
    const i = G.sel;
    if (G.p[i] || (G.v[i] && G.v[i] === G.s[i])) return;
    if (G.notes) {
      if (G.v[i]) return;
      snap(); G.n[i] ^= 1 << (d - 1);
    } else {
      if (G.v[i] === d) return;
      snap(); G.v[i] = d; G.n[i] = 0;
      if (d !== G.s[i]) {
        G.mist++; if (navigator.vibrate) navigator.vibrate(60);
        if (S.settings.limit && G.mist >= 3) { render(); save(); return gameOver(); }
      } else {
        G.score += BASE_PTS[G.diff];
        if (S.settings.autoNotes) for (const j of GEN.PEERS[i]) G.n[j] &= ~(1 << (d - 1));
        celebrateUnits(i);
        if (G.v.every((x, k) => x === G.s[k])) { render(); return win(); }
      }
    }
    render(); save();
  }

  function celebrateUnits(i) {
    const r = (i / 9) | 0, c = i % 9, b = GEN.BOX(i), idx = [];
    const done = (list) => list.every((k) => G.v[k] === G.s[k]);
    const row = [...Array(9)].map((_, k) => r * 9 + k), col = [...Array(9)].map((_, k) => k * 9 + c);
    const box = []; for (let k = 0; k < 81; k++) if (GEN.BOX(k) === b) box.push(k);
    for (const u of [row, col, box]) if (done(u)) { idx.push(...u); G.score += BASE_PTS[G.diff] * 2; }
    if (!idx.length) return;
    setTimeout(() => {
      idx.forEach((k, n) => { const el = cells[k]; el.style.animationDelay = (n % 9) * 35 + 'ms'; el.classList.add('pop'); });
      setTimeout(() => idx.forEach((k) => { cells[k].classList.remove('pop'); cells[k].style.animationDelay = ''; }), 900);
    }, 0);
  }

  function erase() {
    if (!G || G.over || G.paused || G.sel < 0) return;
    const i = G.sel;
    if (G.p[i] || (G.v[i] && G.v[i] === G.s[i]) || (!G.v[i] && !G.n[i])) return;
    snap(); G.v[i] = 0; G.n[i] = 0; render(); save();
  }
  function undo() {
    if (!G || G.over || G.paused || !hist.length) return;
    const h = hist.pop(); G.v = h.v; G.n = h.n; render(); save();
  }
  function hint() {
    if (!G || G.over || G.paused) return;
    if (!S.settings.unlimitedHints && G.hints <= 0) return toast('No te quedan pistas');
    let i = G.sel;
    if (i < 0 || G.v[i] === G.s[i]) {
      const open = []; for (let k = 0; k < 81; k++) if (G.v[k] !== G.s[k]) open.push(k);
      if (!open.length) return;
      i = open[(Math.random() * open.length) | 0]; G.sel = i;
    }
    snap(); const d = G.s[i];
    G.v[i] = d; G.n[i] = 0;
    if (S.settings.autoNotes) for (const j of GEN.PEERS[i]) G.n[j] &= ~(1 << (d - 1));
    if (!S.settings.unlimitedHints) G.hints--;
    celebrateUnits(i);
    if (G.v.every((x, k) => x === G.s[k])) { render(); return win(); }
    render(); save();
  }
  function togglePause(force) {
    if (!G || G.over) return;
    G.paused = force !== undefined ? force : !G.paused; render();
  }

  /* ---------- Fin de partida ---------- */
  function statFor(k) { return S.stats[k] || (S.stats[k] = { played: 0, won: 0, best: 0, total: 0 }); }
  function win() {
    G.over = true; G.paused = false;
    const mult = BASE_PTS[G.diff] * 10, bonus = Math.round(mult * Math.max(0.15, 1 - G.t / 1800)) - G.mist * Math.round(mult * 0.05);
    G.score += Math.max(0, bonus);
    const st = statFor(G.diff); st.played++; st.won++; st.total += G.t;
    if (!st.best || G.t < st.best) st.best = G.t;
    S.wins++;
    const newBest = G.score > S.best; if (newBest) S.best = G.score;
    const today = dkey(), y = new Date(); y.setDate(y.getDate() - 1);
    if (S.streak.last !== today) { S.streak.n = S.streak.last === dkey(y) ? S.streak.n + 1 : 1; S.streak.last = today; }
    if (G.daily) S.daily[G.daily] = { t: G.t, score: G.score };
    S.game = null; save(); render();
    confetti();
    openSheet(`<h2>🎉 ¡Completado!</h2><p>${G.daily ? 'Reto del ' + dayLabel(G.daily) : LV[G.diff].label}${newBest ? ' · ¡Nueva mejor puntuación!' : ''}</p>
      <div class="big">${G.score.toLocaleString('es')}</div>
      <div class="row"><div><b>${fmt(G.t)}</b>Tiempo</div><div><b>${G.mist}</b>Errores</div><div><b>${S.streak.n}</b>Racha</div></div>
      <button class="btn" id="mNew">Nuevo juego</button><button class="btn alt" id="mHome">Inicio</button>`);
    $('#mNew').onclick = () => { closeSheet(); askNew(); };
    $('#mHome').onclick = () => { closeSheet(); show('home'); };
  }
  function gameOver() {
    G.paused = true;
    const st = statFor(G.diff); st.played++;
    openSheet(`<h2>Demasiados errores</h2><p>Has cometido 3 errores. Sin anuncios ni pagos: puedes seguir intentándolo.</p>
      <button class="btn" id="mCont">Continuar (reiniciar errores)</button>
      <button class="btn alt" id="mNew">Nuevo juego</button><button class="btn alt" id="mHome">Inicio</button>`);
    $('#mCont').onclick = () => { st.played--; G.mist = 0; G.paused = false; closeSheet(); render(); save(); };
    $('#mNew').onclick = () => { G.over = true; S.game = null; save(); closeSheet(); askNew(); };
    $('#mHome').onclick = () => { G.over = true; S.game = null; save(); closeSheet(); show('home'); };
  }
  function confetti() {
    const cols = ['#2e86e8', '#f4b400', '#e55c6c', '#46d3b3', '#ff8a1f'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('div'); c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw'; c.style.background = cols[i % cols.length];
      c.style.animationDuration = 2 + Math.random() * 2.2 + 's'; c.style.animationDelay = Math.random() * .6 + 's';
      document.body.appendChild(c); setTimeout(() => c.remove(), 5200);
    }
  }

  /* ---------- Modales ---------- */
  function openSheet(html) { $('#sheet').innerHTML = html; $('#modal').classList.remove('hidden'); }
  function closeSheet() { $('#modal').classList.add('hidden'); }
  $('#modal').addEventListener('pointerdown', (e) => {
    if (e.target.id === 'modal' && !/Demasiados|Completado|Generando/.test($('#sheet').textContent)) closeSheet();
  });
  $('#sheet').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeSheet(); });

  /* ---------- Ajustes ---------- */
  const SET_ROWS = [
    ['hlUnits', 'Resaltar fila, columna y caja'], ['hlSame', 'Resaltar números iguales'], ['showErr', 'Mostrar errores en rojo'],
    ['autoNotes', 'Borrar notas automáticamente'], ['limit', 'Límite de 3 errores'], ['unlimitedHints', 'Pistas ilimitadas'],
    ['timer', 'Mostrar cronómetro'], ['dark', 'Modo oscuro'],
  ];
  function settingsHTML() {
    return SET_ROWS.map(([k, l]) => `<div class="set" data-k="${k}"><span>${l}</span><span class="sw ${S.settings[k] ? 'on' : ''}"></span></div>`).join('');
  }
  function bindSettings(root) {
    $$('.set', root).forEach((r) => r.onclick = () => {
      const k = r.dataset.k; S.settings[k] = !S.settings[k]; save();
      r.lastChild.classList.toggle('on', S.settings[k]); applyTheme(); if (G) render();
    });
  }
  function applyTheme() {
    document.body.classList.toggle('dark', !!S.settings.dark);
    $('meta[name=theme-color]').content = S.settings.dark ? '#0e0e10' : '#2e86e8';
  }

  function renderMe() {
    $('#settingsMe').innerHTML = settingsHTML(); bindSettings($('#settingsMe'));
    $('#statTable').innerHTML = '<tr><th>Nivel</th><th>Jugadas</th><th>Ganadas</th><th>Mejor</th><th>Media</th></tr>' +
      LV_KEYS.map((k) => { const s = S.stats[k] || { played: 0, won: 0, best: 0, total: 0 };
        return `<tr><td>${LV[k].label}</td><td>${s.played}</td><td>${s.won}</td><td>${s.best ? fmt(s.best) : '—'}</td><td>${s.won ? fmt(Math.round(s.total / s.won)) : '—'}</td></tr>`; }).join('');
  }

  /* ---------- Retos diarios ---------- */
  let cal = new Date(); cal.setDate(1);
  function renderDaily() {
    const y = cal.getFullYear(), m = cal.getMonth(), today = dkey();
    $('#calTitle').textContent = MONTHS[m] + ' ' + y;
    const first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
    let h = '', done = 0;
    for (let i = 0; i < first; i++) h += '<div class="day empty"></div>';
    for (let d = 1; d <= days; d++) {
      const k = y + '-' + pad(m + 1) + '-' + pad(d), ok = S.daily[k], fut = k > today;
      if (ok) done++;
      h += `<button class="day ${ok ? 'ok' : ''} ${k === today ? 'today' : ''} ${fut ? 'future' : 'avail'}" data-k="${k}" ${fut ? 'disabled' : ''}>${ok ? '<svg><use href="#i-check"/></svg>' : d}</button>`;
    }
    $('#calGrid').innerHTML = h;
    $('#calInfo').textContent = done + ' de ' + days + ' retos completados este mes';
    $$('#calGrid .avail').forEach((b) => b.onclick = () => startDaily(b.dataset.k));
    const now = new Date(); $('#calNext').style.visibility = (y === now.getFullYear() && m === now.getMonth()) ? 'hidden' : '';
  }
  function startDaily(k) {
    if (S.game && S.game.daily === k && !S.game.over) return resume();
    startGame(dailyLevel(k), 'daily-' + k, k);
  }

  /* ---------- Distribución ---------- */
  function layout() {
    const g = $('#gamebody'), game = $('#game');
    const w = g.clientWidth, h = g.clientHeight;
    const land = w / Math.max(h, 1) > 1.2;
    game.classList.toggle('port', !land);
    let bs = land ? Math.min(h - 24, w * 0.6) : Math.min(w - 12, h - 300);
    bs = Math.max(250, Math.min(bs, 820));
    document.documentElement.style.setProperty('--bs', Math.floor(bs / 9) * 9 + 'px');
  }
  addEventListener('resize', () => { if (tab === 'game') layout(); });
  addEventListener('orientationchange', () => setTimeout(() => tab === 'game' && layout(), 200));

  /* ---------- Eventos ---------- */
  $('#btnNew').onclick = askNew;
  $('#btnDaily').onclick = () => startDaily(dkey());
  $('#btnContinue').onclick = resume;
  $('#btnStats').onclick = () => show('me');
  $$('#tabs button').forEach((b) => b.onclick = () => show(b.dataset.tab));
  $('#btnBack').onclick = () => { if (G && !G.over) { G.paused = true; save(); } show('home'); };
  $('#btnPause').onclick = () => togglePause();
  $('#btnResume').onclick = () => togglePause(false);
  $('#btnGear').onclick = () => {
    if (G && !G.over) G.paused = true; render();
    openSheet('<h2>Ajustes</h2>' + settingsHTML() + '<button class="btn" id="sClose">Listo</button>');
    bindSettings($('#sheet'));
    $('#sClose').onclick = () => { closeSheet(); if (G && !G.over) { G.paused = false; render(); } };
  };
  $('#tUndo').onclick = undo; $('#tErase').onclick = erase; $('#tHint').onclick = hint;
  $('#tNotes').onclick = () => { if (G) { G.notes = !G.notes; render(); } };
  $('#calPrev').onclick = () => { cal.setMonth(cal.getMonth() - 1); renderDaily(); };
  $('#calNext').onclick = () => { cal.setMonth(cal.getMonth() + 1); renderDaily(); };
  $('#btnReset').onclick = () => {
    openSheet('<h2>¿Borrar todo?</h2><p>Se eliminarán estadísticas, retos y la partida guardada.</p><button class="btn" id="yes" style="background:#e55c6c">Sí, borrar</button><button class="btn alt" data-close>Cancelar</button>');
    $('#yes').onclick = () => { S = defaults(); G = null; save(); applyTheme(); closeSheet(); renderMe(); toast('Datos borrados'); };
  };

  addEventListener('keydown', (e) => {
    if (tab !== 'game' || !G || G.over || !$('#modal').classList.contains('hidden')) return;
    const k = e.key;
    if (/^[1-9]$/.test(k)) input(+k);
    else if (k === 'Backspace' || k === 'Delete' || k === '0') erase();
    else if (k === 'n' || k === 'N') { G.notes = !G.notes; render(); }
    else if (k === 'h' || k === 'H') hint();
    else if (k === 'p' || k === 'P') togglePause();
    else if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z' || k === 'z') undo();
    else if (k.startsWith('Arrow')) {
      e.preventDefault(); let i = G.sel < 0 ? 40 : G.sel, r = (i / 9) | 0, c = i % 9;
      if (k === 'ArrowUp') r = (r + 8) % 9; if (k === 'ArrowDown') r = (r + 1) % 9;
      if (k === 'ArrowLeft') c = (c + 8) % 9; if (k === 'ArrowRight') c = (c + 1) % 9;
      G.sel = r * 9 + c; render();
    }
  });

  /* ---------- Cronómetro y persistencia ---------- */
  setInterval(() => {
    if (tab === 'game' && G && !G.over && !G.paused && !document.hidden) {
      G.t++; $('#clock').textContent = fmt(G.t); $('#stTime').textContent = fmt(G.t); if (G.t % 5 === 0) save();
    }
  }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && G && !G.over) { save(); } });
  addEventListener('pagehide', save);

  /* ---------- Arranque ---------- */
  applyTheme(); buildBoard(); show('home');
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
  window.__sudoku = { get G() { return G; }, startGame, input, render }; // para pruebas
})();
