// Hockey: two teams, one puck, first to 5 or most goals after two minutes. Level at the end: next goal wins.
// With opts.catch the puck is smaller and sticks to the nose of whoever touches it. The carrier cannot boost: the boost button winds up a throw instead, and letting go throws. A hard hit knocks it loose.
(function (g) {
  const TT = g.TT, TIME = 120, WIN = 5, PR = 4.4, PM = .3, TOP = 66; // PR: wider than a car is long, so a whole couch can lean on it at once
  // take: a puck coming at a car's side or tail faster than this bounces off; the nose catches anything. knock: how hard a rival must hit the carrier, poke: or the puck itself. deaf: how long the one who lost or threw it cannot catch it.
  // wind: seconds to a full throw. soft, hard: its speed. help: how far off, in radians, a throw is still bent to a teammate or the net. fresh: just caught, nobody can knock it out for this long. rip: a rival's magnet takes the puck from this close.
  const C = TT.CATCH = { r: 2.3, take: 34, knock: 24, poke: 20, fresh: .7, deaf: .45, lost: .9, wind: .8, soft: 40, hard: 84, help: .24, rip: 15 };
  const reach = (t, p) => 1.4 * t.r + p.r * .8;
  function free(w, p, t, wait) { p.by = -1; t.carry = false; t.wound = 0; t.winding = false; t.deaf = w.t + wait; }
  // Where the carried puck sits: off the nose, but never through a wall that is nearer than that.
  function seat(w, t, p) {
    const c = Math.cos(t.a), s = Math.sin(t.a), far = reach(t, p); let u = far;
    for (const q of TT.wallsNear(w, t.x, t.z)) {
      const ex = q.x2 - q.x1, ez = q.z2 - q.z1, den = c * ez - s * ex; if (Math.abs(den) < 1e-6) continue;
      const k = ((q.x1 - t.x) * ez - (q.z1 - t.z) * ex) / den, v = ((q.x1 - t.x) * s - (q.z1 - t.z) * c) / den; if (k > 0 && k < u + p.r && v >= 0 && v <= 1) u = Math.max(0, Math.min(u, k - p.r * .6));
    }
    p.x = t.x + c * u; p.z = t.z + s * u; if (p.fence) p.fence(t, p); p.vx = t.vx; p.vz = t.vz;
  }
  function toss(w, t, p) {
    const S = C.soft + (C.hard - C.soft) * t.wound, R = w.arena.rink, s = t.team ? -1 : 1; let a = t.a, off = C.help;
    const at = (x, z) => { const b = Math.atan2(z - p.z, x - p.x), d = Math.abs(TT.angDiff(t.a, b)); if (d < off) { off = d; a = b; } };
    at(s * (R.GX + 1.5), s * (R.GZ || 0)); for (const o of w.tubs) if (o !== t && o.team === t.team && o.state === 'drive') { const k = Math.hypot(o.x - p.x, o.z - p.z) / S; at(o.x + o.vx * k, o.z + o.vz * k); }
    p.vx = Math.cos(a) * S + t.vx * .25; p.vz = Math.sin(a) * S + t.vz * .25; p.spin = 9; w.emit('toss', { id: t.id, power: t.wound, x: p.x, z: p.z }); w.emit('puck', { x: p.x, z: p.z, power: 8 + 22 * t.wound, by: t.id }); free(w, p, t, C.deaf);
  }
  function lose(w, t, p, by, nx, nz, v) { p.vx = nx * v + t.vx * .3; p.vz = nz * v + t.vz * .3; free(w, p, t, C.lost); if (by) touch(w, by); w.emit('steal', { id: t.id, by: by ? by.id : -1, x: p.x, z: p.z }); }
  // The puck in somebody's hands, before it moves. True while it is still held afterwards.
  function held(w, p, dt) {
    const t = w.tubs[p.by]; if (!t) return false; if (t.state !== 'drive' || t.y > 1.5) { free(w, p, t, C.lost); return false; }
    if (p.heavy > 0) p.heavy = Math.max(0, p.heavy - dt);
    const b = !!t.input.boost; if (b && !t.pressed) t.winding = true; t.pressed = b; // a boost already held when the puck arrives is not a throw
    if (t.winding && b) t.wound = Math.min(1, t.wound + dt / C.wind); else if (t.winding) { toss(w, t, p); return false; }
    seat(w, t, p);
    for (const o of w.tubs) {
      if (o.team === t.team || o.state !== 'drive' || t.fx.shield > 0 || w.t < p.since + C.fresh) continue; const h = TT.touch(o, p.x, p.z, p.r), v = h ? (h.vx - p.vx) * h.nx + (h.vz - p.vz) * h.nz : 0;
      if (v > C.poke) { lose(w, t, p, o, h.nx, h.nz, 14 + v * .6); return false; }
      if (o.fx.magnet > 0 && Math.hypot(o.x - p.x, o.z - p.z) < C.rip) { const d = Math.hypot(o.x - p.x, o.z - p.z) || 1; lose(w, t, p, o, (o.x - p.x) / d, (o.z - p.z) / d, 30); return false; }
    }
    return true;
  }
  function take(w, t, p, h) {
    const v = (p.vx - t.vx) * h.nx + (p.vz - t.vz) * h.nz; if (-v > C.take && Math.cos(t.a) * h.nx + Math.sin(t.a) * h.nz < .6) return false;
    p.by = t.id; p.since = w.t; t.carry = true; t.wound = 0; t.winding = false; t.pressed = !!t.input.boost; p.spin = 0; delete t.fx.magnet; t.link = null; touch(w, t); w.emit('grab', { id: t.id, x: p.x, z: p.z }); return true; // a magnet has done its work
  }
  function drop(w) { // face-off
    const m = w.m; w.tubs.forEach(t => { if (t.state !== 'out') TT.place(w, t); t.carry = t.winding = false; t.wound = 0; });
    const [mx, mz] = w.arena.mid ? w.arena.mid(w) : [0, 0];
    m.puck = w.addProp({ kind: 'puck', x: mx, z: mz + (w.rnd() - .5) * 2, vx: 0, vz: 0, r: w.catch ? C.r : PR, by: -1, calm: w.catch, spin: 0, step: puck, touched: (w, t) => { touch(w, t); }, fence: (t, q) => { const s = t.team ? -1 : 1, line = w.arena.rink.GX - 1.5; if (s * q.x < -line) q.x = -s * line; } }); m.still = 0; m.hold = 0; w.emit('faceoff', { x: mx, z: mz });
  }
  // A shot that grazes a defender on its way in still belongs to the shooter: only two seconds without an attacker's touch makes it an own goal.
  function touch(w, t) { const m = w.m; m.touch[t.team] = t.id; m.at[t.team] = w.t; m.last = t.id; }
  function bounce(p, nx, nz, e, wx, wz) { const v = (p.vx - wx) * nx + (p.vz - wz) * nz; if (v >= 0) return 0; p.vx -= (1 + e) * v * nx; p.vz -= (1 + e) * v * nz; return -v; }
  function puck(w, p, dt) {
    const m = w.m, R = w.arena.rink, d = Math.exp(-.22 * dt); const mine = p.by >= 0 && held(w, p, dt); if (!mine) TT.puckPull(w, p, dt); else for (const t of w.tubs) t.link = null; p.vx *= d; p.vz *= d;
    if (!mine) for (const t of w.tubs) {
      if (t.state !== 'drive' || t.y > .8 || w.catch && w.t < t.deaf - C.lost * .5) continue; const h = TT.touch(t, p.x, p.z, p.r); if (!h) continue; const nx = h.nx, nz = h.nz; if (w.catch && !(w.t < t.deaf) && take(w, t, p, h)) { seat(w, t, p); break; }
      const c = TT.puckCatch(w, t, p, h); if (c) { touch(w, t); if (c > 3) w.emit('puck', { x: p.x, z: p.z, power: c, by: t.id }); continue; }
      TT.puckPart(t, p, nx, nz, h.depth);
      const v = (p.vx - h.vx) * nx + (p.vz - h.vz) * nz; if (v >= 0) continue; // h.vx is the touching point, so a swung nose or tail slaps it
      const M = TT.puckMass(p, PM), J = -(1.75 + (t.boosting ? .35 : 0)) * v / (1 / M + 1 / t.mass); p.vx += nx * J / M; p.vz += nz * J / M; t.vx -= nx * J / t.mass; t.vz -= nz * J / t.mass;
      TT.puckKick(w, t, p, nx, nz); p.spin += (w.rnd() - .5) * 8; touch(w, t); if (v < -3) w.emit('puck', { x: p.x, z: p.z, power: -v, by: t.id });
    }
    const sp = Math.hypot(p.vx, p.vz), top = Math.max(w.catch ? C.hard + 8 : TOP, p.top || 0); if (sp > top) { p.vx *= top / sp; p.vz *= top / sp; }
    if (p.by < 0) { p.x += p.vx * dt; p.z += p.vz * dt; } p.spin *= Math.exp(-dt);
    if (p.by < 0) for (const s of TT.wallsNear(w, p.x, p.z)) {
      const dx = s.x2 - s.x1, dz = s.z2 - s.z1, u = TT.clamp(((p.x - s.x1) * dx + (p.z - s.z1) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      let nx = p.x - s.x1 - dx * u, nz = p.z - s.z1 - dz * u; const q = Math.hypot(nx, nz) || 1, need = p.r + s.r; if (q >= need) continue;
      nx /= q; nz /= q; p.x += nx * (need - q); p.z += nz * (need - q); const hit = bounce(p, nx, nz, .88, s.vx || 0, s.vz || 0); if (hit > 3) w.emit('puck', { x: p.x, z: p.z, power: hit, by: -1 });
    }
    if (Math.abs(p.x) > R.GX + 1 && Math.abs(p.x) < R.GX + R.D && Math.abs(p.z - Math.sign(p.x) * (R.GZ || 0)) < R.GOAL) return goal(w, p.x > 0 ? 0 : 1, p);
    const under = w.floorAt(p.x, p.z); if (p.by >= 0) { /* in hand: the car is what falls */ } else if (under) { p.vx += ((under.gx || 0) * .6 + (under.vx ? (under.vx - p.vx) * .9 : 0)) * dt; p.vz += ((under.gz || 0) * .6 + (under.vz ? (under.vz - p.vz) * .9 : 0)) * dt; } else if (Math.abs(p.x) < R.L - 1 && Math.abs(p.z) < R.W - 1) { p.dead = true; m.puck = null; m.hold = 1; w.emit('ballOut', { x: p.x, z: p.z }); return; } // down a pit
    // Frozen against the boards or lost: new face-off.
    if (p.heavy > 0 || Math.hypot(p.x - (m.sx || 0), p.z - (m.sz || 0)) > 1.6) { m.sx = p.x; m.sz = p.z; m.still = 0; } else if ((m.still += dt) > 5 && w.clock > 6) { p.dead = true; m.puck = null; m.hold = .8; }
    if (p.by < 0 && Math.abs(p.x) > R.L + 1 || p.by < 0 && Math.abs(p.z) > R.W + 1) { p.dead = true; m.puck = null; m.hold = .8; }
  }
  function goal(w, team, p) {
    const m = w.m, own = m.last >= 0 && w.tubs[m.last].team !== team && w.t - m.at[team] > 2, by = m.touch[team];
    m.goals[team]++; TT.powersOff(w); if (by >= 0) w.tubs[by].score++; p.dead = true; m.puck = null; m.hold = 2; m.touch = [-1, -1]; m.at = [-99, -99]; m.last = -1; w.emit('goal', { team, by, own, x: p.x, z: p.z });
    if (w.win && m.goals[team] >= w.win || m.sudden) m.end = 1.4;
  }
  const finish = w => TT.endMatch(w, TT.rank(w, t => w.m.goals[t.team]));
  TT.PUCK = PR; // for the picture
  TT.mode({
    id: 'hockey', name: 'Hockey', teams: true, puck: true, openEdge: false, rink: true, goal: 'Put the puck in their net', what: 'Ice, a puck and goals you can drive into', time: TIME, win: WIN,
    onHit(w, att, vic, close) { const p = w.m.puck; if (p && p.by === vic.id && att.team !== vic.team && close > C.knock && w.t > p.since + C.fresh && !(vic.fx.shield > 0)) { const d = Math.hypot(vic.x - att.x, vic.z - att.z) || 1; lose(w, vic, p, att, (vic.x - att.x) / d, (vic.z - att.z) / d, 12 + close * .6); } },
    init(w) { w.catch = !!w.opts.catch; w.m = { left: w.time || TIME, goals: [0, 0], touch: [-1, -1], at: [-99, -99], last: -1, hold: 0, still: 0, end: 0, extra: 0, sudden: false }; drop(w); },
    step(w, dt) {
      const m = w.m; if (m.end) { m.end -= dt; if (m.end <= 0) finish(w); return; }
      if (!m.puck) { for (const t of w.tubs) { t.carry = t.winding = false; t.wound = 0; } m.hold -= dt; if (m.hold <= 0) drop(w); return; } // clock stops between face-offs
      if (m.sudden && (m.extra += dt) > 60 && !w.people) return finish(w); // golden goal for as long as it takes, unless only bots are playing
      m.left = Math.max(0, m.left - dt); if (m.left === 0 && !m.sudden) { if (m.goals[0] !== m.goals[1]) finish(w); else { m.sudden = true; w.emit('sudden', {}); } }
    },
    hud: (w, t) => w.m.goals[t.team],
    botGoal(w, t) { const o = w.catch ? game(w, t) : plan(w, t), r = w.arena.route ? w.arena.route(t, o) : o; return o.hold == null || r === o ? r : Object.assign({}, r, { hold: o.hold, busy: true }); }
  });
  // Bots with a puck that can be caught. hold: what to do with the button while carrying.
  function game(w, t) {
    const p = w.m.puck, R = w.arena.rink, s = t.team ? -1 : 1, own = -s * R.GX, gz = s * (R.GZ || 0); if (!p) return { x: own * .5, z: t.z * .5 };
    const by = p.by >= 0 ? w.tubs[p.by] : null, on = w.tubs.filter(o => o.state === 'drive'), mates = on.filter(o => o.team === t.team), foes = on.filter(o => o.team !== t.team), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), net = { x: s * (R.GX + 1.5), z: gz };
    if (by === t) {
      const press = Math.min(99, ...foes.map(o => dist(o, t))), left = dist(t, net), open = o => Math.min(99, ...foes.map(f => dist(f, o)));
      let aim = net, want = left > 45 ? 1 : .45, shoot = left < 34 + t.bot * 6;
      if (!shoot && press < 24) { const m = mates.filter(o => o !== t && open(o) > 7 && (o.x - t.x) * s > -8 && dist(o, t) > 9).sort((a, b) => dist(a, net) - dist(b, net))[0]; if (m) { aim = m; want = .15; shoot = true; } }
      const off = Math.abs(TT.angDiff(t.a, Math.atan2(aim.z - t.z, aim.x - t.x)));
      return { x: aim.x, z: aim.z, ram: true, busy: true, hold: shoot ? !(t.wound >= want && off < .2) : t.winding }; // once wound up it waits for the aim
    }
    const near = q => mates.slice().sort((a, b) => dist(a, q) - dist(b, q)).indexOf(t), look = Math.min(.6, dist(t, p) / 40), go = { x: TT.clamp(p.x + p.vx * look, -R.L + 2, R.L - 2), z: TT.clamp(p.z + p.vz * look, -R.W + 2, R.W - 2) }, role = near(p);
    if (by && by.team === t.team) { // ours: get open, one ahead on each side, the last one stays home
      const rest = mates.filter(o => o !== by).sort((a, b) => (b.x - a.x) * s), k = rest.indexOf(t); if (k === rest.length - 1 && k > 0) return { x: own * .75, z: -gz + p.z * .3, slow: true };
      return { x: TT.clamp(p.x + s * (20 - k * 7), -R.GX + 8, R.GX - 8), z: TT.clamp((k % 2 ? -1 : 1) * R.W * .5, -R.W + 4, R.W - 4) };
    }
    if (role === 0 || role === 1 && mates.length > 2) return by ? { x: by.x + by.vx * look, z: by.z + by.vz * look, ram: true, foe: by } : Object.assign(go, { ram: true });
    if (role === mates.length - 1) return { x: own + s * 4, z: -gz + TT.clamp((p.z + gz) * .45, -R.GOAL + .4, R.GOAL - .4), slow: true };
    return { x: TT.clamp((p.x + own) / 2, -R.L + 3, R.L - 3), z: TT.clamp(p.z * .6 + (t.id % 2 ? 7 : -7), -R.W + 2, R.W - 2) }; // between the puck and home
  }
  function plan(w, t) {
      const p = w.m.puck, R = w.arena.rink, s = t.team ? -1 : 1, own = -s * R.GX, gz = s * (R.GZ || 0); if (!p) return { x: own * .5, z: t.z * .5 };
      const c = TT.puckCarry(t, p, s * (R.GX + 1.5), gz); if (c) return c;
      const mates = w.tubs.filter(o => o.team === t.team && o.state === 'drive'), far = o => Math.hypot(o.x - p.x, o.z - p.z) + ((o.x - p.x) * s > 0 ? 5 : 0); // being past the puck is a bad angle
      mates.sort((a, b) => far(a) - far(b)); const role = mates.indexOf(t);
      if (role === 0 || (role === 1 && mates.length > 2)) { // the two nearest both go for it
        const look = Math.min(.6, far(t) / 22), px = TT.clamp(p.x + p.vx * look, -R.L + 1, R.L - 1), pz = TT.clamp(p.z + p.vz * look, -R.W + 1, R.W - 1);
        const deep = Math.abs(px) > R.GX - .6; // level with or behind a net: bring it round to the front
        let ax = deep ? Math.sign(px) * (R.GX - 7) - px : s * (R.GX + 1) - px, reach = PR + t.r * 1.4 + .3, az = deep ? (pz >= Math.sign(px) * (R.GZ || 0) ? R.GOAL + 6 : -R.GOAL - 6) + Math.sign(px) * (R.GZ || 0) - pz : (gz - pz) * .9; const q = Math.hypot(ax, az) || 1; ax /= q; az /= q;
        const along = (px - t.x) * ax + (pz - t.z) * az, off = Math.abs((px - t.x) * az - (pz - t.z) * ax);
        if (along > .5 && off < 3) return { x: px + ax * 3, z: pz + az * 3, ram: true };       // lined up: shoot
        const side = (t.z - pz) >= 0 ? 1 : -1; return { x: px - ax * reach, z: TT.clamp(pz - az * reach + (along < 0 ? side * 5 : 0), -R.W + 1.4, R.W - 1.4) }; // circle round behind it
      }
      if (role === mates.length - 1) return { x: own + s * 2.6, z: -gz + TT.clamp((p.z + gz) * .45, -R.GOAL + .4, R.GOAL - .4) };                                            // keeper
      return { x: TT.clamp(p.x - s * 5, -R.L + 3, R.L - 3), z: TT.clamp(p.z > 0 ? p.z - 6 : p.z + 6, -R.W + 2, R.W - 2) };                                    // open for the rebound
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
