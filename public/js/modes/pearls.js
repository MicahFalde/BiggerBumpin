// Pearl Rush: pearls wash up on deck. Drive over them to carry them; a hit of 10 or more spills some of what you carry,
// more the harder the hit, then you are safe for a second. Most pearls carried when the time runs out wins.
// Events: 'wave' {x,z} when a cluster washes up, 'pearl' {id,x,z,n,big} when picked up, 'spill' {id,by,n,x,z,sea?} when knocked loose or lost overboard.
(function (g) {
  const TT = g.TT, K = TT.kit, TIME = 90, BIG = 3, SPILL = 10, PHYS = { fric: 3.5, bounce: .35, slope: .6, wall: .5 };
  function pearl(w, x, z, o) {
    return w.addProp(Object.assign({ kind: 'pearl', x, z, y: 0, vx: 0, vz: 0, vy: 0, r: .45, v: 1, wait: 0, from: -1, step: stepPearl }, o));
  }
  function stepPearl(w, p, dt) {
    p.wait = Math.max(0, p.wait - dt); K.roll(w, p, dt, PHYS);
    if (p.lost) { p.dead = true; w.emit('spill', { id: -1, by: -1, n: p.v, x: p.x, z: p.z, sea: true }); }
  }
  TT.mode({
    id: 'pearls', name: 'Pearl Rush', teams: false, openEdge: false, goal: 'Carry the most pearls', what: 'Grab pearls. Get hit and you drop them', time: TIME,
    init(w) { w.m = { next: 1.2, wave: 2.5, big: 20 }; K.clock(w, TIME); },
    step(w, dt) {
      const m = w.m, on = w.props.filter(p => p.kind === 'pearl');
      m.next -= dt; m.big -= dt; m.wave -= dt;
      if (m.next <= 0 && on.length < 14 + w.tubs.length) { // a steady trickle of single pearls
        m.next = .5 + w.rnd() * .35; const c = K.spot(w, c => !on.some(p => Math.abs(p.x - c.x) + Math.abs(p.z - c.z) < 3));
        if (c) pearl(w, c.x + (w.rnd() - .5), c.z + (w.rnd() - .5), { y: 3, wait: .3 });
      }
      if (m.wave <= 0) { // now and then a wave washes a cluster up in one spot: a race
        m.wave = 3.5 + w.rnd() * 1.5; const c = K.spot(w, null, 2.5);
        if (c) { w.emit('wave', { x: c.x, z: c.z }); for (let i = 0, n = 5 + Math.floor(w.rnd() * 3); i < n; i++) { const a = w.rnd() * 6.28, d = 1 + w.rnd() * 2.5, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; const q = w.cellAt(x, z); if (q && q.state === 'ok' && K.wallDist(w, x, z) > .6) pearl(w, x, z, { y: 2.5 + w.rnd(), wait: .35 }); } }
      }
      if (m.big <= 0) { // the big one shows up near the middle, where the crowd is
        m.big = 16 + w.rnd() * 6; const c = K.spot(w, c => Math.hypot(c.x, c.z) < 14, 2) || K.spot(w);
        if (c) pearl(w, c.x, c.z, { y: 7, wait: .5, v: BIG, r: .7, big: true });
      }
      for (const t of w.tubs) {
        if (t.state !== 'drive' || t.y > 1.2) continue;
        for (const p of on) if (!p.dead && p.wait <= 0 && p.y < 1.4 && !(p.from === t.id && p.age < 1) && Math.hypot(p.x - t.x, p.z - t.z) < t.r + p.r + .15) {
          p.dead = true; t.score += p.v; w.emit('pearl', { id: t.id, x: p.x, z: p.z, n: p.v, big: !!p.big });
        }
      }
      K.tick(w, dt, t => t.score);
    },
    onHit(w, att, vic, power) {
      if (power < SPILL || vic.score <= 0 || w.t - (vic.spilt || -9) < 1) return;
      vic.spilt = w.t;
      const n = Math.min(vic.score, 15, Math.max(1, Math.round(vic.score * TT.clamp((power - SPILL + 2) / 28, .1, .5))));
      vic.score -= n;
      const away = Math.atan2(vic.z - att.z, vic.x - att.x);
      for (let i = 0; i < n; i++) {
        const a = away + (w.rnd() - .5) * 2.4, s = 4 + w.rnd() * 4 + power * .12;
        pearl(w, vic.x + Math.cos(a) * .8, vic.z + Math.sin(a) * .8, { y: 1.2, vx: vic.vx * .4 + Math.cos(a) * s, vz: vic.vz * .4 + Math.sin(a) * s, vy: 5 + w.rnd() * 4, wait: .35, from: vic.id });
      }
      w.emit('spill', { id: vic.id, by: att.id, n, x: vic.x, z: vic.z });
    },
    onOut(w, t, by) {
      const n = Math.ceil(t.score / 2); t.score -= n;
      if (n) w.emit('spill', { id: t.id, by, n, x: t.x, z: t.z, sea: true });
      if (by >= 0) w.emit('ko', { id: t.id, by });
      return true;
    },
    botGoal(w, t, S) {
      const b = t.brain, pearls = w.props.filter(p => p.kind === 'pearl' && !(p.from === t.id && p.age < 1));
      const foes = w.tubs.filter(o => o !== t && o.state === 'drive');
      let best = null, bs = -1e9;
      for (const p of pearls) {
        const d = Math.hypot(p.x - t.x, p.z - t.z); let s = p.v * 10 / (d + 3) + (b.pearl === p.id ? .6 : 0);
        if (S.wits) { const rd = Math.min(...foes.map(o => Math.hypot(p.x - o.x, p.z - o.z)), 99); if (rd < d * .6) s *= 1 - .5 * S.wits; } // someone will beat me to it
        if (s > bs) { bs = s; best = p; }
      }
      // Collecting beats mugging: chasing a rich rival scatters pearls for everyone else. A bot carrying pearls keeps clear of the crowd.
      const avoid = S.wits && t.score >= 3 ? foes.map(o => ({ x: o.x, z: o.z, r: 2.6 })) : null;
      if (!best) return avoid ? Object.assign({}, TT.botChase(w, t) || { x: 0, z: 0 }, { avoid }) : null;
      b.pearl = best.id;
      return { x: best.x + best.vx * .3, z: best.z + best.vz * .3, dash: true, avoid };
    },
    hud: (w, t) => t.score
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
