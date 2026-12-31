/* SudokuPro – generador y solucionador de Sudoku (sin dependencias).
 * Genera tableros ilimitados con solución ÚNICA y dificultad graduada. */
(function (root) {
  'use strict';

  const ALL = 0x1ff;
  const POP = new Uint8Array(512);
  for (let i = 1; i < 512; i++) POP[i] = POP[i >> 1] + (i & 1);
  const ROW = (i) => (i / 9) | 0, COL = (i) => i % 9;
  const BOX = (i) => (((i / 27) | 0) * 3) + (((i % 9) / 3) | 0);

  const PEERS = [];
  for (let i = 0; i < 81; i++) {
    const s = new Set();
    for (let j = 0; j < 81; j++) {
      if (j !== i && (ROW(j) === ROW(i) || COL(j) === COL(i) || BOX(j) === BOX(i))) s.add(j);
    }
    PEERS.push([...s]);
  }

  /* PRNG con semilla (reto diario reproducible) */
  function hashSeed(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return () => {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return (h ^= h >>> 16) >>> 0;
    };
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeRng(seed) {
    return seed == null ? Math.random : mulberry32(hashSeed(String(seed))());
  }
  function shuffle(a, rnd) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = (rnd() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* Cuenta soluciones (hasta `limit`) con backtracking + MRV. */
  function solve(grid, limit, rnd) {
    const rows = new Int16Array(9), cols = new Int16Array(9), boxes = new Int16Array(9);
    const cells = Int8Array.from(grid);
    for (let i = 0; i < 81; i++) {
      const v = cells[i];
      if (v) {
        const b = 1 << (v - 1);
        if ((rows[ROW(i)] | cols[COL(i)] | boxes[BOX(i)]) & b) return { count: 0, solution: null };
        rows[ROW(i)] |= b; cols[COL(i)] |= b; boxes[BOX(i)] |= b;
      }
    }
    let count = 0, solution = null;
    (function rec() {
      let best = -1, bestMask = 0, bestCnt = 10;
      for (let i = 0; i < 81; i++) {
        if (cells[i]) continue;
        const m = ALL & ~(rows[ROW(i)] | cols[COL(i)] | boxes[BOX(i)]);
        const c = POP[m];
        if (c === 0) return;
        if (c < bestCnt) { best = i; bestMask = m; bestCnt = c; if (c === 1) break; }
      }
      if (best < 0) { count++; if (!solution) solution = Int8Array.from(cells); return; }
      const digits = [];
      for (let d = 0; d < 9; d++) if (bestMask & (1 << d)) digits.push(d);
      if (rnd) shuffle(digits, rnd);
      const r = ROW(best), c = COL(best), b = BOX(best);
      for (const d of digits) {
        const bit = 1 << d;
        cells[best] = d + 1; rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
        rec();
        cells[best] = 0; rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit;
        if (count >= limit) return;
      }
    })();
    return { count, solution };
  }

  /* Nivel lógico: 0 = solo "naked singles", 1 = + "hidden singles", 2 = requiere más. */
  function logicLevel(grid) {
    const g = Int8Array.from(grid);
    const rows = new Int16Array(9), cols = new Int16Array(9), boxes = new Int16Array(9);
    let empty = 0;
    for (let i = 0; i < 81; i++) {
      if (g[i]) { const b = 1 << (g[i] - 1); rows[ROW(i)] |= b; cols[COL(i)] |= b; boxes[BOX(i)] |= b; }
      else empty++;
    }
    const put = (i, d) => {
      const b = 1 << d; g[i] = d + 1;
      rows[ROW(i)] |= b; cols[COL(i)] |= b; boxes[BOX(i)] |= b; empty--;
    };
    let usedHidden = false;
    const cand = (i) => ALL & ~(rows[ROW(i)] | cols[COL(i)] | boxes[BOX(i)]);
    while (empty > 0) {
      let progress = false;
      for (let i = 0; i < 81; i++) {
        if (g[i]) continue;
        const m = cand(i);
        if (m === 0) return 2;
        if (POP[m] === 1) { put(i, 31 - Math.clz32(m)); progress = true; }
      }
      if (progress) continue;
      // hidden singles en filas, columnas y cajas
      const units = [];
      for (let u = 0; u < 9; u++) {
        const r = [], c = [], b = [];
        for (let k = 0; k < 9; k++) {
          r.push(u * 9 + k); c.push(k * 9 + u);
          b.push(((u / 3) | 0) * 27 + (u % 3) * 3 + ((k / 3) | 0) * 9 + (k % 3));
        }
        units.push(r, c, b);
      }
      for (const unit of units) {
        for (let d = 0; d < 9 && !progress; d++) {
          let spot = -1, n = 0;
          for (const i of unit) {
            if (!g[i] && (cand(i) & (1 << d))) { spot = i; n++; }
            if (n > 1) break;
          }
          if (n === 1) { put(spot, d); usedHidden = true; progress = true; }
        }
        if (progress) break;
      }
      if (!progress) return 2;
    }
    return usedHidden ? 1 : 0;
  }

  const LEVELS = {
    easy:   { label: 'Fácil',   clues: [40, 45], maxLevel: 0 },
    medium: { label: 'Medio',   clues: [34, 38], maxLevel: 1 },
    hard:   { label: 'Difícil', clues: [29, 33], minLevel: 1 },
    expert: { label: 'Experto', clues: [25, 28], minLevel: 2 },
    master: { label: 'Maestro', clues: [22, 25], minLevel: 2 },
  };

  function randomSolution(rnd) {
    return solve(new Int8Array(81), 1, rnd).solution;
  }

  /* Genera { puzzle, solution, difficulty } */
  function generate(difficulty, seed, budgetMs) {
    const cfg = LEVELS[difficulty] || LEVELS.easy;
    const rnd = makeRng(seed);
    const deadline = Date.now() + (budgetMs || 2500);
    let best = null;
    for (let attempt = 0; attempt < 60; attempt++) {
      const solution = randomSolution(rnd);
      const target = cfg.clues[0] + ((rnd() * (cfg.clues[1] - cfg.clues[0] + 1)) | 0);
      const grid = Int8Array.from(solution);
      let clues = 81;
      const order = shuffle([...Array(41).keys()], rnd); // 0..40: pares simétricos (180°)
      for (const k of order) {
        const a = k, b = 80 - k;
        const removed = a === b ? 1 : 2;
        if (clues - removed < target) continue;
        const sa = grid[a], sb = grid[b];
        grid[a] = 0; grid[b] = 0;
        let ok = solve(grid, 2).count === 1;
        if (ok && cfg.maxLevel !== undefined) ok = logicLevel(grid) <= cfg.maxLevel;
        if (ok) clues -= removed; else { grid[a] = sa; grid[b] = sb; }
        if (clues <= target) break;
      }
      const level = logicLevel(grid);
      const cand = { puzzle: grid, solution, difficulty, clues, level };
      const good = clues <= cfg.clues[1] + 2 && (cfg.minLevel === undefined || level >= cfg.minLevel);
      if (good) return cand;
      if (!best || clues < best.clues) best = cand;
      if (Date.now() > deadline) break;
    }
    return best;
  }

  const api = { generate, solve, logicLevel, LEVELS, ROW, COL, BOX, PEERS, makeRng };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SudokuGen = api;
})(typeof self !== 'undefined' ? self : this);
