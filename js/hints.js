/* SudokuPro – pistas que enseñan: encuentra la siguiente técnica lógica y la explica. */
(function (root) {
  'use strict';

  const TECH = {
    'naked-single':  { name: 'Único candidato (naked single)', level: 1 },
    'hidden-single': { name: 'Único lugar (hidden single)', level: 1 },
    'naked-pair':    { name: 'Pareja desnuda (naked pair)', level: 2 },
    'pointing':      { name: 'Pareja/trío apuntador (pointing)', level: 2 },
    'claiming':      { name: 'Línea–caja (claiming)', level: 2 },
    'hidden-pair':   { name: 'Pareja oculta (hidden pair)', level: 3 },
    'xwing':         { name: 'X-Wing', level: 3 },
  };
  const TIPS = {
    'naked-single': 'Una celda con un solo candidato posible: los demás números ya están en su fila, columna o caja.',
    'hidden-single': 'Un número que solo cabe en un lugar dentro de una fila, columna o caja.',
    'naked-pair': 'Dos celdas de una misma unidad con los mismos dos candidatos: esos números salen del resto de la unidad.',
    'pointing': 'Si en una caja un número solo cabe en una línea, no puede estar en el resto de esa línea.',
    'claiming': 'Si en una línea un número solo cabe dentro de una caja, no puede estar en el resto de esa caja.',
    'hidden-pair': 'Dos números que solo caben en las mismas dos celdas de una unidad: esas celdas no pueden tener otros candidatos.',
    'xwing': 'Un número que forma un rectángulo en dos filas (o columnas): se elimina del resto de esas columnas (o filas).',
  };

  const bitsOf = (m, n) => { const r = []; for (let d = 0; d < n; d++) if (m & (1 << d)) r.push(d + 1); return r; };

  /* Candidatos de cada celda vacía. v: valores (0 = vacío), elim: máscaras eliminadas por técnicas */
  function candidates(E, v, elim) {
    const c = new Int32Array(E.N);
    for (let i = 0; i < E.N; i++) {
      if (v[i]) continue;
      let used = 0;
      for (const j of E.peers[i]) if (v[j]) used |= 1 << (v[j] - 1);
      c[i] = E.ALL & ~used & ~(elim ? elim[i] : 0);
    }
    return c;
  }

  const cellName = (E, i) => 'F' + (E.ROW(i) + 1) + 'C' + (E.COL(i) + 1);
  const listCells = (E, a) => a.map((i) => cellName(E, i)).join(' y ');
  function unitName(u) {
    return u.type === 'row' ? 'la fila ' + (u.idx + 1) : u.type === 'col' ? 'la columna ' + (u.idx + 1)
      : u.type === 'box' ? 'la caja ' + (u.idx + 1) : 'la diagonal ' + (u.idx === 0 ? '↘' : '↙');
  }

  /* Devuelve el siguiente paso lógico o null si no hay técnica conocida. */
  function find(E, v, elim) {
    const n = E.n, c = candidates(E, v, elim), POP = E.POP;

    // 1. Naked single
    for (let i = 0; i < E.N; i++) {
      if (!v[i] && POP[c[i]] === 1) {
        const d = bitsOf(c[i], n)[0], rel = [];
        for (let k = 1; k <= n; k++) {
          if (k === d) continue;
          const p = E.peers[i].find((j) => v[j] === k); if (p !== undefined) rel.push(p);
        }
        return { tech: 'naked-single', cells: [i], rel, digit: d, place: { i, d }, elim: [],
          text: `En ${cellName(E, i)} solo cabe el ${d}: los demás números ya aparecen en su fila, columna o caja (celdas marcadas).` };
      }
    }
    // 2. Hidden single
    for (const U of E.units) {
      for (let d = 0; d < n; d++) {
        const spots = U.cells.filter((i) => c[i] & (1 << d));
        if (spots.length === 1 && !U.cells.some((i) => v[i] === d + 1)) {
          const i = spots[0];
          return { tech: 'hidden-single', cells: [i], rel: U.cells.filter((j) => j !== i), digit: d + 1, place: { i, d: d + 1 }, elim: [],
            text: `En ${unitName(U)}, el ${d + 1} solo puede ir en ${cellName(E, i)}: en las demás celdas de esa unidad no cabe.` };
        }
      }
    }
    // 3. Naked pair
    for (const U of E.units) {
      const pairs = U.cells.filter((i) => !v[i] && POP[c[i]] === 2);
      for (let a = 0; a < pairs.length; a++) for (let b = a + 1; b < pairs.length; b++) {
        if (c[pairs[a]] !== c[pairs[b]]) continue;
        const m = c[pairs[a]], el = [];
        for (const i of U.cells) if (i !== pairs[a] && i !== pairs[b] && !v[i]) for (const d of bitsOf(c[i] & m, n)) el.push({ i, d });
        if (el.length) {
          const ds = bitsOf(m, n);
          return { tech: 'naked-pair', cells: [pairs[a], pairs[b]], rel: U.cells, digit: 0, place: null, elim: el,
            text: `${listCells(E, [pairs[a], pairs[b]])} solo pueden ser ${ds[0]} o ${ds[1]}. Así que ${ds[0]} y ${ds[1]} no pueden estar en el resto de ${unitName(U)} (candidatos en rojo).` };
        }
      }
    }
    // 4. Pointing / claiming (intersección unidad × unidad)
    for (const A of E.units) for (const B of E.units) {
      if (A === B) continue;
      const inter = A.cells.filter((i) => B.cells.includes(i));
      if (inter.length < 2 || inter.length > 3) continue;
      const isBoxLine = A.type === 'box' && (B.type === 'row' || B.type === 'col');
      const isLineBox = (A.type === 'row' || A.type === 'col') && B.type === 'box';
      if (!isBoxLine && !isLineBox) continue;
      for (let d = 0; d < n; d++) {
        const ca = A.cells.filter((i) => c[i] & (1 << d));
        if (ca.length < 2 || !ca.every((i) => inter.includes(i))) continue;
        const el = B.cells.filter((i) => !inter.includes(i) && (c[i] & (1 << d))).map((i) => ({ i, d: d + 1 }));
        if (!el.length) continue;
        return { tech: isBoxLine ? 'pointing' : 'claiming', cells: ca, rel: A.cells, digit: d + 1, place: null, elim: el,
          text: `En ${unitName(A)}, el ${d + 1} solo puede estar en ${listCells(E, ca)}. Por eso el ${d + 1} no puede estar en el resto de ${unitName(B)} (candidatos en rojo).` };
      }
    }
    // 5. Hidden pair
    for (const U of E.units) {
      const pos = [];
      for (let d = 0; d < n; d++) pos.push(U.cells.filter((i) => c[i] & (1 << d)));
      for (let x = 0; x < n; x++) for (let y = x + 1; y < n; y++) {
        if (pos[x].length !== 2 || pos[y].length !== 2 || pos[x][0] !== pos[y][0] || pos[x][1] !== pos[y][1]) continue;
        const keep = (1 << x) | (1 << y), el = [];
        for (const i of pos[x]) for (const d of bitsOf(c[i] & ~keep, n)) el.push({ i, d });
        if (el.length) return { tech: 'hidden-pair', cells: pos[x], rel: U.cells, digit: 0, place: null, elim: el,
          text: `En ${unitName(U)}, el ${x + 1} y el ${y + 1} solo caben en ${listCells(E, pos[x])}. Esas dos celdas no pueden contener otros números (candidatos en rojo).` };
      }
    }
    // 6. X-Wing (filas y columnas)
    for (const kind of ['row', 'col']) {
      const lines = E.units.filter((u) => u.type === kind), other = kind === 'row' ? 'col' : 'row';
      const crossIdx = (i) => (kind === 'row' ? E.COL(i) : E.ROW(i));
      for (let d = 0; d < n; d++) {
        const cand = lines.map((u) => ({ u, p: u.cells.filter((i) => c[i] & (1 << d)) })).filter((o) => o.p.length === 2);
        for (let a = 0; a < cand.length; a++) for (let b = a + 1; b < cand.length; b++) {
          const ca = cand[a].p.map(crossIdx), cb = cand[b].p.map(crossIdx);
          if (ca[0] !== cb[0] || ca[1] !== cb[1]) continue;
          const crossUnits = E.units.filter((u) => u.type === other && ca.includes(u.idx));
          const el = [];
          for (const cu of crossUnits) for (const i of cu.cells) {
            const line = kind === 'row' ? E.ROW(i) : E.COL(i);
            if (line !== cand[a].u.idx && line !== cand[b].u.idx && (c[i] & (1 << d))) el.push({ i, d: d + 1 });
          }
          if (el.length) return { tech: 'xwing', cells: [...cand[a].p, ...cand[b].p], rel: [], digit: d + 1, place: null, elim: el,
            text: `X-Wing del ${d + 1}: en ${unitName(cand[a].u)} y ${unitName(cand[b].u)} el ${d + 1} solo cabe en las mismas dos ${other === 'col' ? 'columnas' : 'filas'}. Por eso se elimina del resto de esas ${other === 'col' ? 'columnas' : 'filas'} (candidatos en rojo).` };
        }
      }
    }
    return null;
  }

  /* Aplica un paso a un estado simulado (v, elim) */
  function apply(step, v, elim) {
    if (step.place) v[step.place.i] = step.place.d;
    for (const e of step.elim) elim[e.i] |= 1 << (e.d - 1);
  }

  /* Estado en el que aparece por primera vez la técnica pedida (para el modo práctica). */
  function stateWhereTechAppears(E, puzzle, wanted) {
    const v = Array.from(puzzle), elim = new Int32Array(E.N);
    for (let guard = 0; guard < 300; guard++) {
      const s = find(E, v, elim);
      if (!s) return null;
      if (s.tech === wanted) return { v, elim, step: s };
      apply(s, v, elim);
    }
    return null;
  }

  const api = { TECH, TIPS, candidates, find, apply, stateWhereTechAppears, bitsOf, cellName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SudokuHints = api;
})(typeof self !== 'undefined' ? self : this);
