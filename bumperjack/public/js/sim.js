// Pure simulation. No DOM, no three.js. Ground plane is x/z, y is height above the floor.
// Everything pluggable registers itself: TT.arena(def), TT.mode(def), TT.item(def).
(function (g) {
  const TT = g.TT = g.TT || {};
  TT.arenas = {}; TT.modes = {}; TT.items = {};
  TT.arena = d => (TT.arenas[d.id] = d);
  TT.mode = d => (TT.modes[d.id] = d);
  TT.item = d => (TT.items[d.id] = d);

  // An arena may limit itself with only:[mode ids]; a mode may limit itself with arenas:[ids]. Menus and tests ask here.
  TT.fits = (m, a) => (!m.arenas || m.arenas.includes(a.id)) && (!a.only || a.only.includes(m.id));

  const CELL = TT.CELL = 2;                 // deck hatch size
  const P = TT.PHYS = {
    accel: 30, boostAccel: 62, drag: 1.7, grip: 5.5, turn: 9, gravity: 26, maxSpeed: 26,
    bounce: 0.85, kick: 3.2, boostKick: 0.55, wallBounce: 0.8,
    boostDrain: 0.75, boostFill: 0.22, stunPer: 0.035, stunMax: 0.7, outDepth: -9, respawn: 1.6
  };
  const clamp = TT.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const angDiff = TT.angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // opts: { arena, mode, seats:[{name,driver,tub,bot:null|0|1|2,team}], seed, items:true, length }
  TT.createWorld = function (opts) {
    const arena = TT.arenas[opts.arena], mode = TT.modes[opts.mode];
    if (!arena || !mode) throw new Error('unknown arena or mode: ' + opts.arena + '/' + opts.mode);
    const w = {
      arena, mode, opts, t: 0, phase: 'count', phaseT: 3, round: 1, clock: 0,
      rnd: rng(opts.seed || 1), events: [], tubs: [], cells: new Map(), walls: [], props: [], pads: [],
      a: {}, m: {}, result: null, nextId: 1
    };
    w.emit = (t, d) => w.events.push(Object.assign({ t }, d));
    w.cellAt = (x, z) => w.cells.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL));
    w.floorAt = (x, z) => {
      const c = w.cellAt(x, z);
      if (!c || c.state === 'gone') return null;
      return arena.floor ? arena.floor(w, x, z, c) : FLAT;
    };
    w.addProp = p => { p.id = w.nextId++; p.age = 0; w.props.push(p); return p; };
    w.live = () => w.tubs.filter(t => t.state === 'drive' || t.state === 'fall' || t.state === 'wait');
    opts.seats.forEach((s, i) => w.tubs.push({
      id: i, name: s.name, driver: s.driver || 0, paint: s.tub || null, bot: s.bot == null ? null : s.bot,
      team: mode.teams ? (s.team == null ? i % 2 : s.team) : i,
      x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, a: 0, r: 1, mass: 1, boost: 1, boosting: false, stun: 0,
      state: 'drive', wait: 0, safe: 0, item: null, fx: {}, score: 0, wins: 0, hits: 0, outs: 0, lastHit: -1, lastHitT: -99,
      input: { x: 0, z: 0, boost: false, item: false }, itemHeld: false, brain: {}
    }));
    startRound(w);
    return w;
  };
  const FLAT = { h: 0, vx: 0, vz: 0, gx: 0, gz: 0, slip: 0 };
  TT.FLAT = FLAT;

  function startRound(w) {
    w.cells.clear(); w.props.length = 0; w.a = {}; w.m = {}; w.clock = 0;
    const R = w.arena.size;
    for (let i = -R; i < R; i++) for (let k = -R; k < R; k++) {
      const x = (i + .5) * CELL, z = (k + .5) * CELL;
      if (w.arena.has(x, z)) w.cells.set(i + ',' + k, { i, k, x, z, state: 'ok', t: 0, owner: -1 });
    }
    w.walls = (w.arena.walls ? w.arena.walls(!!w.mode.openEdge) : []).map(s => Object.assign({ bounce: P.wallBounce, r: .3 }, s));
    if (w.arena.init) w.arena.init(w);
    w.tubs.forEach((t, i) => { t.score = 0; place(w, t, i); t.boost = 1; t.item = null; t.fx = {}; t.safe = 0; });
    if (w.mode.init) w.mode.init(w);
    w.emit('round', { n: w.round });
  }
  function place(w, t, i) {
    const s = w.arena.spawn(i == null ? t.id : i, w.tubs.length, t.team);
    let { x, z } = s;
    if (!w.floorAt(x, z)) { // hatch is gone: nearest to centre that still exists
      let best = null, bd = 1e9;
      for (const c of w.cells.values()) if (c.state === 'ok') { const d = c.x * c.x + c.z * c.z; if (d < bd) { bd = d; best = c; } }
      if (best) { x = best.x; z = best.z; }
    }
    Object.assign(t, { x, z, y: 0, vx: 0, vz: 0, vy: 0, a: s.a == null ? Math.atan2(-z, -x) : s.a, state: 'drive', stun: 0, safe: 1.5, lastHit: -1 });
    t.brain = {};
  }
  TT.place = place;

  TT.step = function (w, dt) {
    w.t += dt;
    if (w.phase === 'over') return;
    if (w.phase === 'count') { w.phaseT -= dt; if (w.phaseT <= 0) { w.phase = 'play'; w.emit('go', {}); } else if (w.arena.step) w.arena.step(w, dt, true); return; }
    if (w.phase === 'roundEnd') { w.phaseT -= dt; if (w.phaseT <= 0) { w.round++; w.phase = 'count'; w.phaseT = 3; startRound(w); return; } }
    w.clock += dt;
    if (w.arena.step) w.arena.step(w, dt, false);
    for (const c of w.cells.values()) if (c.state === 'shake') { c.t -= dt; if (c.t <= 0) { c.state = 'gone'; w.emit('drop', { i: c.i, k: c.k, x: c.x, z: c.z }); } }
    if (w.phase === 'play' && w.mode.step) w.mode.step(w, dt);
    if (TT.itemStep) TT.itemStep(w, dt);
    // Go through the cars forwards one step and backwards the next, so no seat number is favoured.
    const flip = w.flip = !w.flip, order = flip ? w.tubs : w.tubs.slice().reverse();
    for (const t of order) {
      if (t.bot != null && t.state === 'drive' && TT.bot) TT.bot(w, t, dt);
      moveTub(w, t, dt);
    }
    for (let i = 0; i < w.tubs.length; i++) for (let j = i + 1; j < w.tubs.length; j++) bump(w, order[i], order[j]);
    for (const p of w.props) { p.age += dt; if (p.step) p.step(w, p, dt); }
    w.props = w.props.filter(p => !p.dead);
  };

  function moveTub(w, t, dt) {
    if (t.state === 'out') return;
    if (t.state === 'wait') { t.wait -= dt; if (t.wait <= 0) { place(w, t); w.emit('back', { id: t.id }); } return; }
    for (const k in t.fx) { t.fx[k] -= dt; if (t.fx[k] <= 0) delete t.fx[k]; }
    t.safe = Math.max(0, t.safe - dt); t.stun = Math.max(0, t.stun - dt);
    const n = t.input, mag = Math.min(1, Math.hypot(n.x, n.z));
    const f = w.floorAt(t.x, t.z), floating = t.fx.float > 0;
    const grounded = t.y <= 0.02 && (f || floating) && t.state === 'drive';
    if (grounded) {
      const fl = f || FLAT, ctl = 1 - .85 * Math.min(1, t.stun * 2);
      if (mag > .12) t.a += angDiff(t.a, Math.atan2(n.z, n.x)) * Math.min(1, P.turn * ctl * (t.fx.tangle ? .25 : 1) * dt);
      t.boosting = !!n.boost && t.boost > 0 && mag > .12;
      if (t.boosting) t.boost = Math.max(0, t.boost - P.boostDrain * dt);
      else if (!n.boost) t.boost = Math.min(1, t.boost + P.boostFill * dt);
      const cx = Math.cos(t.a), cz = Math.sin(t.a);
      const acc = (t.boosting ? P.boostAccel : P.accel) * mag * ctl * (t.fx.tangle ? .6 : 1) * (fl.trac == null ? 1 : fl.trac) / (.5 + .5 * t.mass); // trac: how well wheels bite (ice is low)
      t.vx += (cx * acc + (fl.gx || 0)) * dt; t.vz += (cz * acc + (fl.gz || 0)) * dt;
      // friction acts against motion relative to the floor, sideways grip against skid
      const slip = Math.max(fl.slip || 0, t.fx.soap ? .9 : 0);
      let rx = t.vx - (fl.vx || 0), rz = t.vz - (fl.vz || 0);
      const d = Math.exp(-P.drag * (1 - slip * .7) * dt); rx *= d; rz *= d;
      const side = -rx * cz + rz * cx, g2 = side * (1 - Math.exp(-P.grip * (1 - slip) * ctl * dt));
      rx += cz * g2; rz -= cx * g2;
      t.vx = rx + (fl.vx || 0); t.vz = rz + (fl.vz || 0);
      if (t.vy <= 0) { if (t.vy < -5) w.emit('land', { id: t.id, x: t.x, z: t.z }); t.y = 0; t.vy = 0; }
    } else {
      t.boosting = false; t.vy -= P.gravity * dt;
      if (t.y <= 0 && !f && !floating && t.state === 'drive') { t.state = 'fall'; w.emit('fall', { id: t.id, by: w.t - t.lastHitT < 4 ? t.lastHit : -1, x: t.x, z: t.z }); }
    }
    const v = Math.hypot(t.vx, t.vz), cap = P.maxSpeed * (t.fx.launched ? 1.6 : 1);
    if (v > cap) { t.vx *= cap / v; t.vz *= cap / v; }
    t.x += t.vx * dt; t.z += t.vz * dt; t.y += t.vy * dt;
    if (t.state === 'drive' && t.y < 0 && w.floorAt(t.x, t.z)) t.y = 0;
    if (t.state === 'drive') for (const s of w.walls) hitWall(w, t, s);
    if (t.y < P.outDepth) {
      t.outs++; t.item = null; t.fx = {}; w.emit('splash', { id: t.id, x: t.x, z: t.z });
      const by = w.t - t.lastHitT < 5 ? t.lastHit : -1;
      const again = w.mode.onOut ? w.mode.onOut(w, t, by) : true;
      if (again === false) t.state = 'out'; else { t.state = 'wait'; t.wait = P.respawn; }
    }
    if (n.item && !t.itemHeld && t.item && t.state === 'drive' && w.phase === 'play') { const it = TT.items[t.item]; t.item = null; w.emit('use', { id: t.id, item: it.id, x: t.x, z: t.z }); it.use(w, t); }
    t.itemHeld = n.item;
  }

  // Walls are capsules: {x1,z1,x2,z2,r,bounce, vx?,vz? (moving wall velocity), hop? (height it blocks up to)}
  function hitWall(w, t, s) {
    if (t.y > (s.hop || 1.4)) return;
    const dx = s.x2 - s.x1, dz = s.z2 - s.z1, L = dx * dx + dz * dz;
    const u = L ? clamp(((t.x - s.x1) * dx + (t.z - s.z1) * dz) / L, 0, 1) : 0;
    let nx = t.x - (s.x1 + dx * u), nz = t.z - (s.z1 + dz * u), d = Math.hypot(nx, nz);
    const need = t.r + s.r; if (d >= need) return;
    if (d < 1e-6) { nx = 1; nz = 0; d = 1; }
    nx /= d; nz /= d; t.x += nx * (need - d); t.z += nz * (need - d);
    const vn = (t.vx - (s.vx || 0)) * nx + (t.vz - (s.vz || 0)) * nz;
    if (vn < 0) {
      t.vx -= (1 + s.bounce) * vn * nx; t.vz -= (1 + s.bounce) * vn * nz;
      if (vn < -5) { w.emit('wall', { id: t.id, power: -vn, x: t.x - nx * t.r, z: t.z - nz * t.r }); if (s.onHit) s.onHit(w, t, -vn); }
    }
  }
  function bump(w, a, b) {
    if (a.state !== 'drive' || b.state !== 'drive' || Math.abs(a.y - b.y) > 1.3) return;
    let nx = b.x - a.x, nz = b.z - a.z, d = Math.hypot(nx, nz); const need = a.r + b.r;
    if (d >= need) return;
    if (d < 1e-6) { nx = 1; nz = 0; d = 1; }
    nx /= d; nz /= d;
    const im = 1 / a.mass, jm = 1 / b.mass, push = (need - d) / (im + jm);
    a.x -= nx * push * im; a.z -= nz * push * im; b.x += nx * push * jm; b.z += nz * push * jm;
    const va = a.vx * nx + a.vz * nz, vb = b.vx * nx + b.vz * nz, close = va - vb;
    if (close <= 0) return;
    const even = Math.abs(va + vb) < .5, aHits = even ? w.rnd() < .5 : va > -vb, att = aHits ? a : b, vic = aHits ? b : a;
    let J = (1 + P.bounce) * close / (im + jm);
    if (close > 3) J += P.kick * .5;
    if (att.boosting) J *= 1 + P.boostKick;
    const ka = vic === a ? 1.12 : .8, kb = vic === b ? 1.12 : .8; // the one who got hit moves more
    a.vx -= nx * J * im * ka; a.vz -= nz * J * im * ka; b.vx += nx * J * jm * kb; b.vz += nz * J * jm * kb;
    if (close > 3) {
      vic.stun = Math.max(vic.stun, Math.min(P.stunMax, close * P.stunPer));
      if (w.t - (att.lastHitOut || -9) > .15) att.hits++;
      att.lastHitOut = w.t;
      vic.lastHit = att.id; vic.lastHitT = w.t;
      const ev = { a: att.id, b: vic.id, power: close, x: a.x + nx * a.r, z: a.z + nz * a.r };
      if (TT.itemHit) TT.itemHit(w, att, vic, close, aHits ? nx : -nx, aHits ? nz : -nz);
      if (w.phase === 'play' && w.mode.onHit) w.mode.onHit(w, att, vic, close);
      w.emit('hit', ev);
    }
  }

  // Modes call these to finish.
  TT.endRound = (w, winners) => { if (w.phase !== 'play') return; w.phase = 'roundEnd'; w.phaseT = 3; w.emit('roundEnd', { winners }); };
  TT.endMatch = (w, ranking) => { if (w.phase === 'over') return; w.phase = 'over'; w.result = ranking; w.emit('over', { ranking }); };
  // ids sorted best first, by any numeric key
  TT.rank = (w, key) => w.tubs.slice().sort((a, b) => key(b) - key(a)).map(t => ({ id: t.id, team: t.team, value: key(t) }));
})(typeof globalThis !== 'undefined' ? globalThis : this);
