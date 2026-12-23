// How a person fares against each bot level: seat 0 counts as a person (its pushes are a person's), driven by a middling bot brain. node test/bots_level.js
const fs = require('fs'), path = require('path'); global.window = global; global.TT = {}; const J = path.join(__dirname, '../public/js/');
const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8'); const load = f => { try { (0, eval)(fs.readFileSync(J + f, 'utf8')); } catch (e) { if (!/THREE|document/.test(e.message)) throw e; } };
for (const m of html.matchAll(/src="\/?js\/([^"]+)"/g)) if (!/views|view\.js|ui|audio|net|input|main|tubs|talk|lines|season|vendor|three/.test(m[1])) load(m[1]);
const N = +process.argv[2] || 40;
for (const bot of (process.argv[3] || "0,1,2").split(",").map(Number)) { let gave = 0, took = 0, wins = 0, ng = 0, nt = 0;
  for (let s = 0; s < N; s++) { const w = TT.createWorld({ mode: 'overboard', arena: ['carousel', 'boatyard', 'market'][s % 3], seed: s * 13 + 5, items: false, seats: Array.from({ length: 6 }, (_, i) => ({ name: 'B' + i, bot: i ? bot : null })) }), me = w.tubs[0]; let steps = 0;
    while (w.phase !== 'over' && steps++ < 120 * 200) { me.bot = 1; TT.bot(w, me, 1 / 120); me.bot = null; const v = w.tubs.map(t => [t.vx, t.vz]); TT.step(w, 1 / 120);
      for (const e of w.events) if (e.t === 'hit' && (e.a === 0 || e.b === 0)) { const o = e.a === 0 ? e.b : e.a, d = i => Math.hypot(w.tubs[i].vx - v[i][0], w.tubs[i].vz - v[i][1]); if (e.a === 0) { gave += d(o); ng++; } else { took += d(0); nt++; } } w.events.length = 0; }
    const top = [...w.tubs].sort((a, b) => b.score - a.score || b.wins - a.wins)[0]; if (top.id === 0) wins++; }
  console.log(['Easy  ', 'Steady', 'Sharp '][bot], 'you push them', (gave / ng).toFixed(1), ' they push you', (took / nt).toFixed(1), ' wins', wins + '/' + N, '(even share ' + (N / 6).toFixed(0) + ')'); }
