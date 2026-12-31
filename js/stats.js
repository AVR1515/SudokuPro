/* SudokuPro – estadísticas, gráficas SVG, logros y metas semanales (todo local). */
(function (root) {
  'use strict';
  const DIFFS = ['easy', 'medium', 'hard', 'expert', 'master'];
  const DL = { easy: 'Fácil', medium: 'Medio', hard: 'Difícil', expert: 'Experto', master: 'Maestro' };
  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (t) => (t >= 3600 ? Math.floor(t / 3600) + ':' : '') + pad(Math.floor(t / 60) % 60) + ':' + pad(t % 60);
  const dkey = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const weekStart = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  const wins = (S, f) => S.history.filter((h) => h.res === 'W' && (!f || f(h)));
  const isClean = (h) => h.mist === 0 && !h.hints;

  /* ---------- Logros ---------- */
  function ctxOf(S) {
    const W = wins(S), byDiff = {}, byVar = {}, byMode = {};
    W.forEach((h) => { byDiff[h.diff] = (byDiff[h.diff] || 0) + 1; byVar[h.variant] = (byVar[h.variant] || 0) + 1; byMode[h.mode] = (byMode[h.mode] || 0) + 1; });
    const easy = W.filter((h) => h.diff === 'easy' && h.variant === 'classic');
    return {
      wins: S.wins || W.length, clean: W.filter(isClean).length, bestStreak: S.streak.best || S.streak.n || 0,
      byDiff, byVar, byMode, daily: Object.keys(S.daily).length, marathons: S.marathons || 0,
      fastEasy: easy.length ? Math.min(...easy.map((h) => h.t)) : 1e9,
      learn: Object.keys(S.tech || {}).filter((k) => !/single|reveal/.test(k)).length, practice: S.practiceDone || 0,
    };
  }
  const ACH = [
    ['first', '🌱', 'Primer paso', 'Gana tu primera partida', (c) => c.wins >= 1],
    ['w10', '🔟', 'Constante', 'Gana 10 partidas', (c) => c.wins >= 10],
    ['w50', '🏅', 'Veterano', 'Gana 50 partidas', (c) => c.wins >= 50],
    ['w100', '💯', 'Centenario', 'Gana 100 partidas', (c) => c.wins >= 100],
    ['w500', '👑', 'Leyenda', 'Gana 500 partidas', (c) => c.wins >= 500],
    ['clean1', '✨', 'Impecable', 'Gana sin errores ni pistas', (c) => c.clean >= 1],
    ['clean25', '💎', 'Pulcritud', '25 victorias sin errores ni pistas', (c) => c.clean >= 25],
    ['str3', '🔥', 'En racha', 'Racha de 3 días', (c) => c.bestStreak >= 3],
    ['str7', '🔥', 'Semana perfecta', 'Racha de 7 días', (c) => c.bestStreak >= 7],
    ['str30', '☄️', 'Imparable', 'Racha de 30 días', (c) => c.bestStreak >= 30],
    ['hard', '🧠', 'Pensador', 'Gana en Difícil', (c) => c.byDiff.hard >= 1],
    ['expert', '🎓', 'Experto', 'Gana en Experto', (c) => c.byDiff.expert >= 1],
    ['master', '🏆', 'Maestro', 'Gana en Maestro', (c) => c.byDiff.master >= 1],
    ['speed', '⚡', 'Relámpago', 'Fácil clásico en menos de 4 minutos', (c) => c.fastEasy < 240],
    ['daily7', '📅', 'Fiel al reto', 'Completa 7 retos diarios', (c) => c.daily >= 7],
    ['daily30', '🗓️', 'Calendario lleno', 'Completa 30 retos diarios', (c) => c.daily >= 30],
    ['diag', '❎', 'Diagonal', 'Gana una partida Diagonal', (c) => c.byVar.diagonal >= 1],
    ['mini', '🧩', 'Pequeño gran reto', 'Gana una partida Mini 6×6', (c) => c.byVar.mini >= 1],
    ['timed', '⏱️', 'Contra el reloj', 'Gana una partida Contrarreloj', (c) => c.byMode.timed >= 1],
    ['flawless', '🎯', 'Sin margen', 'Gana una partida Sin errores', (c) => c.byMode.flawless >= 1],
    ['marathon', '🏃', 'Maratonista', 'Completa un Maratón de 5', (c) => c.marathons >= 1],
    ['learn', '💡', 'Aprendiz', 'Usa una pista que explique una técnica avanzada', (c) => c.learn >= 1],
    ['practice', '🏋️', 'Entrenamiento', 'Completa un ejercicio de técnica', (c) => c.practice >= 1],
  ].map(([id, ico, n, d, t]) => ({ id, ico, n, d, t }));

  function checkAchievements(S) {
    const c = ctxOf(S), fresh = [];
    S.ach = S.ach || {};
    ACH.forEach((a) => { if (!S.ach[a.id] && a.t(c)) { S.ach[a.id] = dkey(); fresh.push(a); } });
    return fresh;
  }

  /* ---------- Metas semanales ---------- */
  const GOALS = [
    ['g1', 'Gana 5 partidas', 5, (w) => w.length],
    ['g2', 'Completa 3 retos diarios', 3, (w) => w.filter((h) => h.daily).length],
    ['g3', 'Gana 2 partidas sin errores', 2, (w) => w.filter((h) => h.mist === 0).length],
    ['g4', 'Gana una partida Difícil o superior', 1, (w) => (w.some((h) => ['hard', 'expert', 'master'].includes(h.diff)) ? 1 : 0)],
  ];
  function weekGoals(S) {
    const start = weekStart().getTime();
    const w = wins(S, (h) => h.ts >= start);
    return GOALS.map(([id, n, max, f]) => ({ id, n, max, val: Math.min(max, f(w)) }));
  }

  /* ---------- Gráficas SVG ---------- */
  function lineChart(values, opts) {
    opts = opts || {};
    if (values.length < 2) return '<p class="muted center">Juega al menos 2 partidas para ver la tendencia.</p>';
    const W = 520, H = 190, L = 44, R = 10, T = 14, B = 22;
    const mn = Math.min(...values), mx = Math.max(...values), rng = Math.max(1, mx - mn);
    const x = (i) => L + (i * (W - L - R)) / (values.length - 1), y = (v) => T + (1 - (v - mn) / rng) * (H - T - B);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const pts = values.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ');
    return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(opts.label || 'Gráfica')}">
      <line x1="${L}" x2="${W - R}" y1="${y(avg)}" y2="${y(avg)}" stroke="var(--muted)" stroke-dasharray="4 4" opacity=".6"/>
      <text x="${L - 6}" y="${T + 4}" text-anchor="end" class="ct">${fmt(mx)}</text>
      <text x="${L - 6}" y="${H - B + 4}" text-anchor="end" class="ct">${fmt(mn)}</text>
      <text x="${W - R}" y="${y(avg) - 5}" text-anchor="end" class="ct">media ${fmt(Math.round(avg))}</text>
      <polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>
      ${values.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3.6" fill="var(--accent)"/>`).join('')}
      <text x="${L}" y="${H - 4}" class="ct">más antigua</text><text x="${W - R}" y="${H - 4}" text-anchor="end" class="ct">reciente</text></svg>`;
  }
  function barChart(items, opts) {
    opts = opts || {};
    const W = 520, H = 170, L = 8, B = 26, T = 18, gap = 8, mx = Math.max(1, ...items.map((i) => i.v));
    const bw = (W - L * 2 - gap * (items.length - 1)) / items.length;
    return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(opts.label || 'Barras')}">` + items.map((it, k) => {
      const h = (it.v / mx) * (H - T - B), x = L + k * (bw + gap);
      return `<rect x="${x}" y="${H - B - h}" width="${bw}" height="${Math.max(h, it.v ? 2 : 0)}" rx="4" fill="${it.hot ? 'var(--err)' : 'var(--accent)'}" opacity="${it.v ? 1 : .25}"/>
        <text x="${x + bw / 2}" y="${H - B - h - 4}" text-anchor="middle" class="ct">${it.v || ''}</text>
        <text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" class="ct">${esc(it.l)}</text>`;
    }).join('') + '</svg>';
  }
  function heatmap(S, weeks) {
    weeks = weeks || 16;
    const counts = {}; wins(S).forEach((h) => { counts[h.d] = (counts[h.d] || 0) + 1; });
    const start = weekStart(); start.setDate(start.getDate() - 7 * (weeks - 1));
    const cell = 18, g = 4, W = 28 + weeks * (cell + g), H = 7 * (cell + g) + 8;
    let out = `<svg viewBox="0 0 ${W} ${H}" class="chart heat" role="img" aria-label="Mapa de calor de días jugados">`;
    ['L', 'M', 'X', 'J', 'V', 'S', 'D'].forEach((l, r) => { out += `<text x="0" y="${r * (cell + g) + 14}" class="ct">${l}</text>`; });
    const today = dkey();
    for (let w = 0; w < weeks; w++) for (let r = 0; r < 7; r++) {
      const d = new Date(start); d.setDate(d.getDate() + w * 7 + r); const k = dkey(d);
      if (k > today) continue;
      const c = counts[k] || 0, op = c ? Math.min(1, 0.3 + c * 0.2) : 0.1;
      out += `<rect x="${28 + w * (cell + g)}" y="${r * (cell + g)}" width="${cell}" height="${cell}" rx="4" fill="${c ? 'var(--accent)' : 'var(--muted)'}" opacity="${op}"><title>${k}: ${c} victoria(s)</title></rect>`;
    }
    return out + '</svg>';
  }

  /* ---------- Resumen ---------- */
  function summary(S, filter, streakNow) {
    const H = S.history.filter((h) => !filter || h.variant === filter);
    const W = H.filter((h) => h.res === 'W'), L = H.filter((h) => h.res === 'L');
    const totalT = W.reduce((a, h) => a + h.t, 0), clean = W.filter(isClean).length;
    const rate = W.length + L.length ? Math.round((W.length / (W.length + L.length)) * 100) : 0;
    const TI = { 'Victorias': ['🏆', '#f59e0b'], '% victorias': ['📈', '#2fb98a'], 'Racha actual': ['🔥', '#ef6c35'], 'Mejor racha': ['⚡', '#e5566b'], 'Mejor puntuación': ['⭐', '#8b5cf6'], 'Tiempo jugado': ['⏳', '#2e86e8'], 'Sin errores ni pistas': ['✨', '#14b8a6'], 'Maratones': ['🏃', '#64748b'] };
    const tile = (l, v) => `<div class="tile" style="--c:${TI[l][1]}"><i>${TI[l][0]}</i><b>${v}</b><span>${l}</span></div>`;
    let h = '<div class="tiles">' +
      tile('Victorias', W.length) + tile('% victorias', rate + '%') + tile('Racha actual', streakNow || 0) +
      tile('Mejor racha', S.streak.best || 0) + tile('Mejor puntuación', (S.best || 0).toLocaleString('es')) +
      tile('Tiempo jugado', totalT >= 3600 ? Math.floor(totalT / 3600) + ' h ' + Math.floor(totalT / 60) % 60 + ' m' : Math.floor(totalT / 60) + ' min') +
      tile('Sin errores ni pistas', clean) + tile('Maratones', S.marathons || 0) + '</div>';
    h += '<table class="tbl"><tr><th>Nivel</th><th>Jug.</th><th>Gan.</th><th>Mejor</th><th>Media</th><th>Limpio</th></tr>';
    DIFFS.forEach((d) => {
      const w = W.filter((x) => x.diff === d), l = L.filter((x) => x.diff === d), cl = w.filter(isClean);
      h += `<tr><td>${DL[d]}</td><td>${w.length + l.length}</td><td>${w.length}</td><td>${w.length ? fmt(Math.min(...w.map((x) => x.t))) : '—'}</td>
        <td>${w.length ? fmt(Math.round(w.reduce((a, x) => a + x.t, 0) / w.length)) : '—'}</td><td>${cl.length ? fmt(Math.min(...cl.map((x) => x.t))) : '—'}</td></tr>`;
    });
    return h + '</table><p class="muted small">«Limpio» = mejor tiempo sin errores ni pistas.</p>';
  }
  function topTimes(S, diff, filter) {
    const w = wins(S, (h) => h.diff === diff && (!filter || h.variant === filter)).sort((a, b) => a.t - b.t).slice(0, 10);
    if (!w.length) return '<p class="muted center">Aún no hay victorias en este nivel.</p>';
    return '<ol class="top">' + w.map((h, i) => `<li><span>${i + 1}</span><b>${fmt(h.t)}</b><em>${h.d}${isClean(h) ? ' · ✨' : ''}${h.mode !== 'normal' ? ' · ' + h.mode : ''}</em></li>`).join('') + '</ol>';
  }

  root.SudokuStats = { DIFFS, DL, fmt, dkey, weekStart, wins, isClean, ACH, checkAchievements, weekGoals, lineChart, barChart, heatmap, summary, topTimes, esc };
})(typeof self !== 'undefined' ? self : this);
