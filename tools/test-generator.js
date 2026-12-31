const G = require('../js/generator.js');
let fail = 0;
for (const d of Object.keys(G.LEVELS)) {
  const t0 = Date.now(); let n = 8, maxT = 0, clues = 0, lv = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const t = Date.now();
    const p = G.generate(d, null, 4000);
    maxT = Math.max(maxT, Date.now() - t);
    const r = G.solve(p.puzzle, 2);
    if (r.count !== 1 || r.solution.some((v, k) => v !== p.solution[k])) { console.log('FALLO unicidad', d); fail++; }
    clues += p.clues; lv[p.level]++;
  }
  console.log(d.padEnd(7), 'pistas~', (clues / n).toFixed(1), 'niveles', lv.join('/'), 'max ms', maxT);
}
// semilla reproducible
const a = G.generate('hard', 'x').puzzle.join(''), b = G.generate('hard', 'x').puzzle.join('');
console.log('seed reproducible:', a === b);
process.exit(fail || a !== b ? 1 : 0);
