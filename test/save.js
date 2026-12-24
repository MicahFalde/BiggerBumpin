// Defending from inside the goal: a car parked in the net, nose at the line, keeps shots out; an empty net lets the same shots in.
const J = __dirname + '/../public/js/'; for (const f of ['config', 'catalog', 'sim', 'items', 'bots', '../../test/old/barge', 'modes/hockey']) require(J + f + '.js');
const dt = TT.CONFIG.step, R = TT.arenas.barge.rink; let bad = 0; const ck = (ok, m) => { console.log(ok ? 'ok  ' : 'FAIL', m); if (!ok) bad++; };
function shot(e, z, v, keeper) { // keeper: null, or the push he gives
  const w = TT.createWorld({ arena: 'barge', mode: 'hockey', items: false, seed: 5, seats: [{}, {}] }); while (w.phase !== 'play') TT.step(w, dt);
  const [a, b] = w.tubs, own = e > 0 ? b : a, o = e > 0 ? a : b; Object.assign(o, { x: 0, z: 12, vx: 0, vz: 0 });
  Object.assign(own, keeper == null ? { x: 0, z: -12, vx: 0, vz: 0 } : { x: e * (R.GX + 1.5), z, a: e > 0 ? Math.PI : 0, vx: 0, vz: 0 });
  Object.assign(w.m.puck, { x: e * (R.GX - 8), z, vx: e * v, vz: 0 }); const g0 = w.m.goals.slice();
  for (let s = 0; s < 1; s += dt) { if (keeper != null) own.input = { x: s > .05 ? -e * keeper : 0, z: 0 }; TT.step(w, dt); if (w.m.goals[0] + w.m.goals[1] > g0[0] + g0[1]) return true; }
  return false;
}
for (const e of [-1, 1]) for (const z of [-2.5, 0, 2.5]) { ck(shot(e, z, 26, null), `an empty net lets it in (${e}, ${z})`); ck(!shot(e, z, 26, 1), `a car driving out from inside the net saves it (${e}, ${z})`); ck(!shot(e, z, 26, 0), `and so does one just parked at the line (${e}, ${z})`); }
const w = TT.createWorld({ arena: 'barge', mode: 'hockey', items: false, seed: 5, seats: [{}, {}] }); console.log('goal mouth', R.GOAL * 2, 'deep', R.D, 'rink', R.L * 2, 'x', R.W * 2, 'car 2.8 x 1.9');
process.exit(bad ? 1 : 0);
