// How a car turns: nose first, tail whipping round behind it, without extra slide. node test/turn.js
const J = __dirname + '/../public/js/'; for (const f of ['config', 'catalog', 'sim', 'items', 'bots', '../../test/old/barge', '../../test/old/carousel', '../../test/old/market', 'modes/hockey', 'modes/overboard', 'modes/pearls']) require(J + f + '.js');
if (process.env.PHYS) Object.assign(TT.PHYS, JSON.parse(process.env.PHYS)); // try other settings: PHYS='{"whip":60}'
const dt = TT.CONFIG.step, out = {}; let bad = 0; const ck = (ok, m) => { console.log(ok ? 'ok  ' : 'FAIL', m); if (!ok) bad++; };
const world = ice => { const w = TT.createWorld({ arena: ice ? 'barge' : 'market', mode: ice ? 'hockey' : 'pearls', items: false, seed: 5, seats: [{}, {}] }); while (w.phase !== 'play') TT.step(w, dt); return w; };
const end = (t, k) => [t.x + Math.cos(t.a) * 1.4 * k, t.z + Math.sin(t.a) * 1.4 * k];
function turn(ice, v, deg) {
  const w = world(ice), [t, o] = w.tubs; o.x = -20; o.z = -9; if (w.m.puck) { w.m.puck.x = -9; w.m.puck.z = 9; } const z0 = ice ? 5 : 0; Object.assign(t, { x: ice ? -5 : -3, z: z0, a: 0, vx: v, vz: 0, yaw: 0, spin: 0 });
  t.input = { x: v ? 1 : 0, z: 0 }; const A = deg * Math.PI / 180, n0 = end(t, 1), b0 = end(t, -1), x0 = t.x; t.input = { x: Math.cos(A), z: -Math.sin(A) }; let t90 = 0, over = 0, slip = 0, nose = 0, tail = 0, om = 0, far = 0;
  for (let s = 0; s < .9; s += dt) { TT.step(w, dt); o.x = -20; o.z = -9; const h = -t.a; if (!t90 && h >= A * .9) t90 = s; over = Math.max(over, h - A); om = Math.max(om, Math.abs(t.om)); far = Math.max(far, t.x - x0);
    if (s < .1) { const n = end(t, 1), b = end(t, -1); nose = n0[1] - n[1]; tail = b0[1] - b[1]; } }
  return { ready: +t90.toFixed(2), overshoot: +(over * 57.3).toFixed(0), noseIn01: +nose.toFixed(2), tailIn01: +tail.toFixed(2), swing: +om.toFixed(1), carried: +far.toFixed(1), awaySpeed: +(-t.vz).toFixed(1) };
}
for (const ice of [false, true]) for (const [v, d] of [[0, 90], [16, 90], [16, 45], [16, 170]]) console.log(ice ? 'ice ' : 'deck', 'speed', String(v).padStart(2), 'turn', String(d).padStart(3), JSON.stringify(out[(ice ? 'i' : 'd') + v + '_' + d] = turn(ice, v, d)));
// The tail as a weapon: drive past a puck, steer away from it, and the back end should swat it. Also into a parked car.
function tail(v, car) {
  let best = 0, spin = 0; for (let ox = -1.6; ox <= 1.2; ox += .2) { const w = world(true), [t, o] = w.tubs, p = w.m.puck; Object.assign(t, { x: -4, z: 0, a: 0, vx: v, vz: 0 }); if (car) { p.x = -12; p.z = 10; Object.assign(o, { x: ox, z: 2.05, a: 0, vx: 0, vz: 0 }); } else { o.x = -20; o.z = -9; Object.assign(p, { x: ox, z: 2.05, vx: 0, vz: 0 }); }
    let top = 0; for (let s = 0; s < .9; s += dt) { t.input = t.x < -1.6 ? { x: 1, z: 0 } : { x: 0, z: -1 }; TT.step(w, dt); const q = car ? o : p; top = Math.max(top, Math.hypot(q.vx, q.vz)); if (car) spin = Math.max(spin, Math.abs(o.a)); } best = Math.max(best, top); }
  return +best.toFixed(1);
}
out.tailPuck = tail(14); out.tailCar = tail(14, true); console.log('tail swats a puck at', out.tailPuck, 'and shoves a parked car at', out.tailCar);
for (const k of ['d', 'i']) { const s = k === 'd' ? 'deck' : 'ice', q = out[k + '0_90'], f = out[k + '16_90'];
  ck(q.noseIn01 > 3 * Math.abs(q.tailIn01), s + ': from a standstill the nose goes first'); ck(Math.abs(f.tailIn01) > 1.5 * f.noseIn01, s + ': at speed the tail whips wide');
  ck(f.ready > .1 && f.ready < .22, s + ': the body follows the wheel in under a quarter of a second'); ck(f.carried < 6.5, s + ': and it does not slide on'); }
ck(out.tailPuck > 30 && out.tailCar > 18, 'the tail hits hard');
process.exit(bad ? 1 : 0);
