const G = require('../js/generator.js');
let fail = 0;
for (const v of Object.keys(G.VARIANTS)) {
  const E = G.engine(v);
  for (const d of Object.keys(G.LEVELS)) {
    let n = 5, maxT = 0, clues = 0, lv = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const t = Date.now(); const p = E.generate(d, null, 4000); maxT = Math.max(maxT, Date.now() - t);
      const r = E.solve(p.puzzle, 2);
      if (r.count !== 1 || r.solution.some((x, k) => x !== p.solution[k])) { console.log('FALLO unicidad', v, d); fail++; }
      clues += p.clues; lv[p.level]++;
    }
    console.log(v.padEnd(9), d.padEnd(7), 'pistas~', (clues / n).toFixed(1), 'niveles', lv.join('/'), 'max ms', maxT);
  }
}
const E = G.engine('classic');
const a = E.generate('hard', 'x').puzzle.join(''), b = E.generate('hard', 'x').puzzle.join('');
console.log('seed reproducible:', a === b);
process.exit(fail || a !== b ? 1 : 0);
