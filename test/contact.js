// Pushes cars into walls, posts, pucks and each other from random angles and depths: no contact may ever throw anything.
const J = __dirname + '/../public/js/'; for (const f of ['config', 'catalog', 'sim', 'items', 'bots', '../../test/old/barge', 'modes/hockey']) require(J + f + '.js');
let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647, dt = TT.CONFIG.step, w = TT.createWorld({ arena: 'barge', mode: 'hockey', items: false, seats: [{}, {}] }); while (w.phase !== 'play') TT.step(w, dt);
let worst = 0, jump = 0, long = 0; const R = w.arena.rink;
for (let n = 0; n < 60000; n++) {
  const [t, o] = w.tubs, wall = w.walls[Math.floor(r() * w.walls.length)], k = r(), x = wall.x1 + (wall.x2 - wall.x1) * k, z = wall.z1 + (wall.z2 - wall.z1) * k, a = r() * 6.3, d = r() * 2;
  Object.assign(t, { x: x - Math.sign(x) * d * Math.abs(Math.cos(a)), z: z - Math.sign(z) * d * Math.abs(Math.sin(a)), vx: (r() - .5) * 50, vz: (r() - .5) * 50, a: n % 3 ? r() * 6.3 : Math.floor(r() * 4) * Math.PI / 2, stun: 0, state: 'drive', y: 0, vy: 0, spin: 0 });
  Object.assign(o, n % 2 ? { x: t.x + (r() - .5) * 3, z: t.z + (r() - .5) * 3, vx: (r() - .5) * 50, vz: (r() - .5) * 50, a: n % 5 ? r() * 6.3 : t.a, state: 'drive', y: 0, vy: 0, spin: 0 } : { x: 0, z: 0, vx: 0, vz: 0, state: 'drive', y: 0 });
  const at = [[t.x, t.z], [o.x, o.z]]; w.phase = 'play'; w.m.left = 99; w.m.still = 0; if (w.m.puck) Object.assign(w.m.puck, { x: 0, z: 9, vx: 0, vz: 0 }); TT.step(w, dt); w.events.length = 0;
  [t, o].forEach((c, i) => { worst = Math.max(worst, Math.hypot(c.vx, c.vz)); const j = Math.hypot(c.x - at[i][0], c.z - at[i][1]); jump = Math.max(jump, j); });
  const h = TT.touch(t, t.x + (r() - .5) * 4, t.z + (r() - .5) * 4, .95); if (h) long = Math.max(long, Math.abs(Math.hypot(h.nx, h.nz) - 1));
}
console.log('60000 squashes: fastest', worst.toFixed(0), 'longest push', jump.toFixed(1), 'direction error', long.toExponential(1));
const bad = !(worst < 95 && jump < 3.6 * TT.PHYS.size && long < 1e-6); console.log(bad ? 'FAIL' : 'ok'); process.exit(bad ? 1 : 0);
