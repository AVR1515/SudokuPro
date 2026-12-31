/* SudokuPro – motor genérico: solucionador, generador y graduación para varias variantes
 * (Clásico 9×9, Diagonal 9×9 y Mini 6×6). Sin dependencias. */
(function (root) {
  'use strict';

  const VARIANTS = {
    classic:  { label: 'Clásico',   n: 9, bh: 3, bw: 3, diag: false, desc: '9×9 tradicional' },
    diagonal: { label: 'Diagonal',  n: 9, bh: 3, bw: 3, diag: true,  desc: 'Las dos diagonales también sin repetir' },
    mini:     { label: 'Mini 6×6',  n: 6, bh: 2, bw: 3, diag: false, desc: 'Rápido y perfecto para empezar' },
  };
  const LEVELS = {
    easy: { label: 'Fácil' }, medium: { label: 'Medio' }, hard: { label: 'Difícil' },
    expert: { label: 'Experto' }, master: { label: 'Maestro' },
  };
  const CLUES = {
    9: { easy: [40, 45], medium: [34, 38], hard: [29, 33], expert: [25, 28], master: [22, 25] },
    6: { easy: [22, 25], medium: [18, 21], hard: [15, 17], expert: [13, 14], master: [11, 12] },
  };
  const REQ = {
    easy: { maxLevel: 0 }, medium: { maxLevel: 1 }, hard: { minLevel: 1 },
    expert: { minLevel: 2 }, master: { minLevel: 2 },
  };

  /* PRNG con semilla (reto diario reproducible) */
  function hashSeed(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const makeRng = (seed) => (seed == null ? Math.random : mulberry32(hashSeed(String(seed))()));
  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

  const POP = new Uint8Array(1 << 12);
  for (let i = 1; i < POP.length; i++) POP[i] = POP[i >> 1] + (i & 1);

  const cache = {};
  function engine(key) {
    key = VARIANTS[key] ? key : 'classic';
    if (cache[key]) return cache[key];
    const V = VARIANTS[key], n = V.n, N = n * n, ALL = (1 << n) - 1;
    const ROW = (i) => (i / n) | 0, COL = (i) => i % n;
    const BOX = (i) => ((ROW(i) / V.bh) | 0) * (n / V.bw) + ((COL(i) / V.bw) | 0);

    /* unidades: filas, columnas, cajas (+ diagonales) */
    const units = [];
    for (let r = 0; r < n; r++) units.push({ type: 'row', idx: r, cells: [...Array(n)].map((_, c) => r * n + c) });
    for (let c = 0; c < n; c++) units.push({ type: 'col', idx: c, cells: [...Array(n)].map((_, r) => r * n + c) });
    const nb = N / n;
    for (let b = 0; b < nb; b++) units.push({ type: 'box', idx: b, cells: [...Array(N).keys()].filter((i) => BOX(i) === b) });
    if (V.diag) {
      units.push({ type: 'diag', idx: 0, cells: [...Array(n)].map((_, k) => k * n + k) });
      units.push({ type: 'diag', idx: 1, cells: [...Array(n)].map((_, k) => k * n + (n - 1 - k)) });
    }
    const unitsOf = [...Array(N)].map(() => []);
    units.forEach((u, id) => u.cells.forEach((c) => unitsOf[c].push(id)));
    const peers = unitsOf.map((us, i) => {
      const s = new Set(); us.forEach((u) => units[u].cells.forEach((c) => c !== i && s.add(c))); return [...s];
    });
    const onDiag = (i) => V.diag && (ROW(i) === COL(i) || ROW(i) + COL(i) === n - 1);

    /* Cuenta soluciones (hasta limit) con backtracking + MRV */
    function solve(grid, limit, rnd) {
      const masks = new Int32Array(units.length);
      const cells = Int8Array.from(grid);
      for (let i = 0; i < N; i++) {
        const v = cells[i]; if (!v) continue;
        const b = 1 << (v - 1);
        for (const u of unitsOf[i]) { if (masks[u] & b) return { count: 0, solution: null }; masks[u] |= b; }
      }
      let count = 0, solution = null;
      (function rec() {
        let best = -1, bestMask = 0, bestCnt = 99;
        for (let i = 0; i < N; i++) {
          if (cells[i]) continue;
          let used = 0; for (const u of unitsOf[i]) used |= masks[u];
          const m = ALL & ~used, c = POP[m];
          if (c === 0) return;
          if (c < bestCnt) { best = i; bestMask = m; bestCnt = c; if (c === 1) break; }
        }
        if (best < 0) { count++; if (!solution) solution = Int8Array.from(cells); return; }
        const digits = []; for (let d = 0; d < n; d++) if (bestMask & (1 << d)) digits.push(d);
        if (rnd) shuffle(digits, rnd);
        for (const d of digits) {
          const bit = 1 << d;
          cells[best] = d + 1; for (const u of unitsOf[best]) masks[u] |= bit;
          rec();
          cells[best] = 0; for (const u of unitsOf[best]) masks[u] &= ~bit;
          if (count >= limit) return;
        }
      })();
      return { count, solution };
    }

    /* Nivel lógico: 0 = naked singles, 1 = + hidden singles, 2 = requiere más */
    function logicLevel(grid) {
      const g = Int8Array.from(grid), masks = new Int32Array(units.length);
      let empty = 0;
      for (let i = 0; i < N; i++) { if (g[i]) { for (const u of unitsOf[i]) masks[u] |= 1 << (g[i] - 1); } else empty++; }
      const cand = (i) => { let used = 0; for (const u of unitsOf[i]) used |= masks[u]; return ALL & ~used; };
      const put = (i, d) => { g[i] = d + 1; for (const u of unitsOf[i]) masks[u] |= 1 << d; empty--; };
      let hidden = false;
      while (empty > 0) {
        let progress = false;
        for (let i = 0; i < N; i++) {
          if (g[i]) continue;
          const m = cand(i); if (!m) return 2;
          if (POP[m] === 1) { put(i, 31 - Math.clz32(m)); progress = true; }
        }
        if (progress) continue;
        outer: for (const U of units) {
          for (let d = 0; d < n; d++) {
            let spot = -1, cnt = 0;
            for (const i of U.cells) { if (!g[i] && (cand(i) & (1 << d))) { spot = i; cnt++; if (cnt > 1) break; } }
            if (cnt === 1) { put(spot, d); hidden = true; progress = true; break outer; }
          }
        }
        if (!progress) return 2;
      }
      return hidden ? 1 : 0;
    }

    function generate(difficulty, seed, budgetMs) {
      const clues = (CLUES[n][difficulty] || CLUES[n].easy), req = REQ[difficulty] || {};
      const rnd = makeRng(seed), deadline = Date.now() + (budgetMs || 2500);
      let best = null;
      for (let attempt = 0; attempt < 80; attempt++) {
        const solution = solve(new Int8Array(N), 1, rnd).solution;
        const target = clues[0] + ((rnd() * (clues[1] - clues[0] + 1)) | 0);
        const grid = Int8Array.from(solution);
        let left = N;
        const order = shuffle([...Array(Math.ceil(N / 2)).keys()], rnd);
        for (const a of order) {
          const b = N - 1 - a, removed = a === b ? 1 : 2;
          if (left - removed < target) continue;
          const sa = grid[a], sb = grid[b];
          grid[a] = 0; grid[b] = 0;
          let ok = solve(grid, 2).count === 1;
          if (ok && req.maxLevel !== undefined) ok = logicLevel(grid) <= req.maxLevel;
          if (ok) left -= removed; else { grid[a] = sa; grid[b] = sb; }
          if (left <= target) break;
        }
        const level = logicLevel(grid);
        const minLevel = n === 9 ? req.minLevel : undefined;
        const cand = { puzzle: grid, solution, difficulty, variant: key, clues: left, level };
        if (left <= clues[1] + 2 && (minLevel === undefined || level >= minLevel)) return cand;
        if (!best || left < best.clues) best = cand;
        if (Date.now() > deadline) break;
      }
      return best;
    }

    return (cache[key] = { key, n, N, ALL, V, ROW, COL, BOX, units, unitsOf, peers, onDiag, solve, logicLevel, generate, POP });
  }

  const api = { engine, VARIANTS, LEVELS, makeRng, shuffle, POP };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SudokuGen = api;
})(typeof self !== 'undefined' ? self : this);
