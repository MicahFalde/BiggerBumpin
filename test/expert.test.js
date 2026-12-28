// Expert bots against Sharp ones, four of each, in every game: node test/expert.test.js [game,game] [matches]. Expert has to come out ahead overall and in most games.
const fs = require('fs'), J = __dirname + '/../public/js/'; for (const f of ['config', 'catalog', 'sim', 'items', 'bots', 'saws']) require(J + f + '.js'); for (const d of ['arenas', 'modes']) for (const f of fs.readdirSync(J + d)) require(J + d + '/' + f);
const dt = 1 / 60, only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : null, N = +(process.argv[3] || 8), E = 3, H = 2; let good = 0, all = 0, sum = 0;
for (const m of Object.values(TT.modes)) {
  if (only && !only.includes(m.id)) continue; const maps = Object.keys(TT.arenas).filter(a => TT.fits(m, TT.arenas[a])); let pts = 0, n = 0;
  for (let s = 0; s < N; s++) {
    const w = TT.createWorld({ mode: m.id, arena: maps[(s * 13 + 5) % maps.length], seed: s * 7 + 1, seats: Array.from({ length: 8 }, (_, i) => ({ bot: (i + s) % 2 ? E : H })) }); let over = null;
    while (!over && w.t < 420) { TT.step(w, dt); over = w.events.find(e => e.t === 'over'); w.events.length = 0; }
    if (!over) continue; n++; const k = over.ranking || over.rank || TT.rank(w, t => t.score);
    if (m.teams) { pts += k.every(r => r.value === k[0].value) ? .5 : w.tubs[k[0].id].bot === E ? 1 : 0; }
    else { let ex = 0, sh = 0; k.forEach(r => { const p = k.filter(q => q.value > r.value).length + (k.filter(q => q.value === r.value).length - 1) / 2; if (w.tubs[r.id].bot === E) ex += p; else sh += p; }); pts += sh / (ex + sh || 1); }
  }
  const r = n ? pts / n : .5; all++; if (r > .5) good++; sum += r; console.log(m.id.padEnd(10), m.teams ? 'won' : 'share', Math.round(r * 100) + '%', 'of', n);
}
const ok = good >= all * .7 && sum / all > .55; console.log(ok ? 'ok  ' : 'FAIL', `Expert is ahead in ${good} of ${all} games, ${Math.round(sum / all * 100)}% on average`); process.exit(ok ? 0 : 1);
