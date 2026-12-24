// Live Wire, solo or in teams: sit on a charge pad to fill the battery (t.charge, FULL notches), then park on the lit spot to turn it into points.
// The more aboard, the more each notch is worth (WORTH), so a full battery is worth 18 and half of one 6. A bump knocks notches out as loose sparks for anyone.
// The spot jumps every STAY seconds. Most points after two minutes.
// Events: 'charge' {id, n}, 'spill' {id, by, n, x, z}, 'spark' {id, x, z}, 'bank' {id, n (points), x, z}, 'spotNext' {x, z}, 'spot' {x, z}.
(function (g) {
  const TT = g.TT, K = TT.kit, TIME = 120, FULL = 10, PAD = 2.6, SPOT = 3.3, STAY = 16, WARN = 3, FILL = .42, DRAIN = .22, HARD = 8, LOOSE = 9, GRACE = 1;
  const worth = n => (n > 8 ? 3 : n > 4 ? 2 : 1), value = n => { let v = 0; for (let i = 1; i <= n; i++) v += worth(i); return v; };
  const live = t => t.state === 'drive', near = (t, p, r) => live(t) && t.y < 1.2 && Math.hypot(t.x - p.x, t.z - p.z) < r, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function next(w) { const m = w.m, c = K.spot(w, c => m.pads.every(p => dist(p, c) > 6) && (!m.spot || dist(m.spot, c) > 8), 2) || { x: 0, z: 0 }; return { x: c.x, z: c.z }; }
  function spill(w, t, n, by) {
    n = Math.min(n, t.charge); if (n < 1 || w.t - (w.m.lost[t.id] || -9) < GRACE) return; w.m.lost[t.id] = w.t; t.charge -= n; w.emit('spill', { id: t.id, by, n, x: t.x, z: t.z }); // one spill a second, so a crowd cannot strip a car bare
    for (let i = 0; i < n; i++) { const a = w.rnd() * Math.PI * 2, v = 5 + w.rnd() * 7; w.addProp({ kind: 'spark', x: t.x, z: t.z, y: .8, vx: Math.cos(a) * v + t.vx * .4, vz: Math.sin(a) * v + t.vz * .4, vy: 6 + w.rnd() * 3, r: .4, of: t.id, step: spark }); }
  }
  function spark(w, p, dt) {
    K.roll(w, p, dt, { fric: 1.6, bounce: .45, slope: .5, wall: .6 }); if (p.lost || p.age > LOOSE) { p.dead = true; return; } if (p.age < .35) return;
    for (const t of w.flip ? w.tubs : w.tubs.slice().reverse()) if (t.charge < FULL && !(p.of === t.id && p.age < 1) && near(t, p, 2.3) && p.y < 1.6) { p.dead = true; t.charge++; w.emit('spark', { id: t.id, x: p.x, z: p.z }); return; }
  }
  TT.mode({
    id: 'wire', name: 'Live Wire', either: true, openEdge: false, goal: 'Charge up, then park on the light', what: 'Charge up, then park on the light', time: TIME, charge: FULL,
    init(w) {
      const m = w.m = { pads: [], spot: null, to: null, t: STAY, park: w.tubs.map(() => 0), pay: w.tubs.map(() => 0), lost: {} }, n = w.tubs.length > 5 ? 3 : 2; if (w.mode.teams) m.goals = [0, 0];
      for (let i = 0; i < n; i++) { let best = null, bd = -1; for (let q = 0; q < 14; q++) { const c = K.spot(w, null, 2); if (!c) continue; const d = Math.min(20, ...m.pads.map(p => dist(p, c))); if (d > bd) { bd = d; best = c; } } m.pads.push({ x: best ? best.x : i * 6 - 6, z: best ? best.z : 0 }); }
      m.spot = next(w); for (const t of w.tubs) t.charge = 0; K.clock(w, TIME);
    },
    step(w, dt) {
      const m = w.m; m.t -= dt; if (!m.to && m.t < WARN) { m.to = next(w); w.emit('spotNext', { x: m.to.x, z: m.to.z }); }
      if (m.t <= 0) { m.spot = m.to; m.to = null; m.t = STAY; w.emit('spot', { x: m.spot.x, z: m.spot.z }); }
      for (const t of w.tubs) {
        t.lit = 0; if (!live(t)) { m.park[t.id] = m.pay[t.id] = 0; continue; }
        if (t.charge > 0 && near(t, m.spot, SPOT)) { t.lit = 2; if ((m.pay[t.id] += dt) >= DRAIN) { m.pay[t.id] -= DRAIN; const n = worth(t.charge--); t.score += n; if (m.goals) m.goals[t.team] += n; w.emit('bank', { id: t.id, n, x: t.x, z: t.z }); } } else m.pay[t.id] = 0;
        if (t.charge < FULL && m.pads.some(p => near(t, p, PAD))) { t.lit = 1; if ((m.park[t.id] += dt) >= FILL) { m.park[t.id] -= FILL; t.charge++; w.emit('charge', { id: t.id, n: t.charge }); } } else m.park[t.id] = 0;
      }
      K.tick(w, dt, t => (m.goals ? m.goals[t.team] : t.score));
    },
    onHit(w, att, vic, power) { if (att.team !== vic.team && power > HARD) spill(w, vic, 1 + Math.floor((power - HARD) / 3.5), att.id); },
    onOut(w, t) { t.charge = 0; return true; },
    botGoal(w, t, S) {
      const m = w.m, c = t.charge, go = o => TT.nav.driveDist(w, t, o.x, o.z), foes = w.tubs.filter(o => live(o) && o.team !== t.team);
      const eta = go(m.spot) / 13, at = m.to && S.wits && eta > m.t - .6 ? m.to : m.spot, home = go(at), rush = m.left < 14 && home / 12 > m.left - 5;
      const dodge = foes.filter(o => dist(o, t) < 8).map(o => ({ x: o.x + o.vx * .2, z: o.z + o.vz * .2, r: 2.4 }));
      if (c > 0 && near(t, at, SPOT + .8)) return { x: at.x, z: at.z, slow: true, busy: true };
      const want = S.wits < .3 ? 5 : home < 8 ? 6 : S.wits < .8 ? 8 : 9, b = t.brain; if (c >= want) b.run = true; if (c < 3) b.run = false; // greed: how much is enough depends on how far the light is
      if (c > 0 && (b.run || rush)) return { x: at.x, z: at.z, dash: true, busy: true, avoid: S.wits ? dodge : [] };
      const loose = w.props.filter(p => p.kind === 'spark' && !p.dead && dist(p, t) < 4 + 5 * S.wits).sort((a, b) => dist(a, t) - dist(b, t))[0]; if (loose && c < FULL) return { x: loose.x + loose.vx * .2, z: loose.z + loose.vz * .2 };
      if (S.wits && c < 2) { const o = TT.botChase(w, t, o => o.charge >= 8 && dist(o, t) < 8); if (o) return o; } // a full car close by is quicker than a pad
      let pad = null, bd = 1e9; for (const p of m.pads) { const busy = w.tubs.filter(o => o !== t && near(o, p, 3.4)).length, d = go(p) + busy * (S.wits ? 7 : 2); if (d < bd) { bd = d; pad = p; } }
      const sat = foes.find(o => near(o, pad, 3.6)); if (sat && !near(t, pad, PAD) && dist(sat, t) < 9) return TT.botChase(w, t, o => o === sat);
      return { x: pad.x, z: pad.z, slow: true };
    },
    hud: (w, t) => t.score, value, pad: PAD, spot: SPOT
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
