const G = require('../js/generator.js'), H = require('../js/hints.js');
for (const key of ['classic', 'diagonal', 'mini']) {
  const E = G.engine(key), seen = {};
  const t0 = Date.now();
  for (let k = 0; k < 150; k++) {
    const p = E.generate(k % 2 ? 'expert' : 'master', null, 800);
    const v = Array.from(p.puzzle), elim = new Int32Array(E.N);
    for (let g = 0; g < 400; g++) {
      const s = H.find(E, v, elim); if (!s) break;
      seen[s.tech] = (seen[s.tech] || 0) + 1;
      // validez: lo colocado debe coincidir con la solución; lo eliminado no debe ser el valor real
      if (s.place && s.place.d !== p.solution[s.place.i]) { console.log('PISTA INCORRECTA', key, s.tech); process.exit(1); }
      for (const e of s.elim) if (p.solution[e.i] === e.d) { console.log('ELIMINACIÓN INCORRECTA', key, s.tech); process.exit(1); }
      H.apply(s, v, elim);
    }
  }
  console.log(key, JSON.stringify(seen), (Date.now() - t0) + 'ms');
}
// frecuencia de aparición como "primera técnica avanzada" (modo práctica)
const E = G.engine('classic');
for (const t of ['naked-pair', 'pointing', 'claiming', 'hidden-pair', 'xwing']) {
  let tries = 0, ok = null; const t0 = Date.now();
  while (!ok && Date.now() - t0 < 6000) { tries++; ok = H.stateWhereTechAppears(E, E.generate('expert', null, 500).puzzle, t); }
  console.log('práctica', t, ok ? 'ok' : 'NO', 'intentos', tries, (Date.now() - t0) + 'ms');
}
