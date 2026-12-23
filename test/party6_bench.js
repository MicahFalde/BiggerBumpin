// Fairness and pace of the six newer modes, equal bots in every seat: node test/party6_bench.js <mode> [seeds=12] [teams] [arena]
// Prints wins by seat (or side), match length, the winner's margin, how often things happen, and the longest anyone sat still.
const fs = require('fs'), path = require('path'), J = path.join(__dirname, '../public/js'), load = f => require(path.join(J, f));
load('config.js'); load('catalog.js'); load('sim.js'); load('items.js'); load('bots.js'); load('saws.js'); for (const d of ['arenas', 'modes']) for (const f of fs.readdirSync(path.join(J, d)).sort()) load(d + '/' + f);
const [, , mode, N = '12', tm, only] = process.argv, M = TT.modes[mode], dt = TT.CONFIG.step, teams = tm === 'teams' || M.teams, arenas = Object.values(TT.arenas).filter(a => TT.fits(M, a) && (!only || a.id === only));
const wins = Array(teams ? 2 : 8).fill(0), len = [], first = [], second = [], last = [], ev = {}; let still = 0, never = 0;
for (let s = 0; s < +N; s++) {
  const w = TT.createWorld({ arena: arenas[s % arenas.length].id, mode, seed: (+process.env.SEED || 500) + s * 91, teams, seats: Array.from({ length: 8 }, (_, i) => ({ bot: 1 + (s + (i >> 1)) % 2, team: i % 2 })) }), q = w.tubs.map(() => 0);
  while (w.phase !== 'over' && w.t < 600) { TT.step(w, dt); for (const e of w.events) ev[e.t] = (ev[e.t] || 0) + 1; w.events.length = 0; w.tubs.forEach((t, i) => { q[i] = w.phase !== 'play' || t.state !== 'drive' || Math.hypot(t.vx, t.vz) > .3 ? 0 : q[i] + dt; still = Math.max(still, q[i]); }); }
  if (w.phase !== 'over') { never++; continue; }
  const r = w.result, b = r.find(e => e.team !== r[0].team); wins[teams ? r[0].team : r[0].id]++; len.push(w.t); first.push(r[0].value); second.push(b.value); last.push(r[r.length - 1].value);
}
const avg = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1); for (const k in ev) ev[k] = +(ev[k] / +N).toFixed(1);
console.log(mode, teams ? 'teams' : 'solo', only || '', 'wins by', teams ? 'side' : 'seat', wins.join(' '), '| length', avg(len), Math.min(...len).toFixed(0) + '-' + Math.max(...len).toFixed(0), '| scores 1st', avg(first), '2nd', avg(second), 'last', avg(last), '| still', still.toFixed(1) + 's', never ? 'NEVER ENDED ' + never : '', '\n   per match', JSON.stringify(ev));
