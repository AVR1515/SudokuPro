/* SudokuPro – lógica de la aplicación */
(function () {
  'use strict';
  const GEN = window.SudokuGen, HINT = window.SudokuHints, ST = window.SudokuStats, SND = window.SudokuSound;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const LV = GEN.LEVELS, VAR = GEN.VARIANTS, DIFFS = ST.DIFFS;
  const { fmt, dkey, esc } = ST;
  const BASE_PTS = { easy: 30, medium: 60, hard: 100, expert: 150, master: 200 };
  const LV_DESC = { easy: 'Para empezar', medium: 'Un poco de reto', hard: 'Piénsalo bien', expert: 'Solo para valientes', master: 'El máximo desafío' };
  const MODES = {
    normal: { label: 'Normal', desc: 'Sin presión' },
    timed: { label: 'Contrarreloj', desc: 'Termina antes de que se acabe el tiempo' },
    flawless: { label: 'Sin errores', desc: 'Un solo error y pierdes' },
    marathon: { label: 'Maratón', desc: '5 puzzles seguidos' },
  };
  const TIMED = { easy: 600, medium: 900, hard: 1200, expert: 1500, master: 1800 };
  const SHORT = { 'naked-pair': 'Pareja desnuda', pointing: 'Apuntador', claiming: 'Línea–caja', 'hidden-pair': 'Pareja oculta', xwing: 'X-Wing' };

  /* ---------- Almacenamiento ---------- */
  const KEY = 'sudokupro.v1';
  const defaults = () => ({
    settings: { unlockAll: false, hlUnits: true, hlSame: true, showErr: true, autoNotes: true, limit: true, unlimitedHints: false, timer: true, quick: false,
      sound: true, vibrate: true, music: false, themeMode: 'auto', palette: 'azul', bigDigits: false, hc: false, cb: false },
    onboarded: false, baseLevel: 0, history: [], daily: {}, best: 0, wins: 0, streak: { last: '', n: 0, best: 0 }, game: null,
    prefs: { variant: 'classic', mode: 'normal' }, errs: {}, tech: {}, ach: {}, marathons: 0, marathonBest: 0, practiceDone: 0, replays: [],
  });
  function normalize(o) {
    const d = defaults(), s = Object.assign(d, o || {});
    s.settings = Object.assign(defaults().settings, (o && o.settings) || {});
    if (o && o.settings && typeof o.settings.dark === 'boolean' && !o.settings.themeMode) s.settings.themeMode = o.settings.dark ? 'dark' : 'light';
    s.streak = Object.assign({ last: '', n: 0, best: 0 }, s.streak);
    s.prefs = Object.assign(defaults().prefs, s.prefs);
    ['history', 'replays'].forEach((k) => { if (!Array.isArray(s[k])) s[k] = []; });
    if (o && Object.keys(o).length && o.onboarded === undefined) s.onboarded = true; // usuarios que ya tenían datos
    if (s.game && !s.game.variant) s.game = null; // partidas de una versión anterior
    return s;
  }
  let S;
  try { S = normalize(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = defaults(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

  /* ---------- Utilidades ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MON3 = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
  const dayLabel = (k) => { const [, m, d] = k.split('-').map(Number); return d + ' ' + MON3[m - 1]; };
  const DAILY_LV = ['expert', 'easy', 'medium', 'hard', 'medium', 'hard', 'expert'];
  const dailyLevel = (k) => { const [y, m, d] = k.split('-').map(Number); return DAILY_LV[new Date(y, m - 1, d).getDay()]; };
  function toast(msg, ms) {
    const t = $('#toast'); t.textContent = msg; clearTimeout(toast.h); clearTimeout(toast.o);
    t.classList.remove('out', 'hidden'); void t.offsetWidth; t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    toast.h = setTimeout(() => { t.classList.add('out'); toast.o = setTimeout(() => t.classList.add('hidden'), 200); }, ms || 2000);
  }
  const vibrate = (ms) => { if (S.settings.vibrate && navigator.vibrate) navigator.vibrate(ms); };

  /* ---------- Estado ---------- */
  let G = null, E = null, hist = [], cells = [], base = [], HS = null, tab = 'home', builtKey = '', flash = new Set(), meSub = 'sum';
  let replayTimer = null;

  /* ---------- Desbloqueo de niveles ---------- */
  const UNLOCK_WINS = 3;
  const winsAt = (d) => S.history.filter((h) => h.res === 'W' && h.diff === d && !h.imp).length;
  function levelState(k) {
    const i = DIFFS.indexOf(k);
    if (i <= 0 || i <= (S.baseLevel || 0) || S.settings.unlockAll) return { open: true };
    const prev = DIFFS[i - 1], have = winsAt(prev);
    const higher = S.history.some((h) => h.res === 'W' && !h.imp && DIFFS.indexOf(h.diff) >= i); // no volver a bloquear a quien ya jugó ahí
    return { open: have >= UNLOCK_WINS || higher, prev, have: Math.min(have, UNLOCK_WINS), need: UNLOCK_WINS };
  }
  const lockText = (k) => { const s = levelState(k); return `Gana ${s.need} partidas en ${LV[s.prev].label} (${s.have}/${s.need})`; };

  const mistLimit = () => (G.placement ? 2 : G.mode === 'flawless' ? 1 : S.settings.limit ? 3 : 0);
  const filledCount = () => { let n = 0; for (let i = 0; i < E.N; i++) if (!G.p[i] && G.v[i] === G.s[i]) n++; return n; };
  const emptyTotal = () => G.p.filter((x) => !x).length;
  const cleanV = () => G.v.map((x, i) => (x === G.s[i] ? x : 0));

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
    if (name === 'game') { buildBoard(); layout(); render(); boardIntro(); }
    else { const s = $('#' + name); s.classList.remove('enter'); void s.offsetWidth; s.classList.add('enter'); }
  }
  /* la cuadrícula aparece en cascada diagonal al entrar a una partida */
  function boardIntro() {
    if (reduced() || !cells.length) return;
    const b = $('#board'), n = E.n;
    cells.forEach((el, k) => el.style.setProperty('--d', (E.ROW(k) + E.COL(k)) * 24 + 'ms'));
    b.classList.remove('intro'); void b.offsetWidth; b.classList.add('intro');
    clearTimeout(boardIntro.h); boardIntro.h = setTimeout(() => b.classList.remove('intro'), 400 + 2 * n * 24 + 100);
  }
  function setNum(el, txt) { if (el.textContent === txt) return; const first = !el.dataset.k; el.textContent = txt; el.dataset.k = 1; if (!first) fx(el, 'bump', 380); }
  function fx(el, cls, ms) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }
  function streakNow() {
    const s = S.streak; if (!s.last) return 0;
    const y = new Date(); y.setDate(y.getDate() - 1);
    return s.last === dkey() || s.last === dkey(y) ? s.n : 0;
  }
  const modeLabel = (g) => (g.practice ? 'Práctica' : MODES[g.mode].label) + (g.variant !== 'classic' ? ' · ' + VAR[g.variant].label : '');
  function renderHome() {
    const today = dkey(), done = S.daily[today];
    $('#dailyTitle').textContent = done ? '✓ ' + dayLabel(today) : dayLabel(today);
    $('#btnDaily').textContent = done ? 'Repetir' : 'Jugar';
    $('#btnDaily2').textContent = done ? '↺ Repetir el reto de hoy' : '▶ Jugar el reto de hoy'; $('#dailyBoxTitle').textContent = done ? '✅ ¡Reto de hoy completado!' : '🎯 Tu reto de hoy te espera';
    $('#streakN').textContent = streakNow();
    $('.streak').classList.toggle('on', streakNow() > 0);
    $('#bestScore').textContent = S.best.toLocaleString('es');
    $('#winsTitle').textContent = S.wins;
    const g = S.game;
    $('#btnContinue').disabled = !g || g.over;
    $('#contTitle').textContent = g && !g.over ? (g.placement ? 'Prueba de nivel' : g.daily ? 'Reto ' + dayLabel(g.daily) : (LV[g.diff] || { label: 'Puzzle' }).label) + ' · ' + fmt(g.t) : 'Ninguna';
    const goals = ST.weekGoals(S), g1 = goals[0];
    $('#weekGoal').innerHTML = `<span>Meta semanal: ${g1.n.toLowerCase()}</span><div class="bar"><i style="width:${(g1.val / g1.max) * 100}%"></i></div><b>${g1.val}/${g1.max}</b>`;
  }

  /* ---------- Creación de partidas ---------- */
  function newState(p, s, meta) {
    const e = GEN.engine(meta.variant), NN = e.N;
    return Object.assign({
      variant: 'classic', diff: 'easy', mode: 'normal', daily: null, p: Array.from(p), s: Array.from(s), v: Array.from(p),
      n: new Array(NN).fill(0), elim: new Array(NN).fill(0), sel: -1, mist: 0, score: 0, t: 0, hints: 3, hintsUsed: 0, notes: false,
      paused: false, over: false, limitSec: 0, marathon: null, log: [], armed: 0, imported: false, practice: null, lossRecorded: false,
    }, meta);
  }
  function beginGame(g) {
    G = g; E = GEN.engine(G.variant); hist = []; HS = null; flash.clear();
    S.game = G; save(); show('game');
  }
  function startGame(opts) {
    const o = Object.assign({ variant: S.prefs.variant, mode: S.prefs.mode, diff: 'easy' }, opts);
    if (o.daily) { o.variant = 'classic'; o.mode = 'normal'; }
    else if (!levelState(o.diff).open) return toast('🔒 ' + lockText(o.diff), 3000);
    openSheet('<h2>Generando…</h2><p>Creando un mapa único para ti</p>', true);
    setTimeout(() => {
      const e = GEN.engine(o.variant), p = e.generate(o.diff, o.seed, 3000);
      closeSheet();
      const meta = { variant: o.variant, diff: o.diff, mode: o.mode === 'marathon' ? 'marathon' : o.mode, daily: o.daily || null };
      if (o.mode === 'timed') meta.limitSec = Math.round(TIMED[o.diff] * (e.n === 6 ? 0.6 : 1));
      if (o.mode === 'marathon') meta.marathon = o.marathon || { idx: 1, total: 5, times: [], score: 0 };
      beginGame(newState(p.puzzle, p.solution, meta));
    }, 30);
  }
  function resume() {
    if (!S.game || S.game.over) return;
    G = S.game; E = GEN.engine(G.variant); hist = []; HS = null; G.paused = false; show('game');
  }
  function guessDiff(e, grid) {
    const clues = grid.filter(Boolean).length, f = e.n === 9 ? [40, 34, 29, 25] : [22, 18, 15, 13];
    return clues >= f[0] ? 'easy' : clues >= f[1] ? 'medium' : clues >= f[2] ? 'hard' : clues >= f[3] ? 'expert' : 'master';
  }
  function startImported(str, variant) {
    const digits = (str || '').replace(/[^0-9.]/g, '').replace(/\./g, '0');
    const n = digits.length === 36 ? 6 : digits.length === 81 ? 9 : 0;
    if (!n) return 'El puzzle debe tener 81 casillas (9×9) o 36 (6×6). Usa 0 o . para las vacías.';
    const key = n === 6 ? 'mini' : variant === 'diagonal' ? 'diagonal' : 'classic', e = GEN.engine(key);
    const grid = Int8Array.from(digits.split('').map(Number));
    if (grid.some((x) => x > n)) return 'Hay dígitos mayores que ' + n + '.';
    const r = e.solve(grid, 2);
    if (r.count === 0) return 'Este puzzle no tiene solución.';
    if (r.count > 1) return 'Este puzzle tiene varias soluciones; SudokuPro necesita puzzles con solución única.';
    closeSheet();
    beginGame(newState(grid, r.solution, { variant: key, diff: guessDiff(e, Array.from(grid)), imported: true }));
    return '';
  }
  function startPractice(tech) {
    openSheet('<h2>Preparando ejercicio…</h2><p>Buscando una posición donde aparezca esta técnica</p>', true);
    setTimeout(() => {
      const e = GEN.engine('classic'), t0 = Date.now(); let found = null, pz = null;
      while (!found && Date.now() - t0 < 6000) { pz = e.generate('expert', null, 600); found = HINT.stateWhereTechAppears(e, pz.puzzle, tech); }
      closeSheet();
      if (!found) return toast('No pude generar el ejercicio, inténtalo otra vez');
      const g = newState(found.v, pz.solution, { variant: 'classic', diff: 'expert', practice: tech, hints: 99 });
      g.elim = Array.from(found.elim);
      const c = HINT.candidates(e, found.v, found.elim);
      for (let i = 0; i < e.N; i++) g.n[i] = c[i];
      beginGame(g);
      toast('Ejercicio: encuentra ' + HINT.TECH[tech].name, 3500);
    }, 30);
  }

  /* ---------- Hoja «Nuevo juego» ---------- */
  function chips(name, opts, cur) {
    const g = name === 'mode' ? 'g2' : { 2: 'g2', 3: 'g3', 4: 'g4', 5: 'g5', 6: 'g3' }[opts.length] || '';
    return `<div class="chips ${g}" data-chips="${name}">` + opts.map(([k, l]) => `<button class="chip ${k === cur ? 'on' : ''}" data-v="${k}">${l}</button>`).join('') + '</div>';
  }
  function askNew() {
    const draw = () => {
      openPage(shead('🧩', 'Nuevo juego') +
        '<div class="lbl2">Variante</div>' + chips('variant', Object.keys(VAR).map((k) => [k, ({ classic: '🔢 ', diagonal: '❎ ', mini: '🧩 ' })[k] + VAR[k].label]), S.prefs.variant) +
        `<div class="hint2">${VAR[S.prefs.variant].desc}</div>` +
        '<div class="lbl2">Modo</div>' + chips('mode', Object.keys(MODES).map((k) => [k, ({ normal: '🎮 ', timed: '⏱️ ', flawless: '🎯 ', marathon: '🏃 ' })[k] + MODES[k].label]), S.prefs.mode) +
        `<div class="hint2">${MODES[S.prefs.mode].desc}</div>` +
        '<div class="lbl2">Dificultad</div>' +
        DIFFS.map((k) => {
          const st = levelState(k);
          return st.open ? `<button class="lv dl" data-lv="${k}" style="--c:${DCOL[k]}"><span class="dbadge">${DEMO[k]}</span><span class="dtxt"><b>${LV[k].label}</b><small>${LV_DESC[k]}</small></span><span class="dstars">${stars(k)}</span></button>`
            : `<button class="lv dl locked" data-lv="${k}" style="--c:${DCOL[k]}"><span class="dbadge">🔒</span><span class="dtxt"><b>${LV[k].label}</b><small>${lockText(k)}</small></span><span class="dstars">${stars(k)}</span></button>`;
        }).join('') +
        '<div class="two"><button class="btn alt" id="bImport">📥 Importar</button><button class="btn alt" id="bPractice">🎓 Entrenar</button></div>' +
        '<button class="btn ghost" data-close>Cancelar</button>');
      $$('[data-chips] .chip', $('#sheet')).forEach((b) => b.onclick = () => { S.prefs[b.parentNode.dataset.chips] = b.dataset.v; save(); draw(); });
      $$('.lv', $('#sheet')).forEach((b) => b.onclick = () => startGame({ diff: b.dataset.lv }));
      $('#bImport').onclick = importSheet; $('#bPractice').onclick = practiceSheet;
    };
    draw();
  }
  function importSheet(msg) {
    openPage(`${shead('📥', 'Importar puzzle', 'Pega 81 casillas (o 36 para 6×6). Usa 0 o . para las vacías.')}
      <textarea id="impTxt" rows="6" placeholder="530070000600195000098000060800060003400803001700020006060000280000419005000080079"></textarea>
      <p class="err" id="impErr">${typeof msg === 'string' ? esc(msg) : ''}</p>
      <button class="btn go" id="impGo">Jugar este puzzle</button><button class="btn ghost" data-close>Cancelar</button>`);
    $('#impGo').onclick = () => { const e = startImported($('#impTxt').value, S.prefs.variant); if (e) $('#impErr').textContent = e; };
  }
  function practiceSheet() {
    openPage(shead('🎓', 'Entrenar técnicas', 'Puzzles hechos para practicar una técnica, con notas y pistas ilimitadas.') +
      Object.keys(SHORT).map((k, i) => `<button class="lv dl" data-t="${k}" style="--c:${Object.values(DCOL)[i % 5]}"><span class="dbadge">${['🔗', '👉', '📦', '🧬', '✖️'][i]}</span><span class="dtxt"><b>${SHORT[k]}</b><small>${HINT.TECH[k].name.replace(/ \(.*\)/, '')}</small></span><span class="dstars">${'★'.repeat(HINT.TECH[k].level)}${'☆'.repeat(3 - HINT.TECH[k].level)}</span></button>`).join('') +
      '<button class="btn ghost" data-close>Cancelar</button>');
    $$('.lv', $('#sheet')).forEach((b) => b.onclick = () => startPractice(b.dataset.t));
  }

  /* ---------- Tablero ---------- */
  function buildBoard() {
    const key = G.variant;
    const b = $('#board');
    if (builtKey !== key) {
      builtKey = key; b.innerHTML = ''; cells = []; base = [];
      const n = E.n, V = E.V;
      $('#game').style.setProperty('--n', n);
      for (let i = 0; i < E.N; i++) {
        const r = E.ROW(i), c = E.COL(i);
        let cls = 'cell';
        if ((c + 1) % V.bw === 0 && c < n - 1) cls += ' cr';
        if ((r + 1) % V.bh === 0 && r < n - 1) cls += ' rb';
        if (c === n - 1) cls += ' lc';
        if (r === n - 1) cls += ' lr';
        if (E.onDiag(i)) cls += ' dg';
        const el = document.createElement('div');
        el.className = cls; base.push(cls);
        el.setAttribute('role', 'gridcell');
        el.innerHTML = '<span class="v"></span><div class="n"></div>';
        el.onpointerdown = (ev) => {
          ev.preventDefault(); if (!G || G.paused) return;
          G.sel = i;
          if (S.settings.quick && G.armed && !G.p[i]) input(G.armed); else render();
        };
        b.appendChild(el); cells.push(el);
      }
      const np = $('#numpad'); np.innerHTML = '';
      for (let d = 1; d <= n; d++) {
        const bt = document.createElement('button');
        bt.className = 'num'; bt.dataset.d = d; bt.innerHTML = d + '<small></small>';
        bt.onpointerdown = (ev) => { ev.preventDefault(); numPress(d); };
        np.appendChild(bt);
      }
    }
  }
  function numPress(d) {
    if (!G || G.over || G.paused) return;
    if (S.settings.quick) { G.armed = G.armed === d ? 0 : d; SND.play('note'); render(); } else input(d);
  }

  function render() {
    if (!G || !cells.length) return;
    const st = S.settings, n = E.n, sel = G.sel, selVal = sel >= 0 ? G.v[sel] : 0;
    const hlDigit = st.quick && G.armed ? G.armed : selVal;
    const sr = sel >= 0 ? E.ROW(sel) : -1, sc = sel >= 0 ? E.COL(sel) : -1, sb = sel >= 0 ? E.BOX(sel) : -1;
    const counts = new Array(n + 1).fill(0);
    for (let i = 0; i < E.N; i++) if (G.v[i] && G.v[i] === G.s[i]) counts[G.v[i]]++;
    const hk = new Set(HS ? HS.cells : []), hr = new Set(HS ? HS.rel : []), he = new Map();
    if (HS) HS.elim.forEach((e) => he.set(e.i, (he.get(e.i) || 0) | (1 << (e.d - 1))));
    const hc = HS && HS.elim.length ? HINT.candidates(E, cleanV(), G.elim) : null;
    for (let i = 0; i < E.N; i++) {
      const el = cells[i], v = G.v[i];
      let cls = base[i];
      if (G.p[i]) cls += ' given';
      if (sel >= 0) {
        if (i === sel) cls += ' sel';
        else if (hlDigit && v === hlDigit && st.hlSame) cls += ' same';
        else if (st.hlUnits && (E.ROW(i) === sr || E.COL(i) === sc || E.BOX(i) === sb)) cls += ' peer';
      } else if (hlDigit && v === hlDigit && st.hlSame) cls += ' same';
      if (v && v !== G.s[i] && (st.showErr || flash.has(i))) cls += ' err';
      else if (flash.has(i)) cls += ' err';
      if (hk.has(i)) cls += ' hk'; else if (hr.has(i)) cls += ' hr';
      if (he.has(i)) cls += ' he';
      const kept = el.className.match(/\b(wave|big|put|shake)\b/g); if (kept) cls += ' ' + kept.join(' ');
      if (el.className !== cls) el.className = cls;
      el.firstChild.textContent = v || '';
      const ns = el.lastChild;
      let h = '';
      if (!v && (G.n[i] || he.has(i))) {
        const mask = he.has(i) ? hc[i] : G.n[i], ex = he.get(i) || 0;
        for (let d = 1; d <= n; d++) {
          if (mask & (1 << (d - 1))) h += `<i class="${ex & (1 << (d - 1)) ? 'x' : hlDigit === d && st.hlSame ? 'hl' : ''}">${d}</i>`; else h += '<i></i>';
        }
      }
      if (ns.innerHTML !== h) ns.innerHTML = h;
    }
    $$('.num').forEach((b) => {
      const d = +b.dataset.d; b.classList.toggle('done', counts[d] >= n);
      b.classList.toggle('armed', st.quick && G.armed === d);
      b.lastChild.textContent = counts[d] < n ? n - counts[d] : '';
    });
    $('#progress').textContent = filledCount() + '/' + emptyTotal();
    setNum($('#stScore'), G.score.toLocaleString('es'));
    const lim = mistLimit();
    setNum($('#stMist'), G.mist + (lim ? '/' + lim : ''));
    $('#lblDate').textContent = G.placement ? 'Prueba' : G.practice ? 'Práctica' : G.marathon ? 'Maratón' : G.daily ? 'Reto' : 'Fecha';
    $('#stDate').textContent = G.placement ? 'Ronda ' + (G.placement.round + 1) + '/4' : G.practice ? SHORT[G.practice] || '' : G.marathon ? G.marathon.idx + '/' + G.marathon.total : dayLabel(G.daily || dkey());
    $('#stBest').textContent = S.best.toLocaleString('es');
    $('#notesBadge').textContent = G.notes ? 'ON' : 'OFF';
    $('#notesBadge').classList.toggle('off', !G.notes);
    $('#tNotes').classList.toggle('active', G.notes);
    $('#hintBadge').textContent = G.placement ? '–' : st.unlimitedHints || G.hints > 50 ? '∞' : G.hints;
    $('#tHint').disabled = !!G.placement || (!st.unlimitedHints && G.hints <= 0 && !HS);
    $('#tUndo').disabled = !hist.length;
    $('#clock').style.display = st.timer || G.limitSec ? '' : 'none';
    $('#stTimeWrap').classList.toggle('off', !(st.timer || G.limitSec));
    updateClock();
    $('#pauseCover').classList.toggle('hidden', !G.paused);
    $('#btnPause use').setAttribute('href', G.paused ? '#i-play' : '#i-pause');
    renderHint();
  }
  function updateClock() {
    if (!G) return;
    const left = G.limitSec ? Math.max(0, G.limitSec - G.t) : null;
    const txt = left !== null ? '⏱ ' + fmt(left) : fmt(G.t);
    $('#clock').textContent = txt; $('#stTime').textContent = txt;
    const low = left !== null && left <= 60;
    $('#clock').classList.toggle('low', low); $('#stTime').classList.toggle('low', low);
  }
  function renderHint() {
    const box = $('#hintbox'), panel = $('.panel');
    if (!HS) { box.classList.add('hidden'); panel.classList.remove('hinting'); return; }
    const T = HINT.TECH[HS.tech] || { name: 'Pista' };
    box.innerHTML = `<div class="ht">💡 ${HS.tech === 'reveal' ? 'Pista' : T.name}</div><p>${HS.text}</p>
      ${HS.tech !== 'reveal' && HINT.TIPS[HS.tech] ? `<p class="tip">${HINT.TIPS[HS.tech]}</p>` : ''}
      <div class="two"><button class="btn" id="hApply">${HS.place ? 'Colocar ' + HS.digit : 'Aplicar'}</button><button class="btn alt" id="hClose">Cerrar</button></div>`;
    box.classList.remove('hidden'); panel.classList.add('hinting');
    box.style.top = $('#numpad').offsetTop + 'px';   // en tableta horizontal ocupa el lugar del teclado
    $('#hApply').onclick = applyHint; $('#hClose').onclick = closeHint;
  }
  function closeHint() { HS = null; render(); }

  /* ---------- Acciones de juego ---------- */
  function snap() { hist.push({ v: G.v.slice(), n: G.n.slice(), elim: G.elim.slice() }); if (hist.length > 300) hist.shift(); }
  const logMove = (i, d) => { if (G.log.length < 1500) G.log.push([G.t, i, d]); };

  function placeCorrect(i, d, byHint) {
    G.v[i] = d; G.n[i] = 0;
    if (S.settings.autoNotes) for (const j of E.peers[i]) G.n[j] &= ~(1 << (d - 1));
    if (!byHint) G.score += BASE_PTS[G.diff] || 30;
    logMove(i, d);
    const bonus = celebrateUnits(i);
    SND.play(bonus ? 'unit' : 'place');
    return G.v.every((x, k) => x === G.s[k]);
  }

  function input(d) {
    if (!G || G.over || G.paused || G.sel < 0) return;
    const i = G.sel;
    if (G.p[i] || (G.v[i] && G.v[i] === G.s[i])) return;
    HS = null;
    if (G.notes) {
      if (G.v[i]) return;
      snap(); G.n[i] ^= 1 << (d - 1); SND.play('note');
    } else {
      if (G.v[i] === d) return;
      snap(); G.v[i] = d; G.n[i] = 0;
      if (d !== G.s[i]) {
        G.mist++; logMove(i, d); S.errs[G.s[i]] = (S.errs[G.s[i]] || 0) + 1;
        vibrate(70); SND.play('error');
        const lim = mistLimit();
        if (lim && G.mist >= lim) { render(); save(); return gameOver('mist'); }
      } else if (placeCorrect(i, d, false)) { render(); fx(cells[i], 'put', 400); return win(); }
    }
    render(); save();
    if (!G.notes && G.v[i]) {
      if (G.v[i] === G.s[i]) fx(cells[i], 'put', 400);
      else { fx(cells[i], 'shake', 450); fx($('.boardwrap'), 'bshake', 380); vibrate([50, 40, 50]); }
    }
  }

  const UCOL = { row: '#2e86e8', col: '#2fb98a', box: '#f59e0b', diag: '#8b5cf6' };
  const ULAB = { row: 'Fila', col: 'Columna', box: 'Caja', diag: 'Diagonal' };
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function celebrateUnits(i) {
    const done = [];
    for (const uid of E.unitsOf[i]) { const u = E.units[uid]; if (u.cells.every((k) => G.v[k] === G.s[k])) done.push(u); }
    if (!done.length) return false;
    const pts = done.length * (BASE_PTS[G.diff] || 30) * 2; G.score += pts;
    if (!reduced()) requestAnimationFrame(() => {
      const touched = new Set(), n = E.n;
      done.forEach((u) => {
        const at = u.cells.indexOf(i), col = UCOL[u.type] || UCOL.row;
        u.cells.forEach((k, m) => {
          const el = cells[k]; if (!el) return;
          const dist = u.type === 'box' ? Math.max(Math.abs(E.ROW(k) - E.ROW(i)), Math.abs(E.COL(k) - E.COL(i))) * 1.4 : Math.abs(m - at);
          el.classList.remove('wave'); void el.offsetWidth;
          el.style.setProperty('--wc', `color-mix(in srgb, ${col} 38%, var(--surface))`); el.style.setProperty('--wcd', col);
          el.style.animationDelay = Math.round(dist * 60) + 'ms'; el.classList.add('wave'); touched.add(k);
        });
      });
      setTimeout(() => touched.forEach((k) => { cells[k].classList.remove('wave'); cells[k].style.animationDelay = ''; }), 1300);
      const wrap = $('.boardwrap'), cs = (wrap.clientWidth - 6) / n, r = E.ROW(i), c = E.COL(i);
      const lab = document.createElement('div'); lab.className = 'fxlabel';
      lab.innerHTML = (done.length > 1 ? '¡Combo ×' + done.length + '!' : '¡' + ULAB[done[0].type] + ' completa!') + '<b>+' + pts + '</b>';
      lab.style.setProperty('--c', UCOL[done[0].type] || UCOL.row);
      lab.style.left = Math.min(Math.max((c + .5) * cs, 70), wrap.clientWidth - 70) + 'px'; lab.style.top = Math.max(r * cs - 4, 10) + 'px';
      wrap.appendChild(lab); setTimeout(() => lab.remove(), 1400);
    });
    vibrate(done.length > 1 ? [25, 30, 25, 30, 40] : [30, 20, 30]);
    return true;
  }
  /* Victoria: ola arcoíris por el tablero, brillo y cañones de confeti */
  function boardFinale() {
    const wrap = $('.boardwrap'), n = E.n;
    wrap.classList.add('glow');
    cells.forEach((el, k) => {
      const r = E.ROW(k), c = E.COL(k), h = (r + c) * (360 / (2 * n - 1));
      el.style.setProperty('--wc', `hsl(${h} 90% ${document.body.classList.contains('dark') ? 38 : 78}%)`); el.style.setProperty('--wcd', `hsl(${h} 80% 52%)`);
      el.style.animationDelay = (r + c) * 70 + 'ms'; el.classList.add('wave', 'big');
    });
    const ban = document.createElement('div'); ban.className = 'winbanner'; ban.textContent = '¡Completado!'; wrap.appendChild(ban);
    setTimeout(() => { wrap.classList.remove('glow'); ban.remove(); cells.forEach((el) => { el.classList.remove('wave', 'big'); el.style.animationDelay = ''; }); }, 2300);
  }
  function celebrate(cb) {
    document.body.classList.add('celebrating');
    if (!reduced()) { boardFinale(); confetti(); vibrate([60, 40, 60, 40, 120]); }
    setTimeout(() => { document.body.classList.remove('celebrating'); cb(); }, reduced() ? 150 : 2100);
  }
  function erase() {
    if (!G || G.over || G.paused || G.sel < 0) return;
    const i = G.sel;
    if (G.p[i] || (G.v[i] && G.v[i] === G.s[i]) || (!G.v[i] && !G.n[i])) return;
    HS = null; snap(); G.v[i] = 0; G.n[i] = 0; logMove(i, 0); SND.play('erase'); render(); save();
  }
  function undo() {
    if (!G || G.over || G.paused || !hist.length) return;
    const h = hist.pop(); G.v = h.v; G.n = h.n; G.elim = h.elim; HS = null; render(); save();
  }
  const noTest = () => { if (G && G.placement) { toast('No disponible durante la prueba de nivel'); return true; } return false; };
  function hint() {
    if (!G || G.over || G.paused || noTest()) return;
    if (HS) return closeHint();
    const unlimited = S.settings.unlimitedHints || G.hints > 50;
    if (!unlimited && G.hints <= 0) return toast('No te quedan pistas');
    let st = HINT.find(E, cleanV(), G.elim);
    if (!st) {
      let i = G.sel;
      if (i < 0 || G.v[i] === G.s[i]) { const open = []; for (let k = 0; k < E.N; k++) if (G.v[k] !== G.s[k]) open.push(k); if (!open.length) return; i = open[(Math.random() * open.length) | 0]; }
      st = { tech: 'reveal', cells: [i], rel: [], digit: G.s[i], place: { i, d: G.s[i] }, elim: [],
        text: 'Esta casilla necesita una técnica más avanzada de las que sé explicar. Te muestro su valor: ' + G.s[i] + '.' };
    }
    if (!unlimited) G.hints--;
    G.hintsUsed++; S.tech[st.tech] = (S.tech[st.tech] || 0) + 1;
    HS = st; if (st.place) G.sel = st.place.i;
    SND.play('hint'); render(); save();
  }
  function applyHint() {
    if (!HS || !G) return;
    const st = HS; HS = null; snap();
    let won = false;
    if (st.place) { G.sel = st.place.i; won = placeCorrect(st.place.i, st.place.d, true); }
    if (st.elim.length) {
      const c = HINT.candidates(E, cleanV(), G.elim);
      for (const e of st.elim) {
        if (!G.n[e.i]) G.n[e.i] = c[e.i];       // muestra los candidatos para que se vea la eliminación
        G.n[e.i] &= ~(1 << (e.d - 1)); G.elim[e.i] |= 1 << (e.d - 1);
      }
      SND.play('place');
    }
    render(); save();
    if (won) win();
  }
  function autoNotes() {
    if (!G || G.over || G.paused || noTest()) return;
    snap(); HS = null;
    const c = HINT.candidates(E, cleanV(), G.elim);
    for (let i = 0; i < E.N; i++) G.n[i] = G.v[i] === G.s[i] ? 0 : c[i] && !G.v[i] ? c[i] : G.n[i];
    SND.play('hint'); render(); save(); toast('Notas automáticas añadidas');
  }
  function checkBoard() {
    if (noTest()) return;
    const wrong = []; for (let i = 0; i < E.N; i++) if (G.v[i] && G.v[i] !== G.s[i]) wrong.push(i);
    if (!wrong.length) return toast('✅ Todo correcto hasta ahora');
    flash = new Set(wrong); render(); vibrate(60);
    toast('Hay ' + wrong.length + ' casilla' + (wrong.length > 1 ? 's' : '') + ' incorrecta' + (wrong.length > 1 ? 's' : '') + ' (en rojo)', 2600);
    setTimeout(() => { flash.clear(); render(); }, 2600);
  }
  function restartGame() {
    if (noTest()) return;
    G.v = G.p.slice(); G.n.fill(0); G.elim.fill(0); G.mist = 0; G.score = 0; G.t = 0; G.hints = G.practice ? 99 : 3; G.hintsUsed = 0;
    G.log = []; G.over = false; G.paused = false; G.lossRecorded = false; G.sel = -1; hist = []; HS = null; save(); render();
  }
  function togglePause(force) {
    if (!G || G.over) return;
    G.paused = force !== undefined ? force : !G.paused; HS = G.paused ? null : HS; render();
  }

  /* ---------- Fin de partida ---------- */
  function win() {
    G.over = true; G.paused = false; SND.play('win');
    if (G.placement) return placementRound();
    const base0 = BASE_PTS[G.diff] || 30, mult = base0 * 10;
    const bonus = Math.round(mult * Math.max(0.15, 1 - G.t / 1800)) - G.mist * Math.round(mult * 0.05);
    G.score += Math.max(0, bonus);
    const today = dkey(), y = new Date(); y.setDate(y.getDate() - 1);
    let fresh = [], newBest = false;
    if (G.practice) {
      S.practiceDone++; S.game = null; fresh = ST.checkAchievements(S); save(); render();
      celebrate(() => { openSheet(`<h2>🎓 ¡Técnica dominada!</h2><p>${HINT.TECH[G.practice].name}</p>${freshHTML(fresh)}
        <button class="btn" id="mAgain">Otro ejercicio</button><button class="btn alt" id="mHome">Inicio</button>`, true);
      $('#mAgain').onclick = () => { closeSheet(); practiceSheet(); }; $('#mHome').onclick = () => { closeSheet(); show('home'); }; });
      return;
    }
    newBest = G.score > S.best; if (newBest) S.best = G.score;
    S.wins++;
    if (S.streak.last !== today) { S.streak.n = S.streak.last === dkey(y) ? S.streak.n + 1 : 1; S.streak.last = today; }
    S.streak.best = Math.max(S.streak.best || 0, S.streak.n);
    if (G.daily) S.daily[G.daily] = { t: G.t, score: G.score };
    const before = DIFFS.map((k) => levelState(k).open);
    S.history.push({ d: today, ts: Date.now(), diff: G.diff, variant: G.variant, mode: G.mode, t: G.t, mist: G.mist, hints: G.hintsUsed, score: G.score, daily: !!G.daily, imp: !!G.imported, res: 'W' });
    const unlocked = DIFFS.filter((k, i) => levelState(k).open && !before[i]);
    const unlHTML = unlocked.length ? '<div class="unlock">🔓 ¡Nivel desbloqueado: <b>' + unlocked.map((k) => LV[k].label).join(', ') + '</b>!</div>' : '';
    if (S.history.length > 1500) S.history.splice(0, S.history.length - 1500);
    S.replays.unshift({ ts: Date.now(), diff: G.diff, variant: G.variant, t: G.t, p: G.p.join(''), s: G.s.join(''), log: G.log });
    S.replays = S.replays.slice(0, 10);
    let marathonDone = false;
    if (G.marathon) {
      G.marathon.times.push(G.t); G.marathon.score += G.score;
      if (G.marathon.idx >= G.marathon.total) {
        marathonDone = true; S.marathons++;
        const tot = G.marathon.times.reduce((a, b) => a + b, 0); if (!S.marathonBest || tot < S.marathonBest) S.marathonBest = tot;
      }
    }
    fresh = ST.checkAchievements(S);
    S.game = null; save(); render();
    celebrate(() => {
    const shareBtn = '<button class="btn alt" id="mShare">📤 Compartir</button>';
    const replayBtn = '<button class="btn alt" id="mReplay">▶ Ver repetición</button>';
    const head = G.daily ? 'Reto del ' + dayLabel(G.daily) : LV[G.diff].label + (G.variant !== 'classic' ? ' · ' + VAR[G.variant].label : '');
    const stats = `<div class="row"><div><b>${fmt(G.t)}</b>Tiempo</div><div><b>${G.mist}</b>Errores</div><div><b>${G.hintsUsed}</b>Pistas</div><div><b>${S.streak.n}</b>Racha</div></div>`;
    const done = G;
    if (G.marathon && !marathonDone) {
      openSheet(`<h2>Puzzle ${G.marathon.idx}/${G.marathon.total} ✔</h2><p>Maratón · ${fmt(G.marathon.times.reduce((a, b) => a + b, 0))} en total</p><div class="big">${G.score.toLocaleString('es')}</div>${stats}${unlHTML}${freshHTML(fresh)}
        <button class="btn" id="mNext">Siguiente puzzle</button><button class="btn alt" id="mHome">Terminar</button>`, true);
      $('#mNext').onclick = () => { closeSheet(); const m = done.marathon; startGame({ variant: done.variant, diff: done.diff, mode: 'marathon', marathon: { idx: m.idx + 1, total: m.total, times: m.times, score: m.score } }); };
    } else {
      const tt = G.marathon ? `<p>🏃 Maratón completado en ${fmt(G.marathon.times.reduce((a, b) => a + b, 0))}${S.marathonBest === G.marathon.times.reduce((a, b) => a + b, 0) ? ' · ¡récord!' : ''}</p>` : `<p>${head}${newBest ? ' · ¡Nueva mejor puntuación!' : ''}</p>`;
      openPage(`<h2>🎉 ¡Completado!</h2>${tt}<div class="big">${G.score.toLocaleString('es')}</div>${stats}${unlHTML}${freshHTML(fresh)}
        <button class="btn" id="mNew">Nuevo juego</button>${shareBtn}${replayBtn}<button class="btn alt" id="mHome">Inicio</button>`, true);
      $('#mNew').onclick = () => { closeSheet(); askNew(); };
    }
    if ($('#mShare')) $('#mShare').onclick = () => shareResult(done);
    if ($('#mReplay')) $('#mReplay').onclick = () => openReplay(S.replays[0]);
    $('#mHome').onclick = () => { closeSheet(); show('home'); };
    });
  }
  const freshHTML = (a) => (a.length ? '<div class="fresh">' + a.map((x) => `<div>${x.ico} <b>${x.n}</b><small>${x.d}</small></div>`).join('') + '</div>' : '');

  function recordLoss() {
    if (G.lossRecorded || G.practice) return; G.lossRecorded = true;
    S.history.push({ d: dkey(), ts: Date.now(), diff: G.diff, variant: G.variant, mode: G.mode, t: G.t, mist: G.mist, hints: G.hintsUsed, score: 0, daily: !!G.daily, res: 'L' });
    save();
  }
  function gameOver(reason) {
    if (G.placement) { G.over = true; plRes.push({ r: G.placement.round, t: G.t, mist: G.mist, pass: false }); S.game = null; save(); return placementFinish(G.placement.round, 'Demasiados errores en la ronda ' + (G.placement.round + 1) + '.'); }
    G.paused = true; SND.play('lose'); vibrate(200);
    const time = reason === 'time';
    openPage(`<h2>${time ? 'Se acabó el tiempo' : 'Demasiados errores'}</h2><p>${time ? 'No llegaste a tiempo.' : 'Has llegado al límite de errores.'} Aquí no hay anuncios ni pagos: puedes seguir intentándolo.</p>
      ${reason === 'mist' && G.mode !== 'flawless' ? '<button class="btn" id="mCont">Continuar (reiniciar errores)</button>' : ''}
      ${time ? '<button class="btn" id="mCont">Seguir sin límite de tiempo</button>' : ''}
      <button class="btn alt" id="mRetry">Reintentar este puzzle</button><button class="btn alt" id="mNew">Nuevo juego</button><button class="btn alt" id="mHome">Inicio</button>`, true);
    if ($('#mCont')) $('#mCont').onclick = () => { if (time) { G.limitSec = 0; G.mode = 'normal'; } else G.mist = 0; G.paused = false; closeSheet(); render(); save(); };
    $('#mRetry').onclick = () => { recordLoss(); closeSheet(); restartGame(); };
    $('#mNew').onclick = () => { recordLoss(); G.over = true; S.game = null; save(); closeSheet(); askNew(); };
    $('#mHome').onclick = () => { recordLoss(); G.over = true; S.game = null; save(); closeSheet(); show('home'); };
  }
  function confetti() {
    if (reduced()) return;
    const cols = ['#2e86e8', '#f4b400', '#e55c6c', '#46d3b3', '#ff8a1f', '#8b5cf6', '#ffffff'], W = innerWidth, H = innerHeight, glyph = ['⭐', '✨', '🎉'];
    const piece = (x0, y0, dx, dy, delay, dur) => {
      const c = document.createElement('div'), k = Math.random(); c.className = 'confetti2';
      if (k < .12) c.textContent = glyph[Math.floor(Math.random() * 3)];
      else { c.style.background = cols[Math.floor(Math.random() * cols.length)]; c.style.width = 7 + Math.random() * 8 + 'px'; c.style.height = k < .5 ? c.style.width : 12 + Math.random() * 8 + 'px'; if (k < .4) c.style.borderRadius = '50%'; }
      c.style.left = x0 + 'px'; c.style.top = y0 + 'px'; document.body.appendChild(c);
      const rot = (Math.random() - .5) * 1440;
      const an = c.animate([
        { transform: 'translate(0,0) rotate(0deg) scale(.6)', opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) rotate(${rot / 2}deg) scale(1)`, opacity: 1, offset: .42, easing: 'cubic-bezier(.2,.6,.4,1)' },
        { transform: `translate(${dx * 1.25}px,${dy + H * .9}px) rotate(${rot}deg) scale(.9)`, opacity: .9 }], { duration: dur, delay, fill: 'forwards', easing: 'cubic-bezier(.5,0,.9,.6)' });
      an.onfinish = () => c.remove();
    };
    // cañones desde las dos esquinas inferiores
    for (let i = 0; i < 55; i++) {
      const a = Math.random() * 1.1 + .35, sp = (.45 + Math.random() * .55) * Math.min(H, 900);
      piece(0, H, Math.cos(a) * sp * .9, -Math.sin(a) * sp, Math.random() * 250, 2600 + Math.random() * 1200);
      piece(W, H, -Math.cos(a) * sp * .9, -Math.sin(a) * sp, Math.random() * 250, 2600 + Math.random() * 1200);
    }
    // lluvia desde arriba, un poco después
    for (let i = 0; i < 50; i++) piece(Math.random() * W, -20, (Math.random() - .5) * 120, 40 + Math.random() * 60, 500 + Math.random() * 900, 2800 + Math.random() * 1500);
  }

  /* ---------- Compartir ---------- */
  const puzzleLink = (g) => location.origin + location.pathname + '#p=' + g.p.join('') + '&v=' + g.variant;
  async function copyText(txt) {
    try { await navigator.clipboard.writeText(txt); return true; }
    catch (e) { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (er) {} ta.remove(); return ok; }
  }
  async function shareText(title, text, url) {
    if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    toast((await copyText(text + '\n' + url)) ? 'Copiado: pégalo donde quieras 📋' : 'No pude copiar');
  }
  const shareResult = (g) => shareText('SudokuPro', `Resolví un Sudoku ${LV[g.diff].label} en ${fmt(g.t)} con ${g.mist} error(es) y ${g.hintsUsed} pista(s). ¿Puedes superarme?`, puzzleLink(g));
  const sharePuzzle = (g) => g.placement ? toast('No disponible durante la prueba de nivel') : shareText('SudokuPro', `Te reto con este Sudoku ${LV[g.diff].label} 🧩`, puzzleLink(g));

  /* ---------- Repetición ---------- */
  function openReplay(r) {
    if (!r) return;
    const e = GEN.engine(r.variant), n = e.n, v = r.p.split('').map(Number), log = r.log || [];
    let k = 0, playing = true, last = -1;
    const draw = () => {
      $$('#rp .rc').forEach((el, i) => { el.textContent = v[i] || ''; el.className = 'rc' + (r.p[i] !== '0' ? ' g' : '') + (i === last ? ' l' : '') + (e.onDiag(i) ? ' dg' : '') + ((e.COL(i) + 1) % e.V.bw === 0 && e.COL(i) < n - 1 ? ' cr' : '') + ((e.ROW(i) + 1) % e.V.bh === 0 && e.ROW(i) < n - 1 ? ' rb' : ''); });
      $('#rpInfo').textContent = k + ' / ' + log.length + ' movimientos';
    };
    openSheet(`<h2>Repetición</h2><p>${LV[r.diff].label} · ${fmt(r.t)}</p><div id="rp" class="rp" style="--n:${n}">${'<div class="rc"></div>'.repeat(e.N)}</div>
      <p id="rpInfo" class="muted"></p><div class="two"><button class="btn alt" id="rpPlay">⏸ Pausa</button><button class="btn alt" id="rpRestart">↺ Reiniciar</button></div><button class="btn" data-close>Cerrar</button>`, false);
    const step = () => {
      if (!playing) return;
      if (k >= log.length) { playing = false; $('#rpPlay').textContent = '▶ Reproducir'; return; }
      const [, i, d] = log[k++]; v[i] = d; last = i; draw();
    };
    draw(); clearInterval(replayTimer); replayTimer = setInterval(step, Math.max(60, Math.min(400, 9000 / Math.max(1, log.length))));
    $('#rpPlay').onclick = () => { if (k >= log.length) { k = 0; v.splice(0, v.length, ...r.p.split('').map(Number)); last = -1; } playing = !playing; $('#rpPlay').textContent = playing ? '⏸ Pausa' : '▶ Reproducir'; };
    $('#rpRestart').onclick = () => { k = 0; v.splice(0, v.length, ...r.p.split('').map(Number)); last = -1; playing = true; $('#rpPlay').textContent = '⏸ Pausa'; draw(); };
  }

  /* ---------- Piezas de diseño ---------- */
  const DCOL = { easy: '#2fb98a', medium: '#2e86e8', hard: '#f59e0b', expert: '#e5566b', master: '#8b5cf6' };
  const DEMO = { easy: '🌱', medium: '⚡', hard: '🔥', expert: '💎', master: '👑' };
  const stars = (k) => '★'.repeat(DIFFS.indexOf(k) + 1) + '☆'.repeat(4 - DIFFS.indexOf(k));
  const shead = (ico, title, sub, col) => `<div class="shead"><div class="sico" style="--c:${col || 'var(--accent)'}">${ico}</div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>`;

  /* ---------- Bienvenida y prueba de nivel ---------- */
  const PL_K = [8, 12, 16, 20], PL_SPC = [15, 13, 11, 10];     // casillas por ronda y segundos por casilla
  const plLimit = (r) => PL_K[r] * PL_SPC[r];
  let plRes = [];
  function welcome() {
    openPage(`<div class="hero"><img src="icons/icon.svg" alt="" class="heroimg"></div>
      <h2 class="big-title">¡Hola! Soy <span>SudokuPro</span></h2>
      <div class="feats"><span>🚫 Sin anuncios</span><span>♾️ Mapas ilimitados</span><span>📴 Sin conexión</span></div>
      <div class="ask">¿Cómo quieres empezar?</div>
      <button class="choice c-green" id="wNew"><i>🌱</i><div><b>Soy nuevo</b><small>Empiezo desde Fácil</small></div><em>›</em></button>
      <button class="choice c-blue" id="wTest"><i>🎯</i><div><b>Ya he jugado</b><small>Prueba rápida para ir a mi nivel</small></div><em>›</em></button>`, true);
    $('#wNew').onclick = () => { S.onboarded = true; save(); closeSheet(); renderHome(); toast('¡Empecemos por Fácil! Gana 3 partidas para subir de nivel', 3500); };
    $('#wTest').onclick = placementIntro;
  }
  function placementIntro() {
    openPage(`${shead('🎯', 'Prueba de nivel', 'Hasta 4 rondas cortas. Sube de ronda si vas rápido y sin errores.')}
      <div class="steps">${DIFFS.slice(0, 4).map((k, i) => `<div class="step" style="--c:${DCOL[k]}"><i>${i + 1}</i><b>${LV[k].label}</b><small>${PL_K[i]} casillas</small></div>`).join('<span class="sline"></span>')}</div>
      <div class="rules"><div><i>⏱️</i><b>Rápido</b><small>Tiempo límite</small></div><div><i>🎯</i><b>1 error</b><small>Como máximo</small></div><div><i>🚫</i><b>Sin pistas</b><small>Ni notas auto</small></div></div>
      <button class="btn go" id="pGo">Empezar prueba</button><button class="btn ghost" id="pBack">Volver</button>`, true);
    $('#pGo').onclick = () => { plRes = []; startPlacement(0); };
    $('#pBack').onclick = () => (S.onboarded ? closeSheet() : welcome());
  }
  /* las últimas K casillas que resolvería la lógica: son las que el jugador deberá completar */
  function tailCells(e, puz, K) {
    const v = Array.from(puz), elim = new Int32Array(e.N), order = [];
    for (let g = 0; g < 400; g++) { const s = HINT.find(e, v, elim); if (!s) break; if (s.place) order.push(s.place.i); HINT.apply(s, v, elim); }
    const rest = []; for (let i = 0; i < e.N; i++) if (!puz[i] && !order.includes(i)) rest.push(i);
    return order.concat(rest).slice(-K);
  }
  function startPlacement(round) {
    openSheet('<h2>Ronda ' + (round + 1) + '/4</h2><p>Preparando tu puzzle…</p>', true);
    setTimeout(() => {
      const e = GEN.engine('classic'), diff = DIFFS[round], pz = e.generate(diff, null, 2000);
      const givens = Array.from(pz.solution); tailCells(e, pz.puzzle, PL_K[round]).forEach((i) => { givens[i] = 0; });
      closeSheet(); S.onboarded = true;
      beginGame(newState(givens, pz.solution, { variant: 'classic', diff, mode: 'placement', placement: { round }, hints: 0 }));
      toast('Ronda ' + (round + 1) + '/4: completa ' + PL_K[round] + ' casillas en ' + fmt(plLimit(round)) + ' (máx. 1 error)', 4000);
    }, 30);
  }
  function placementRound() {
    const r = G.placement.round, t = G.t, mist = G.mist, pass = mist <= 1 && t <= plLimit(r);
    plRes.push({ r, t, mist, pass }); S.game = null; save(); render();
    if (pass && r < 3) {
      openPage(`<h2>Ronda ${r + 1} superada ✅</h2><p>${fmt(t)} · ${mist} error${mist === 1 ? '' : 'es'}. Siguiente: <b>${LV[DIFFS[r + 1]].label}</b>.</p>
        <button class="btn" id="pNext">Siguiente ronda</button><button class="btn alt" id="pStop">Terminar aquí</button>`, true);
      $('#pNext').onclick = () => { closeSheet(); startPlacement(r + 1); };
      $('#pStop').onclick = () => placementFinish(r, 'Decidiste terminar la prueba.');
    } else if (pass) placementFinish(4, '¡Superaste las 4 rondas!');
    else placementFinish(r, mist > 1 ? 'Demasiados errores en la ronda ' + (r + 1) + '.' : 'Ronda ' + (r + 1) + ': completaste el puzzle, pero más lento que el tiempo de referencia (' + fmt(plLimit(r)) + ').');
  }
  function placementFinish(idx, why) {
    S.baseLevel = Math.max(S.baseLevel || 0, idx); S.onboarded = true; S.game = null; save();
    const rec = DIFFS[Math.min(idx, 3)];
    openPage(`<div class="medal" style="--c:${DCOL[rec]}"><span>${DEMO[rec]}</span></div>
      <div class="kicker">TU NIVEL</div><div class="lvname" style="color:${DCOL[rec]}">${LV[rec].label}</div>
      <p class="why">${why || ''}</p>
      <div class="rounds">${plRes.map((x) => `<div class="${x.pass ? 'ok' : 'no'}"><span>${x.pass ? '✅' : '❌'} ${LV[DIFFS[x.r]].label}</span><b>${fmt(x.t)} · ${x.mist} err.</b></div>`).join('')}</div>
      <div class="kicker">NIVELES DISPONIBLES</div>
      <div class="lvchips">${DIFFS.map((k, i) => `<span class="${i <= idx ? 'on' : ''}" style="--c:${DCOL[k]}">${i <= idx ? DEMO[k] : '🔒'} ${LV[k].label}</span>`).join('')}</div>
      <button class="btn go" id="pPlay">Jugar ${LV[rec].label}</button><button class="btn ghost" id="pHome">Ir al inicio</button>`, true);
    $('#pPlay').onclick = () => { closeSheet(); startGame({ diff: rec }); };
    $('#pHome').onclick = () => { closeSheet(); show('home'); };
    if (tab === 'game') G.over = true;
  }

  /* ---------- Modales ---------- */
  let locked = false;
  function openSheet(html, lock, full) { clearTimeout(closeSheet.h); $('#modal').classList.remove('closing'); locked = !!lock; const key = html.slice(0, 60), keep = $('#sheet').dataset.k === key && !$('#modal').classList.contains('hidden'), top = $('#sheet').scrollTop; $('#sheet').innerHTML = html; $('#sheet').dataset.k = key; $('#sheet').scrollTop = keep ? top : 0; $('#modal').classList.toggle('full', !!full); $('#modal').classList.remove('hidden');
    const big = $('#sheet div.big'); if (big && /^[\d.]+$/.test(big.textContent.trim())) countUp(big); }
  const openPage = (html, lock) => openSheet(html, lock, true);
  function closeSheet() {
    clearInterval(replayTimer); const m = $('#modal'); if (m.classList.contains('hidden')) return;
    if (reduced()) return m.classList.add('hidden');
    m.classList.add('closing'); clearTimeout(closeSheet.h); closeSheet.h = setTimeout(() => { m.classList.add('hidden'); m.classList.remove('closing'); }, 170);
  }
  function countUp(el) {
    const target = +el.textContent.replace(/\./g, ''); if (!target || reduced()) return;
    const t0 = performance.now(), dur = 900;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(target * e).toLocaleString('es'); if (k < 1) requestAnimationFrame(step); };
    el.textContent = '0'; requestAnimationFrame(step);
  }
  $('#modal').addEventListener('pointerdown', (e) => { if (e.target.id === 'modal' && !locked) closeSheet(); });
  $('#sheet').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeSheet(); });

  /* ---------- Ajustes y temas ---------- */
  const PALETTES = {
    azul:    { n: 'Azul',    c: '#2e86e8', l: ['#2e86e8', '#325aaf', '#bbdefb', '#c3d7ea'], d: ['#3d8bf0', '#6cb0ff', '#3a4558', '#2f3038'] },
    verde:   { n: 'Verde',   c: '#1faa72', l: ['#1faa72', '#17794f', '#bfe9d3', '#cde5da'], d: ['#2fb97f', '#5fd9a2', '#30493c', '#2b3a32'] },
    morado:  { n: 'Morado',  c: '#7c5ce0', l: ['#7c5ce0', '#5b3fc0', '#d9ccf7', '#e0d8f2'], d: ['#8d6cf0', '#b39bff', '#43375e', '#33303f'] },
    naranja: { n: 'Naranja', c: '#ee7a1a', l: ['#ee7a1a', '#c2570b', '#fbdcb8', '#f1dfcb'], d: ['#f08a2c', '#ffaa5c', '#574029', '#3a332a'] },
    rosa:    { n: 'Rosa',    c: '#e0457b', l: ['#e0457b', '#c02a62', '#f8cbdb', '#f0d6df'], d: ['#ea5b8c', '#ff86ad', '#5a2f40', '#3b2e34'] },
    grafito: { n: 'Grafito', c: '#4b5563', l: ['#4b5563', '#1f2937', '#d5d9df', '#e1e4e8'], d: ['#9ca3af', '#d1d5db', '#3c3f45', '#2f3135'] },
  };
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const isDark = () => S.settings.themeMode === 'dark' || (S.settings.themeMode === 'auto' && mq && mq.matches);
  function applyTheme() {
    const st = S.settings, dark = isDark(), b = document.body, pal = PALETTES[st.palette] || PALETTES.azul, c = dark ? pal.d : pal.l;
    b.classList.toggle('dark', dark); b.classList.toggle('hc', !!st.hc); b.classList.toggle('cb', !!st.cb); b.classList.toggle('bigd', !!st.bigDigits);
    [['--accent', c[0]], ['--blue', c[1]], ['--blue-d', c[1]], ['--user', c[1]], ['--sel', c[2]], ['--same', c[3]]].forEach(([k, v]) => b.style.setProperty(k, v));
    $('meta[name=theme-color]').content = dark ? '#0e0e10' : c[0];
    SND.setSfx(st.sound);
  }
  if (mq && mq.addEventListener) mq.addEventListener('change', applyTheme);

  const SET_GROUPS = [
    ['Juego', '🎮', '#2e86e8', [['hlUnits', '🔆', 'Resaltar fila, columna y caja'], ['hlSame', '🔢', 'Resaltar números iguales'], ['showErr', '🚨', 'Mostrar errores en rojo'], ['autoNotes', '✏️', 'Borrar notas automáticamente'],
      ['quick', '⚡', 'Modo rápido'], ['limit', '🛡️', 'Límite de 3 errores'], ['unlimitedHints', '💡', 'Pistas ilimitadas'], ['unlockAll', '🔓', 'Desbloquear todos los niveles'], ['timer', '⏱️', 'Mostrar cronómetro']]],
    ['Sonido', '🔊', '#8b5cf6', [['sound', '🔊', 'Efectos de sonido'], ['vibrate', '📳', 'Vibración'], ['music', '🎵', 'Música ambiental']]],
    ['Apariencia', '🎨', '#f59e0b', [['@themeMode', '🌓', 'Tema'], ['@palette', '🎨', 'Color'], ['bigDigits', '🔠', 'Números grandes'], ['hc', '◐', 'Alto contraste'], ['cb', '👁️', 'Modo daltónico']]],
  ];
  function settingsHTML() {
    return SET_GROUPS.map(([g, gi, gc, rows]) => `<div class="sgrp"><div class="sgh" style="--c:${gc}"><i>${gi}</i>${g}</div>` + rows.map(([k, ic, l]) => {
      const lab = `<span class="sl"><i class="si">${ic}</i>${l}</span>`;
      if (k === '@themeMode') return `<div class="set2">${lab}${chips('themeMode', [['auto', 'Auto'], ['light', '☀️'], ['dark', '🌙']], S.settings.themeMode)}</div>`;
      if (k === '@palette') return `<div class="set2">${lab}<div class="chips" data-chips="palette">${Object.keys(PALETTES).map((p) => `<button class="chip dot ${p === S.settings.palette ? 'on' : ''}" data-v="${p}" style="--c:${PALETTES[p].c}" aria-label="${PALETTES[p].n}" title="${PALETTES[p].n}"></button>`).join('')}</div></div>`;
      return `<div class="set" data-k="${k}">${lab}<span class="sw ${S.settings[k] ? 'on' : ''}"></span></div>`;
    }).join('') + '</div>').join('');
  }
  function bindSettings(root, redraw) {
    $$('.set', root).forEach((r) => r.onclick = () => {
      const k = r.dataset.k; S.settings[k] = !S.settings[k]; save();
      r.lastChild.classList.toggle('on', S.settings[k]);
      if (k === 'music') { SND.unlock(); SND.setMusic(S.settings.music); }
      applyTheme(); if (G && tab === 'game') render();
    });
    $$('[data-chips] .chip', root).forEach((b) => b.onclick = () => { S.settings[b.parentNode.dataset.chips] = b.dataset.v; save(); applyTheme(); redraw(); });
  }

  /* ---------- Copia de seguridad ---------- */
  const b64 = (buf) => { let s = ''; new Uint8Array(buf).forEach((b) => (s += String.fromCharCode(b))); return btoa(s); };
  async function packData() {
    const json = JSON.stringify(Object.assign({}, S, { game: null }));
    if (window.CompressionStream) {
      const cs = new CompressionStream('gzip'), w = cs.writable.getWriter(); w.write(new TextEncoder().encode(json)); w.close();
      return 'SP1:' + b64(await new Response(cs.readable).arrayBuffer());
    }
    return 'SP0:' + btoa(unescape(encodeURIComponent(json)));
  }
  async function unpackData(code) {
    code = (code || '').trim();
    if (code.startsWith('{')) return JSON.parse(code);
    if (code.startsWith('SP0:')) return JSON.parse(decodeURIComponent(escape(atob(code.slice(4)))));
    if (code.startsWith('SP1:')) {
      const bin = Uint8Array.from(atob(code.slice(4)), (c) => c.charCodeAt(0));
      const ds = new DecompressionStream('gzip'), w = ds.writable.getWriter(); w.write(bin); w.close();
      return JSON.parse(await new Response(ds.readable).text());
    }
    throw new Error('Código no válido');
  }
  async function exportFile() {
    const blob = new Blob([JSON.stringify(Object.assign({}, S, { game: null }), null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'sudokupro-' + dkey() + '.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function importData() {
    openSheet(`<h2>Importar progreso</h2><p>Pega el código que copiaste en otro dispositivo, o elige un archivo .json. Reemplaza los datos de este dispositivo.</p>
      <textarea id="impCode" rows="5" placeholder="SP1:…"></textarea><input type="file" id="impFile" accept=".json,application/json" class="file">
      <p class="err" id="impErr2"></p><button class="btn" id="impGo2">Importar</button><button class="btn alt" data-close>Cancelar</button>`);
    $('#impFile').onchange = async (e) => { const f = e.target.files[0]; if (f) $('#impCode').value = await f.text(); };
    $('#impGo2').onclick = async () => {
      try {
        const o = await unpackData($('#impCode').value);
        if (!o || typeof o !== 'object' || !o.settings) throw new Error();
        S = normalize(o); save(); applyTheme(); closeSheet(); renderMe(); toast('Progreso importado ✅');
      } catch (e) { $('#impErr2').textContent = 'No pude leer ese código o archivo.'; }
    };
  }

  /* ---------- Tab «Yo» ---------- */
  const RANKS = [[0, 'Novato', '🌱'], [10, 'Aprendiz', '📘'], [25, 'Jugador', '🎯'], [60, 'Veterano', '🧠'], [150, 'Leyenda', '👑']];
  function profileHTML() {
    const w = S.wins; let i = 0; RANKS.forEach((r, k) => { if (w >= r[0]) i = k; });
    const nx = RANKS[i + 1], pct = nx ? ((w - RANKS[i][0]) / (nx[0] - RANKS[i][0])) * 100 : 100;
    return `<div class="avatar">${RANKS[i][2]}</div><div class="pinfo"><div class="prank">${RANKS[i][1]}</div>
      <div class="bar"><i style="width:${pct}%"></i></div><small>${nx ? 'Faltan ' + (nx[0] - w) + ' victorias para ' + nx[1] : '¡Rango máximo!'}</small></div>
      <div class="pstats"><div><b>🔥 ${streakNow()}</b><span>Racha</span></div><div><b>🏆 ${w}</b><span>Victorias</span></div><div><b>⭐ ${S.best.toLocaleString('es')}</b><span>Mejor</span></div></div>`;
  }
  function renderMe() {
    const subs = [['sum', '📊', 'Resumen'], ['charts', '📈', 'Gráficas'], ['ach', '🏅', 'Logros'], ['set', '⚙️', 'Ajustes']];
    $('#meTabs').innerHTML = subs.map(([k, ic, l]) => `<button class="chip tab ${k === meSub ? 'on' : ''}" data-v="${k}"><i>${ic}</i><span>${l}</span></button>`).join('');
    $('#meProfile').innerHTML = profileHTML();
    $$('#meTabs .chip').forEach((b) => b.onclick = () => { meSub = b.dataset.v; renderMe(); });
    const body = $('#meBody'); const fv = renderMe.fv || '', fd = renderMe.fd || 'easy';
    const redraw = () => renderMe();
    const vchips = (cur) => chips('fv', [['', 'Todas'], ...Object.keys(VAR).map((k) => [k, VAR[k].label])], cur);
    const dchips = (cur, name) => chips(name, DIFFS.map((k) => [k, LV[k].label]), cur);
    if (meSub === 'sum') {
      body.innerHTML = `<div class="panel-card"><h3>Estadísticas</h3>${vchips(fv)}${ST.summary(S, fv, streakNow())}</div>
        <div class="panel-card"><h3>Niveles</h3>${DIFFS.map((k) => { const s = levelState(k); return s.open ? `<div class="goal ok"><span>🔓 ${LV[k].label}</span><div class="bar"><i style="width:100%"></i></div><b>✓</b></div>` : `<div class="goal"><span>🔒 ${LV[k].label}</span><div class="bar"><i style="width:${(s.have / s.need) * 100}%"></i></div><b>${s.have}/${s.need}</b></div>`; }).join('')}<p class="muted small">Gana ${UNLOCK_WINS} partidas en un nivel para desbloquear el siguiente. El reto diario siempre está disponible.</p></div>
        <div class="panel-card"><h3>Mejores 10 tiempos</h3>${dchips(fd, 'fd')}${ST.topTimes(S, fd, fv)}</div>
        <div class="panel-card"><h3>Últimas victorias</h3>${S.replays.length ? '<ul class="rlist">' + S.replays.map((r, i) => `<li><span>${LV[r.diff].label}${r.variant !== 'classic' ? ' · ' + VAR[r.variant].label : ''}</span><b>${fmt(r.t)}</b><button class="mini" data-r="${i}">▶ Ver</button></li>`).join('') + '</ul>' : '<p class="muted center">Cuando ganes una partida podrás ver su repetición aquí.</p>'}</div>`;
      $$('[data-r]', body).forEach((b) => b.onclick = () => openReplay(S.replays[+b.dataset.r]));
    } else if (meSub === 'charts') {
      const W = ST.wins(S, (h) => h.diff === fd && (!fv || h.variant === fv)).slice(-30).map((h) => h.t);
      const ws = ST.weekStart(), weeks = [];
      for (let k = 7; k >= 0; k--) { const a = new Date(ws); a.setDate(a.getDate() - 7 * k); const b = new Date(a); b.setDate(b.getDate() + 7); weeks.push({ l: a.getDate() + '/' + (a.getMonth() + 1), v: ST.wins(S, (h) => h.ts >= a.getTime() && h.ts < b.getTime()).length }); }
      const errs = []; let maxE = 0, maxD = 0; for (let d = 1; d <= 9; d++) { errs.push({ l: String(d), v: S.errs[d] || 0 }); if ((S.errs[d] || 0) > maxE) { maxE = S.errs[d]; maxD = d; } }
      errs.forEach((e) => { e.hot = maxE > 0 && +e.l === maxD; });
      body.innerHTML = `<div class="panel-card"><h3>Tiempos recientes</h3>${vchips(fv)}${dchips(fd, 'fd')}${ST.lineChart(W, { label: 'Tiempos recientes' })}</div>
        <div class="panel-card"><h3>Victorias por semana</h3>${ST.barChart(weeks, { label: 'Victorias por semana' })}</div>
        <div class="panel-card"><h3>Días jugados</h3>${ST.heatmap(S, 16)}</div>
        <div class="panel-card"><h3>¿En qué número fallas más?</h3>${maxE ? ST.barChart(errs, { label: 'Errores por dígito' }) + `<p class="muted small center">Fallas más al colocar el <b>${maxD}</b>. Revisa dónde puede ir con cuidado.</p>` : '<p class="muted center">Aún no hay errores registrados. ¡Bien!</p>'}</div>`;
    } else if (meSub === 'ach') {
      const goals = ST.weekGoals(S), got = Object.keys(S.ach).length;
      body.innerHTML = `<div class="panel-card"><h3>Metas de esta semana</h3>${goals.map((g) => `<div class="goal ${g.val >= g.max ? 'ok' : ''}"><span>${g.val >= g.max ? '✅ ' : ''}${g.n}</span><div class="bar"><i style="width:${(g.val / g.max) * 100}%"></i></div><b>${g.val}/${g.max}</b></div>`).join('')}<p class="muted small">Se reinician cada lunes.</p></div>
        <div class="panel-card"><h3>Logros ${got}/${ST.ACH.length}</h3><div class="achs">${ST.ACH.map((a) => `<div class="ach ${S.ach[a.id] ? 'on' : ''}" title="${a.d}"><i>${a.ico}</i><b>${a.n}</b><small>${a.d}</small></div>`).join('')}</div></div>`;
    } else {
      body.innerHTML = `<div class="panel-card"><h3>Ajustes</h3>${settingsHTML()}</div>
        <div class="panel-card"><h3>Mis datos</h3><p class="muted">Todo se guarda solo en este dispositivo. Pasa tu progreso a otro con un código o un archivo.</p>
        <div class="two"><button class="btn alt" id="dCopy">📋 Copiar código</button><button class="btn alt" id="dFile">💾 Descargar</button></div>
        <button class="btn alt" id="dImp">📥 Importar progreso</button><button class="btn alt" id="dTest">🎯 Repetir prueba de nivel</button><button class="pill danger" id="btnReset">Borrar todos mis datos</button></div>`;
      bindSettings(body, redraw);
      $('#dCopy').onclick = async () => toast((await copyText(await packData())) ? 'Código copiado 📋 Pégalo en el otro dispositivo' : 'No pude copiar');
      $('#dFile').onclick = exportFile; $('#dImp').onclick = importData; $('#dTest').onclick = placementIntro;
      $('#btnReset').onclick = () => {
        openSheet('<h2>¿Borrar todo?</h2><p>Se eliminarán estadísticas, logros, retos y la partida guardada.</p><button class="btn" id="yes" style="background:#e55c6c">Sí, borrar</button><button class="btn alt" data-close>Cancelar</button>');
        $('#yes').onclick = () => { S = defaults(); G = null; save(); applyTheme(); closeSheet(); renderMe(); welcome(); };
      };
    }
    $$('[data-chips=fv] .chip', body).forEach((b) => b.onclick = () => { renderMe.fv = b.dataset.v; renderMe(); });
    $$('[data-chips=fd] .chip', body).forEach((b) => b.onclick = () => { renderMe.fd = b.dataset.v; renderMe(); });
  }

  /* ---------- Menú de partida ---------- */
  function gameMenu() {
    if (G && !G.over) { G.paused = true; HS = null; render(); }
    openPage(`${shead('☰', 'Menú de partida')}
      <button class="lv dl" id="mCheck" style="--c:#2fb98a"><span class="dbadge">✅</span><span class="dtxt"><b>Verificar tablero</b><small>¿Voy bien?</small></span></button>
      <button class="lv dl" id="mNotes" style="--c:#2e86e8"><span class="dbadge">✏️</span><span class="dtxt"><b>Notas automáticas</b><small>Candidatos de cada casilla</small></span></button>
      <button class="lv dl" id="mShareP" style="--c:#8b5cf6"><span class="dbadge">📤</span><span class="dtxt"><b>Compartir puzzle</b><small>Enlace para retar a un amigo</small></span></button>
      <button class="lv dl" id="mRestart" style="--c:#f59e0b"><span class="dbadge">↺</span><span class="dtxt"><b>Reiniciar</b><small>Mismo puzzle desde cero</small></span></button>
      <button class="lv dl" id="mSet" style="--c:#64748b"><span class="dbadge">⚙️</span><span class="dtxt"><b>Ajustes</b><small>Tema, sonido, ayudas…</small></span></button>
      <button class="btn go" id="mBack">Volver al juego</button>`, true);
    const resume0 = () => { closeSheet(); if (G && !G.over) { G.paused = false; render(); } };
    $('#mBack').onclick = resume0;
    $('#mCheck').onclick = () => { resume0(); checkBoard(); };
    $('#mNotes').onclick = () => { resume0(); autoNotes(); };
    $('#mShareP').onclick = () => { sharePuzzle(G); };
    $('#mRestart').onclick = () => { closeSheet(); restartGame(); };
    $('#mSet').onclick = () => {
      const draw = () => { openPage(shead('⚙️', 'Ajustes') + settingsHTML() + '<button class="btn go" id="sClose">Listo</button>', true); bindSettings($('#sheet'), draw); $('#sClose').onclick = resume0; };
      draw();
    };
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
    startGame({ diff: dailyLevel(k), seed: 'daily-' + k, daily: k });
  }

  /* ---------- Distribución ---------- */
  function layout() {
    if (!E) return;
    const g = $('#gamebody'), game = $('#game'), n = E.n;
    const w = g.clientWidth, h = g.clientHeight, land = w / Math.max(h, 1) > 1.2;
    const short = land && h < 520;   // teléfono en horizontal
    game.classList.toggle('port', !land);
    game.classList.toggle('short', short);
    let bs = short ? Math.min(h - 14, w * 0.5) : land ? Math.min(h - 24, w * 0.6) : Math.min(w - 16, h - 330);
    bs = Math.max(short ? 160 : 250, Math.min(bs, 820));
    bs = Math.floor(bs / n) * n;
    const r = document.documentElement.style;
    r.setProperty('--bs', bs + 'px'); r.setProperty('--cs', bs / n + 'px');
  }
  addEventListener('resize', () => { if (tab === 'game') layout(); });
  addEventListener('orientationchange', () => setTimeout(() => tab === 'game' && layout(), 200));

  /* ---------- Eventos ---------- */
  $('#btnNew').onclick = askNew;
  $('#btnDaily').onclick = () => startDaily(dkey());
  $('#btnDaily2').onclick = () => startDaily(dkey());
  $('#btnContinue').onclick = resume;
  $('#btnStats').onclick = () => { meSub = 'sum'; show('me'); };
  $$('#tabs button').forEach((b) => b.onclick = () => show(b.dataset.tab));
  $('#btnBack').onclick = () => {
    if (G && G.placement && !G.over) {
      G.paused = true; render();
      openSheet('<h2>¿Salir de la prueba?</h2><p>Si sales ahora no cambiará tu nivel actual.</p><button class="btn" id="pKeep">Seguir con la prueba</button><button class="btn alt" id="pQuit">Salir</button>', true);
      $('#pKeep').onclick = () => { closeSheet(); G.paused = false; render(); };
      $('#pQuit').onclick = () => { G.over = true; S.game = null; save(); closeSheet(); show('home'); };
      return;
    }
    if (G && !G.over) { G.paused = true; save(); } HS = null; show('home'); };
  $('#btnPause').onclick = () => togglePause();
  $('#btnResume').onclick = () => togglePause(false);
  $('#btnGear').onclick = gameMenu;
  $('#tUndo').onclick = undo; $('#tErase').onclick = erase; $('#tHint').onclick = hint;
  $('#tNotes').onclick = () => { if (G && !G.over) { G.notes = !G.notes; render(); } };
  $('#calPrev').onclick = () => { cal.setMonth(cal.getMonth() - 1); renderDaily(); };
  $('#calNext').onclick = () => { cal.setMonth(cal.getMonth() + 1); renderDaily(); };

  addEventListener('keydown', (e) => {
    if (tab !== 'game' || !G || G.over || !$('#modal').classList.contains('hidden') || e.target.tagName === 'TEXTAREA') return;
    const k = e.key;
    if (/^[1-9]$/.test(k) && +k <= E.n) numPress(+k);
    else if (k === 'Backspace' || k === 'Delete' || k === '0') erase();
    else if (k === 'n' || k === 'N') { G.notes = !G.notes; render(); }
    else if (k === 'h' || k === 'H') hint();
    else if (k === 'a' || k === 'A') autoNotes();
    else if (k === 'p' || k === 'P') togglePause();
    else if (k === 'Escape') { if (HS) closeHint(); }
    else if (((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z') || k === 'z') undo();
    else if (k.startsWith('Arrow')) {
      e.preventDefault(); const i = G.sel < 0 ? (E.N / 2) | 0 : G.sel; let r = E.ROW(i), c = E.COL(i), n = E.n;
      if (k === 'ArrowUp') r = (r + n - 1) % n; if (k === 'ArrowDown') r = (r + 1) % n;
      if (k === 'ArrowLeft') c = (c + n - 1) % n; if (k === 'ArrowRight') c = (c + 1) % n;
      G.sel = r * n + c; render();
    }
  });

  /* ---------- Cronómetro y persistencia ---------- */
  setInterval(() => {
    if (tab === 'game' && G && !G.over && !G.paused && !document.hidden && $('#modal').classList.contains('hidden')) {
      G.t++; updateClock();
      if (G.limitSec && G.t >= G.limitSec) { G.t = G.limitSec; updateClock(); save(); return gameOver('time'); }
      if (G.t % 5 === 0) save();
    }
  }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G && !G.over) save(); SND.setMusic(false); } else if (S.settings.music) SND.setMusic(true); });
  addEventListener('pagehide', save);
  addEventListener('pointerdown', () => { if (S.settings.music && !SND.started) { SND.started = true; SND.setMusic(true); } }, { once: true });

  /* ---------- Enlaces de puzzle (#p=...&v=...) ---------- */
  function handleHash() {
    const m = location.hash.match(/p=([0-9.]+)(?:&v=(\w+))?/);
    if (!m) return false;
    history.replaceState(null, '', location.pathname + location.search);
    const err = startImported(m[1], m[2]);
    if (err) { show('home'); toast(err, 3500); }
    return !err;
  }

  /* ---------- Arranque ---------- */
  applyTheme(); show('home');
  const linked = handleHash();
  if (!S.onboarded && !linked) welcome();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const hadController = !!navigator.serviceWorker.controller;
    let pendingReload = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) return;            // primera instalación: nada que recargar
      save();
      if (tab === 'game') { pendingReload = true; toast('Nueva versión lista: se aplicará al volver al inicio', 3500); } else location.reload();
    });
    document.addEventListener('click', (e) => { if (pendingReload && e.target.closest('#btnBack')) setTimeout(() => location.reload(), 150); });
    addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {}));
  }
  window.__sudoku = { get G() { return G; }, get S() { return S; }, startGame, input, render, startPractice, win, openReplay, hint, applyHint, startImported, welcome, placementIntro, startPlacement };
})();
