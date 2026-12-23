// Behind the nets: a car can lap each one, the puck never scores from behind, and it does score from the front.
const J = __dirname + '/../public/js/'; for (const f of ['config', 'catalog', 'sim', 'items', 'bots', 'arenas/barge', 'modes/hockey', 'modes/ball']) require(J + f + '.js');
const dt = TT.CONFIG.step, R = TT.arenas.barge.rink; let bad = 0; const ck = (ok, m) => { console.log(ok ? 'ok  ' : 'FAIL', m); if (!ok) bad++; };
const world = (mode, seats) => { const w = TT.createWorld({ arena: 'barge', mode, items: false, seed: 5, seats }); while (w.phase !== 'play') TT.step(w, dt); return w; };
{ const w = world('hockey', [{}, {}]), t = w.tubs[0]; Object.assign(t, { x: -8, z: 0, vx: 0, vz: 0, a: 0 }); w.tubs[1].z = 9; w.m.puck.x = -8; w.m.puck.z = 9; let s = 0; t.input = { x: 1, z: 0 }; while (t.x < 8 && s < 5) { TT.step(w, dt); s += dt; } console.log('16 units from a standstill:', s.toFixed(2) + 's, reaching', Math.hypot(t.vx, t.vz).toFixed(1)); ck(s < 1.35, 'quick on the ice'); }
for (const e of [-1, 1]) { const w = world('hockey', [{}, {}]), t = w.tubs[0]; w.tubs[1].x = 0; w.tubs[1].z = 9; w.m.puck.x = 0; w.m.puck.z = -9; Object.assign(t, { x: e * 12, z: 5, vx: 0, vz: 0 });
  const pts = [[e * 15.5, 5], [e * 18.7, 4], [e * 18.7, -4], [e * 15.5, -5], [e * 12, -5]]; let i = 0, s = 0; while (i < 5 && s < 14) { const dx = pts[i][0] - t.x, dz = pts[i][1] - t.z, d = Math.hypot(dx, dz); if (d < 1.2) i++; const vx = dx / d * 7 - t.vx, vz = dz / d * 7 - t.vz, q = Math.max(1, Math.hypot(vx, vz)); t.input = { x: vx / q, z: vz / q }; TT.step(w, dt); s += dt; } ck(i === 5, 'laps behind net ' + e + ' in ' + s.toFixed(1) + 's'); }
for (const mode of ['hockey', 'ball']) for (const e of [-1, 1]) for (const z of [-2.5, 0, 2.5]) for (const front of [0, 1]) {
  const w = world(mode, [{}, {}]), p = mode === 'hockey' ? w.m.puck : w.m.ball; w.tubs.forEach((t, i) => { t.x = -e * 6; t.z = i ? 9 : -9; });
  Object.assign(p, { x: front ? e * 9 : e * (R.L - 1.9), z: front ? z * .4 : z, vx: front ? e * 30 : -e * 30, vz: 0 }); if (mode === 'ball') { p.y = 0; p.vy = 0; } for (let s = 0; s < .8; s += dt) TT.step(w, dt);
  const g = w.m.goals[0] + w.m.goals[1]; ck(front ? g === 1 : g === 0, `${mode} ${front ? 'shot from the front scores' : 'shot into the back of the net does not'} (${e}, z ${z})`); }
process.exit(bad ? 1 : 0);
