// How quickly a car answers: node test/handling.js   PHYS='{"accel":45}' tries other settings. Times in seconds, distances in units (a car is 2.8 long).
const J = __dirname + '/../public/js/'; for (const f of ['config', 'catalog', 'sim', 'items', 'bots', 'arenas/simple', 'modes/hockey', 'modes/pearls']) require(J + f + '.js');
if (process.env.PHYS) Object.assign(TT.PHYS, JSON.parse(process.env.PHYS)); const dt = TT.CONFIG.step;
function run(mode, v, deg) {
  const w = TT.createWorld({ arena: 'slab', mode, items: false, seed: 5, seats: [{}, {}] }); while (w.phase !== 'play') TT.step(w, dt); const [t, o] = w.tubs, park = () => { o.x = -24; o.z = -9; if (w.m.puck) { w.m.puck.x = -12; w.m.puck.z = 12; w.m.puck.vx = w.m.puck.vz = 0; } };
  Object.assign(t, { x: -2, z: 0, a: 0, vx: v, vz: 0, yaw: 0, spin: 0 }); const A = deg * Math.PI / 180, ux = Math.cos(A), uz = Math.sin(A); let far = 0, back = 0, ten = 0;
  for (let s = 0; s < 2; s += dt) { t.input = { x: ux, z: uz }; park(); TT.step(w, dt); far = Math.max(far, t.x + 2); const q = t.vx * ux + t.vz * uz; if (!back && q > 0 && deg) back = s; if (!ten && q > 10) ten = s; }
  return { slid: +far.toFixed(1), goingNewWay: +back.toFixed(2), at10: +ten.toFixed(2), top: +(t.vx * ux + t.vz * uz).toFixed(1) };
}
const R = {}; for (const m of ['pearls', 'hockey']) for (const [v, d] of [[0, 0], [16, 90], [16, 179]]) { R[m + v + '_' + d] = run(m, v, d); console.log(m === 'hockey' ? 'ice ' : 'deck', 'speed', v, 'turn', d, JSON.stringify(R[m + v + '_' + d])); }
module.exports = R;
