// Whatever sides people pick, no two cars start or come back on the same spot. node test/spawns.test.js
const fs = require('fs'), P = __dirname + '/../public/js/', pick = d => fs.readdirSync(P + d).filter(f => f.endsWith('.js')).map(f => d + '/' + f.slice(0, -3));
for (const f of ['config', 'catalog', 'sim', 'items', 'bots', 'saws', ...pick('arenas'), ...pick('modes')]) require(P + f + '.js');
let bad = 0, n = 0;
for (const m of Object.values(TT.modes).filter(m => m.teams || m.either)) for (const a of Object.values(TT.arenas).filter(a => TT.fits(m, a))) for (const sides of [[0, 0, 0, 0, 1, 1, 1, 1], [1, 1, 0], [0, 1, 1, 0, 1, 0, 0, 1], [1, 1, 1, 1, 0]]) {
  const w = TT.createWorld({ arena: a.id, mode: m.id, teams: true, seed: 5, seats: sides.map(t => ({ bot: 1, team: t })) }); n++;
  let d = 99; w.tubs.forEach((t, i) => { if (t.team !== sides[i]) bad++; for (const o of w.tubs) if (o !== t) d = Math.min(d, Math.hypot(o.x - t.x, o.z - t.z)); });
  const wrong = w.tubs.filter(t => (t.team ? t.x < -.5 : t.x > .5)).length;
  if (d < 2.5 || wrong) { bad++; console.log('FAIL', m.id, a.id, sides.join(''), 'closest', d.toFixed(1), 'wrong side', wrong); }
}
console.log(bad ? 'FAILED ' + bad : 'all passed', n, 'line-ups'); process.exit(bad ? 1 : 0);
