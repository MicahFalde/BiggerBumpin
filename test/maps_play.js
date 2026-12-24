// Bots play every game on every offered map: node test/maps_play.js [map ...]   Nobody gets out, gets stuck, or stops scoring.
const fs = require('fs'), P = __dirname + '/../public/js/', pick = d => fs.readdirSync(P + d).filter(f => f.endsWith('.js')).map(f => d + '/' + f.slice(0, -3)); for (const f of ['config', 'catalog', 'sim', 'items', 'bots', 'saws', ...pick('arenas'), ...pick('modes')]) require(P + f + '.js');
const want = process.argv.slice(2), dt = 1 / 120; let bad = 0;
for (const a of Object.values(TT.arenas)) { if (want.length && !want.includes(a.id)) continue; const line = [];
  for (const m of Object.values(TT.modes)) { if (!TT.fits(m, a)) { line.push(m.id + ' -'); continue; }
    const w = TT.createWorld({ arena: a.id, mode: m.id, seed: 7, teams: !!m.either, seats: Array.from({ length: 8 }, (_, i) => ({ name: 'B' + i, bot: i % 3 })) }), still = w.tubs.map(() => 0), pit = !!(a.plain.pits || a.plain.holes); let falls = 0, worst = 0, goals = 0, walls = 0, nan = false, out = 0;
    while (w.t < 60 && w.phase !== 'over') { TT.step(w, dt); for (const e of w.events) { if (e.t === 'fall') falls++; if (e.t === 'goal') goals++; if (e.t === 'wall') walls++; } w.events.length = 0;
      w.tubs.forEach((t, i) => { if (!isFinite(t.x + t.z)) nan = true; if (t.state === 'drive' && !m.openEdge && (Math.abs(t.x) > 36.2 || Math.abs(t.z) > 19.7)) out++; still[i] = w.phase !== 'play' || t.state !== 'drive' || Math.hypot(t.vx, t.vz) > .3 ? 0 : still[i] + dt; worst = Math.max(worst, still[i]); }); }
    const err = nan ? 'NaN' : out ? 'outside' : !m.openEdge && !pit && falls ? 'fell ' + falls : worst > 8 ? 'stuck ' + worst.toFixed(1) : ''; if (err) bad++; line.push(m.id + (m.id === 'hockey' || m.id === 'ball' ? ' goals ' + goals : '') + (pit && falls ? ' falls ' + falls : '') + (err ? ' FAIL ' + err : '')); }
  console.log(a.id + ': ' + line.join(', ')); }
process.exit(bad ? 1 : 0);
