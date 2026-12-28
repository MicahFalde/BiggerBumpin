// Items: pure logic, runs in Node too. Pickups and item effects live in w.props as {kind:'pickup'|'kelp'|'soap', ...}.
// Each item: {id, name, weight, power (0..1, how much it helps a trailing tub), fits?(w) (false: never rolled here), use(w, tub)}.
// Effects ride on t.fx timers (the core counts them down). Mass and size changes are re-derived every step
// from t.fx, so they always come back when an effect ends, the tub falls out or a round restarts.
(function (g) {
  const TT = g.TT = g.TT || {};
  const IT = TT.ITEM = {
    gap: [6, 10],           // seconds between pickup spawns
    first: 5,               // first spawn after "go"
    most: 2, stay: 20,      // how many pickups are out at once; how long one waits to be taken
    restShield: 14,         // and for the shield, or it fills every gap the other two leave
    restHeavy: [20, 45],    // the same for the weight, a different wait each time; it never comes while a magnet is about, so the two take turns
    rest: 30,               // seconds without any magnet, on the floor or on a car, before another may turn up: it is meant to be a relief, worth racing for
    grab: 5.4,              // from a pickup to the car's middle: a near miss counts, or on maps this size half the passes go by it. HALO in views/items.js draws it
    anchor: { time: 5, mass: 2.6 },
    horn: { reach: 9, push: 19, stun: .25, proof: 1.2 },
    kelp: { speed: 24, fly: 1, life: 6, r: 1.4, tangle: 1.9, proof: 1.8 },
    bubble: { time: 4, r: 1.25, mass: .8 },
    soap: { time: 2.6, every: .2, life: 7, r: 1.3 },
    spring: { time: 10, push: 17, pop: 7.5, launched: 1.2, proof: 1.5 },
    magnet: { time: 10, reach: 15, rush: 95, near: 95, top: 59, metal: 1.3, home: 9, second: .3, trail: 24, tow: 70, far: 80 * TT.ROOM, tug: 12, pull: 50, grip: 260, lose: 16, cut: .22, knock: 9, slack: .25, shove: .32, shoveCap: 17, throw: .8, throwCap: 38 }, // rush, top: flying in from anywhere on the map, near: that much more close up, metal: times that for a heavy puck; second: what a magnet farther off still adds. trail, tow: a metal puck following its car, top speed and pull. tug, pull, grip: holding it on the nose. shove, throw: what the landing does to the car, plain puck and metal
    heavy: { time: 8, mass: 5, drag: .5 },
    shield: { time: 7, reach: 3.4, speed: 30 }
  };
  const near = (a, x, z, r) => (a.x - x) ** 2 + (a.z - z) ** 2 < r * r;
  const solid = (w, x, z) => { const c = w.cellAt(x, z); return !!c && c.state === 'ok' && !!w.floorAt(x, z); };

  // ---- the six items ----
  TT.item({ id: 'anchor', name: 'Anchor', weight: 1, power: .5,
    use(w, t) { t.fx.anchor = IT.anchor.time; } });

  TT.item({ id: 'foghorn', name: 'Foghorn', weight: 1, power: 1,
    use(w, t) {
      const H = IT.horn; w.emit('horn', { id: t.id, x: t.x, z: t.z });
      for (const o of w.tubs) {
        if (o === t || o.state !== 'drive' || o.fx.hornproof) continue;
        let dx = o.x - t.x, dz = o.z - t.z; const d = Math.hypot(dx, dz); if (d > H.reach) continue;
        if (d < 1e-4) { dx = Math.cos(t.a); dz = Math.sin(t.a); } else { dx /= d; dz /= d; }
        const k = H.push * (1 - .55 * d / H.reach) / o.mass;
        o.vx += dx * k; o.vz += dz * k;
        o.stun = Math.max(o.stun, H.stun); o.fx.hornproof = H.proof;
        o.lastHit = t.id; o.lastHitT = w.t;
      }
    } });

  TT.item({ id: 'kelp', name: 'Kelp Net', weight: 1, power: .7,
    use(w, t) {
      const K = IT.kelp, cx = Math.cos(t.a), cz = Math.sin(t.a), along = Math.max(0, t.vx * cx + t.vz * cz);
      w.addProp({ kind: 'kelp', owner: t.id, x: t.x + cx * 1.4, z: t.z + cz * 1.4, vx: cx * (K.speed + along), vz: cz * (K.speed + along), fly: K.fly, life: K.life, step: kelpStep });
    } });

  // Only where there is water to cross: an open edge, or hatches already gone.
  TT.item({ id: 'bubble', name: 'Bubble', weight: 1, power: .3,
    fits: w => !!w.mode.openEdge || [...w.cells.values()].some(c => c.state !== 'ok'),
    use(w, t) { t.fx.float = IT.bubble.time; } });

  // Pointless on a floor that is already slippery (ice).
  TT.item({ id: 'soap', name: 'Soap Trail', weight: 1, power: .2,
    fits: w => { for (const t of w.tubs) if (t.state === 'drive') { const f = w.floorAt(t.x, t.z); if (f) return (f.slip || 0) < .3; } return true; },
    use(w, t) { t.fx.soaping = IT.soap.time; t.soapNext = 0; } });

  TT.item({ id: 'spring', name: 'Spring Bumper', weight: 1, power: .9,
    use(w, t) { t.fx.spring = IT.spring.time; } });

  // ---- props ----
  function kelpStep(w, p, dt) {
    const K = IT.kelp;
    if (p.fly > 0) {
      p.fly -= dt; p.x += p.vx * dt; p.z += p.vz * dt;
      for (const o of w.tubs) if (o.id !== p.owner && o.state === 'drive' && near(o, p.x, p.z, o.r + .7)) { tangle(w, o, p); p.dead = true; return; }
      if (w.walls.some(s => wallNear(s, p.x, p.z))) p.fly = 0;
      if (p.fly <= 0) { p.fly = 0; if (!solid(w, p.x, p.z)) { p.dead = true; w.emit('sink', { kind: 'kelp', x: p.x, z: p.z }); return; } w.emit('settle', { kind: 'kelp', x: p.x, z: p.z }); }
      return;
    }
    p.life -= dt;
    if (p.life <= 0 || !solid(w, p.x, p.z)) { p.dead = true; return; }
    for (const o of w.tubs) if (o.state === 'drive' && o.y < 1 && !(o.id === p.owner && p.age < 2.5) && near(o, p.x, p.z, o.r + K.r * .6)) { tangle(w, o, p); p.dead = true; return; }
  }
  function wallNear(s, x, z) {
    if ((s.hop || 1.4) < .5) return false;
    const dx = s.x2 - s.x1, dz = s.z2 - s.z1, L = dx * dx + dz * dz, u = L ? TT.clamp(((x - s.x1) * dx + (z - s.z1) * dz) / L, 0, 1) : 0;
    return Math.hypot(x - s.x1 - dx * u, z - s.z1 - dz * u) < s.r + .4;
  }
  function tangle(w, o, p) {
    if (o.fx.netproof || o.fx.float) { w.emit('tear', { id: o.id, x: p.x, z: p.z }); return; } // a bubble or a fresh escape shrugs it off
    o.fx.tangle = IT.kelp.tangle; o.fx.netproof = IT.kelp.tangle + IT.kelp.proof;
    if (p.owner !== o.id) { o.lastHit = p.owner; o.lastHitT = w.t; }
    w.emit('tangle', { id: o.id, by: p.owner, x: o.x, z: o.z });
  }
  function soapStep(w, p, dt) {
    p.life -= dt;
    if (p.life <= 0 || !solid(w, p.x, p.z)) { p.dead = true; return; }
    for (const o of w.tubs) if (o.state === 'drive' && o.y < .5 && o.id !== p.owner && near(o, p.x, p.z, p.r)) o.fx.soap = Math.max(o.fx.soap || 0, .35);
  }
  function pickupStep(w, p, dt) {
    if ((p.life -= dt) <= 0) { p.dead = true; return; }
    if (!solid(w, p.x, p.z)) { p.dead = true; w.emit('sink', { kind: 'pickup', x: p.x, z: p.z }); return; }
    if (w.phase !== 'play') return;
    for (const o of w.tubs) if (o.state === 'drive' && (p.gives || !o.item) && o.y < 1.5 && near(o, p.x, p.z, IT.grab)) {
      if (p.gives === 'heavy' && !w.props.some(q => (q.kind === 'puck' || q.kind === 'ball') && !q.dead)) continue; // between goals there is nothing to weigh down: it waits
      if (p.gives) { if (p.gives === 'heavy') { for (const q of w.props) if ((q.kind === 'puck' || q.kind === 'ball') && !q.dead) { q.heavy = IT.heavy.time; q.vx *= .15; q.vz *= .15; w.emit('heavy', { id: o.id, x: q.x, z: q.z }); } } else { o.fx.magnet = o.fx.shield = 0; o.fx[p.gives] = IT[p.gives].time; } p.dead = true; w.emit('power', { id: o.id, gives: p.gives, x: p.x, z: p.z }); return; } // drive over it and it works, no button
      o.item = roll(w, o); p.dead = true; w.emit('get', { id: o.id, item: o.item, x: p.x, z: p.z }); return;
    }
  }

  // Magnet and shield, only where there is a puck or ball. As in Big Bumpin', the magnet pulls as hard from across the map as from close by and never brakes the puck, so it lands with a
  // bang (TT.puckCatch) and only then rides on the nose (t.held = the puck it caught). A rival in between is just a body in the way; a hard hit on the puck shakes it loose (p.slack).
  // It is never pulled over the car's own goal line (p.fence, set by the mode). t.link is for the picture: { p, near 0..1, cut, far }. The shield bats the puck away before it arrives.
  TT.puckPull = function (w, p, dt) {
    const M = IT.magnet, r = p.r || .75, on = t => t.state === 'drive' && t.fx.magnet > 0;
    p.slack = Math.max(0, (p.slack || 0) - dt); if (p.heavy > 0) { p.heavy = Math.max(0, p.heavy - dt); if (!w.tubs.some(on)) { const k = Math.exp(-IT.heavy.drag * dt); p.vx *= k; p.vz *= k; } }
    p.top = w.tubs.some(on) ? M.top : 0; // the modes let it fly past their own limit while a magnet has it
    let first = null, best = 1e9; for (const t of w.tubs) if (on(t)) { const d = t.held === p ? -1 : Math.hypot(p.x - t.x, p.z - t.z); if (d < best) { best = d; first = t; } } // two magnets even out and the puck hangs between them, so the one that has it, or is nearest, wins
    for (const t of w.tubs) {
      t.link = null; if (!on(t)) t.held = null; if (t.state !== 'drive' || !(t.fx.magnet > 0 || t.fx.shield > 0)) continue;
      if (t.fx.magnet > 0) {
        if (Math.hypot(p.x - t.x, p.z - t.z) < M.reach && w.tubs.some(o => o !== t && o.state === 'drive' && !(w.mode.teams && o.team === t.team) && Math.hypot(o.vx, o.vz) > M.knock && TT.touch(o, p.x, p.z, r + .55))) { p.slack = M.slack; t.held = null; }
        if (t.held && (t.held !== p || !(p.heavy > 0) && Math.hypot(p.x - t.x, p.z - t.z) > M.lose)) t.held = null;
        const off = t.held ? 1.4 * t.r + r + .3 : 0, q = { x: t.x + Math.cos(t.a) * off, z: t.z + Math.sin(t.a) * off }; if (p.fence) p.fence(t, q); // at the car until it has hit; after that at a spot clear of the nose
        const nx = q.x - p.x, nz = q.z - p.z, d = Math.hypot(nx, nz), near = Math.max(0, 1 - d / M.reach) ** 2, hold = (p.slack > 0 ? M.cut : 1) * (t === first ? 1 : M.second); if (d < .05 || d > M.far) continue;
        t.link = { p, near, cut: p.slack > 0, far: d >= M.reach };
        if (t.held && p.heavy > 0) { // metal: it lags behind and never holds the car back, but it keeps coming
          const gap = Math.hypot(p.x - t.x, p.z - t.z) - t.r * 1.4 - r, v = Math.min(M.trail, Math.max(0, gap) * 5), k = Math.min(1, M.tow * dt / (Math.hypot(nx / d * v - p.vx, nz / d * v - p.vz) || 1)); p.vx += (nx / d * v - p.vx) * k; p.vz += (nz / d * v - p.vz) * k; continue;
        }
        if (t.held) { const k = (M.tug + (M.pull - M.tug) * Math.sqrt(near) + M.grip * near) * Math.min(1, d) * dt, s = 1 - Math.exp(-(2 + 16 * near) * dt); p.vx += nx / d * k + (t.vx - p.vx) * s; p.vz += nz / d * k + (t.vz - p.vz) * s; continue; }
        const ux = nx / d, uz = nz / d, inn = p.vx * ux + p.vz * uz, k = Math.max(0, Math.min((M.rush + M.near * near) * (p.heavy > 0 ? M.metal : 1) * hold * dt, M.top - inn)), s = 1 - Math.exp(-M.home * hold * dt), side = (p.vx - t.vx) * -uz + (p.vz - t.vz) * ux;
        p.vx += ux * k + uz * side * s; p.vz += uz * k - ux * side * s; // only the sideways part is damped, or it would circle the car
      }
      else if (!p.calm) { const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz) || 1; if (d < IT.shield.reach + r) TT.puckKick(w, t, p, dx / d, dz / d); }
    }
  };
  // A magnet's puck reaching its own car, h from TT.touch: the first contact shoves the car, a metal puck far harder, and then the car has it. Once held it never pushes its own car.
  // Returns 0 when there is no magnet (the mode bounces it as usual), else how hard it landed, at least a hair over 0.
  TT.puckCatch = function (w, t, p, h) {
    if (!(t.fx.magnet > 0)) return 0;
    const M = IT.magnet, heavy = p.heavy > 0; p.x += h.nx * h.depth; p.z += h.nz * h.depth; let hit = 0;
    if (!t.held) { hit = Math.max(0, (h.vx - p.vx) * h.nx + (h.vz - p.vz) * h.nz); t.held = p; if (hit > 5) { const j = heavy ? Math.min(M.throwCap, hit * M.throw) : Math.min(M.shoveCap, hit * M.shove); t.vx -= h.nx * j; t.vz -= h.nz * j; w.emit('slam', { id: t.id, x: p.x, z: p.z, power: hit, heavy }); } }
    const inn = (p.vx - t.vx) * h.nx + (p.vz - t.vz) * h.nz; if (inn < 0) { p.vx -= h.nx * inn; p.vz -= h.nz * inn; }
    return hit + 1e-6;
  };
  // Where a bot with a working magnet goes once the puck is on its nose: straight at the far goal. Null while there is nothing to carry.
  TT.puckCarry = (t, p, x, z) => (t.fx.magnet > 0 && Math.hypot(p.x - t.x, p.z - t.z) < 6.5 + (p.r || .75) ? { x, z, ram: true, busy: true } : null);
  TT.puckMass = (p, m) => (p.heavy > 0 ? m * IT.heavy.mass : m); // a heavy puck: a hit sends it sliding about half as fast as a plain one
  TT.puckPart = (t, p, nx, nz, over) => { const k = p.heavy > 0 ? .35 : 1; p.x += nx * over * k; p.z += nz * over * k; t.x -= nx * over * (1 - k); t.z -= nz * over * (1 - k); }; // out of each other: the puck gives way, or the car does
  TT.puckKick = function (w, t, p, nx, nz) {
    if (!(t.fx.shield > 0)) return; if (p.touched) p.touched(w, t, p); const v = p.vx * nx + p.vz * nz, S = IT.shield.speed; if (v >= S * .9) return; p.vx += nx * (S - v); p.vz += nz * (S - v); if (w.t - (t.batted || -9) > .25) { t.batted = w.t; w.emit('bat', { id: t.id, x: p.x, z: p.z }); }
  };

  // Any car can be destroyed: hard hits from rivals add up (t.dmg, 100 is the end), it smokes, burns and blows apart, and is back whole a moment later. It costs no life and no points beyond what a trip off the
  // edge would (a dropped flag, scattered pearls). Wreckers and Scrap keep their own health, and in Short Fuse blowing up means something else. Quiet for a while, a car mends.
  // hurt: how much of a hit counts; most: what one hit can do, so it always takes three; slam: softer than this is only shoving and counts for nothing, or a crowd round one spot would never stop blowing up; gap: seconds between hits that count; tough: a car fresh from a wreck takes this long to get as easy to break again.
  const SM = TT.SMASH = { hurt: .3, most: 40, slam: 30, gap: .8, tough: 40, wait: 5, box: 10, bat: 2, batSlam: 20, rest: 5, mend: 12 };
  TT.smash = function (w, att, vic, power) {
    if (w.phase !== 'play' || w.mode.hp || w.mode.id === 'fuse' || att.team === vic.team || !TT.kit) return; const bat = att.fx.shield > 0; if (power < (bat ? SM.batSlam : SM.slam)) return; // a shield is a weapon too: lighter hits count, and they do twice the harm
    for (const [t, d, by] of [[vic, TT.kit.crash(att, vic, power)[0], att]]) { // only the car that was hit is hurt, never the one that hit it
      if (t.state !== 'drive' || t.safe > 0 || t.fx.shield > 0 || d < .5) continue;
      if (w.t - (t.dmgT || -9) < SM.gap) continue; t.dmg = (t.dmg || 0) + Math.min(SM.most, d * SM.hurt) * (bat ? SM.bat : 1) * Math.min(1, .2 + (w.t - (t.smashT == null ? -99 : t.smashT)) / SM.tough); t.dmgT = w.t; if (t.dmg < 100) continue; t.smashT = w.t;
      w.emit('wreck', { id: t.id, by: by.id, x: t.x, z: t.z }); if (w.mode.onOut && !w.mode.lives) w.mode.onOut(w, t, -1);
      Object.assign(t, { state: 'wait', wait: w.mode.teams ? SM.box : SM.wait, dmg: 0, item: null, fx: {}, held: null, boosting: false });
    }
  };
  TT.mend = (w, dt) => { for (const t of w.tubs) if (t.dmg > 0) t.dmg = t.state !== 'drive' || w.phase === 'count' ? 0 : w.t - t.dmgT > SM.rest ? Math.max(0, t.dmg - SM.mend * dt) : t.dmg; };

  // A goal ends whatever anyone was carrying: everybody starts the next face-off level.
  TT.powersOff = w => { for (const t of w.tubs) { t.fx.magnet = t.fx.shield = 0; t.held = null; t.link = null; } for (const p of w.props) if (p.gives) p.dead = true; if (w.it) w.it.next = Math.max(w.it.next, 5); w.emit('powersOff', {}); }; // nor is any left lying there to be picked up while everyone celebrates, and none comes before play is on again

  // Trailing tubs: weights lean toward stronger items, by up to +120% at the very back.
  function standing(w, t) { const s = w.mode.hud ? w.mode.hud(w, t) : t.score; return typeof s === 'number' && isFinite(s) ? s : 0; }
  function roll(w, t) {
    let lo = 1e9, hi = -1e9; for (const o of w.tubs) { const s = standing(w, o); lo = Math.min(lo, s); hi = Math.max(hi, s); }
    const behind = hi > lo ? (hi - standing(w, t)) / (hi - lo) : 0;
    const list = Object.values(TT.items).filter(i => !i.fits || i.fits(w)), wt = list.map(i => i.weight * (1 + 1.2 * behind * (i.power || 0)));
    let r = w.rnd() * wt.reduce((a, b) => a + b, 0);
    for (let i = 0; i < list.length; i++) { r -= wt[i]; if (r <= 0) return list[i].id; }
    return list[list.length - 1].id;
  }
  TT.itemRoll = roll;

  // Where pickups land: the same four spots all match, two on the line between the sides and one in each half, moved to the nearest hatch a car can reach with room around it.
  TT.itemSpots = function (w) {
    const S = w.it; if (S.spots) return S.spots; const out = [], R = w.arena.rink, L = R ? R.L : 36 * TT.ROOM, W = R ? R.W : 19.5 * TT.ROOM, N = TT.nav && TT.nav.of(w), t = w.tubs.find(q => q.state === 'drive'); if (!N || !t) return out;
    const F = TT.nav.flood(w, N, t); if (!F) return out; const ok = N.list.filter(n => F.dist[n] < 1e9).map(n => N.cells[n]).filter(c => solid(w, c.x, c.z) && !w.walls.some(s => wallNear(s, c.x, c.z)) && !(R && Math.abs(c.x) > R.GX - 4 && Math.abs(Math.abs(c.z) - Math.abs(R.GZ)) < R.GOAL + 3)); // nor in a goal's mouth
    for (const [x, z] of [[0, -W * .58], [0, W * .58], [-L * .42, 0], [L * .42, 0]]) { let b = null, bd = 1e9; for (const c of ok) { const d = Math.hypot(c.x - x, c.z - z); if (d < bd && !out.some(q => Math.hypot(q.x - c.x, q.z - c.z) < 14)) { bd = d; b = c; } } if (b) out.push({ x: b.x, z: b.z }); }
    return (S.spots = out);
  };

  // ---- per step ----
  TT.itemStep = function (w, dt) {
    const S = w.it && w.it.round === w.round && w.it.w === w ? w.it : (w.it = { w, round: w.round, next: IT.first, mag: w.t - IT.rest * .5, bat: -99, iron: w.t + IT.restHeavy[0] * w.rnd() }); // the first magnet comes a little sooner
    if (w.tubs.some(t => t.fx.magnet > 0) || w.props.some(p => p.gives === 'magnet')) S.mag = w.t; if (w.props.some(p => p.gives === 'shield') || w.tubs.some(t => t.fx.shield > 0)) S.bat = w.t; if (w.props.some(p => p.heavy > 0 || p.gives === 'heavy')) { if (!S.out) S.wait = IT.restHeavy[0] + w.rnd() * (IT.restHeavy[1] - IT.restHeavy[0]); S.out = true; S.iron = w.t + S.wait; } else S.out = false;
    for (const t of w.tubs) {
      mods(t);
      if (t.fx.soaping && t.state === 'drive') {
        t.soapNext = (t.soapNext || 0) - dt;
        if (t.soapNext <= 0 && t.y < .5) {
          t.soapNext = IT.soap.every; const bx = t.x - Math.cos(t.a) * 1.1, bz = t.z - Math.sin(t.a) * 1.1;
          if (solid(w, bx, bz)) w.addProp({ kind: 'soap', owner: t.id, x: bx, z: bz, r: IT.soap.r, life: IT.soap.life, spin: w.rnd() * 6.28, step: soapStep });
        }
      }
    }
    if (w.opts.items === false || w.phase !== 'play') return;
    S.next -= dt; if (S.next > 0) return;
    S.next = IT.gap[0] + w.rnd() * (IT.gap[1] - IT.gap[0]);
    const have = w.props.filter(p => p.kind === 'pickup'); if (have.length >= IT.most) return;
    const free = TT.itemSpots(w).filter(q => solid(w, q.x, q.z) && !have.some(p => near(p, q.x, q.z, 3)) && !w.tubs.some(t => t.state === 'drive' && near(t, q.x, q.z, IT.grab + 2)));
    let gives = null; if (w.mode.puck) { // the puck games have only the three that work on touch, one of a kind at a time
      const kinds = ['shield', 'heavy', 'magnet'].filter(k => !have.some(p => p.gives === k) && !(k === 'shield' && w.t - S.bat < IT.restShield) && !(k === 'magnet' && (w.t - S.mag < IT.rest || S.out)) && !(k === 'heavy' && (w.t < S.iron || S.mag === w.t))); if (!kinds.length) return;
      gives = kinds[Math.floor(w.rnd() * kinds.length)];
    }
    if (free.length) { const c = free[Math.floor(w.rnd() * free.length)]; w.addProp({ kind: 'pickup', x: c.x, z: c.z, life: IT.stay, step: pickupStep, gives }); w.emit('spawn', { kind: 'pickup', x: c.x, z: c.z }); return; }
    S.next = .5; // every spot is taken or has a car on it: look again soon
  };
  // Mass and size come from active effects only. Applied as a change relative to what was last applied,
  // so a mode that sets its own mass or size keeps it.
  function mods(t) {
    const m = (t.fx.anchor ? IT.anchor.mass : 1) * (t.fx.float ? IT.bubble.mass : 1), r = t.fx.float ? IT.bubble.r - 1 : 0;
    const was = t.itemMod || (t.itemMod = { m: 1, r: 0 });
    if (was.m !== m) { t.mass = t.mass / was.m * m; was.m = m; }
    if (was.r !== r) { t.r = t.r - was.r + r; was.r = r; }
  }
  TT.itemMods = mods;

  // Every hard bump. n points from attacker to victim.
  TT.itemHit = function (w, att, vic, power, nx, nz) {
    if (att.fx.spring) launch(w, att, vic, nx, nz);
    else if (vic.fx.spring) launch(w, vic, att, -nx, -nz);
  };
  function launch(w, from, o, nx, nz) {
    const S = IT.spring; delete from.fx.spring;
    w.emit('boing', { id: from.id, x: (from.x + o.x) / 2, z: (from.z + o.z) / 2 });
    if (o.fx.springproof) return;
    const k = S.push / Math.sqrt(o.mass);
    o.vx += nx * k; o.vz += nz * k; o.vy = Math.max(o.vy, S.pop / Math.sqrt(o.mass)); o.y = Math.max(o.y, .05);
    o.fx.launched = S.launched; o.fx.springproof = S.proof;
    o.lastHit = from.id; o.lastHitT = w.t;
    w.emit('launch', { id: o.id, by: from.id, x: o.x, z: o.z });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
