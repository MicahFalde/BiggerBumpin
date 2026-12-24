// King of the Hill, solo or in teams: one ring scores a point a second. Solo, the king is whoever has stood in it longest; knock them out to take over.
// In teams the side with more cars in it scores. The ring moves every 18 seconds. Events: 'crown' {id}, 'hill' {x, z}.
(function (g) {
  const TT = g.TT, K = TT.kit, TIME = 120, R = 5.4, STAY = 18, WARN = 3, SLIP = .8; // a king knocked out keeps the crown if back within SLIP seconds
  function next(w) { const m = w.m, c = K.spot(w, c => Math.hypot(c.x - m.x, c.z - m.z) > 8, R * .75); return c ? { x: c.x, z: c.z } : { x: 0, z: 0 }; }
  const inside = (w, t) => t.state === 'drive' && t.y < 1.2 && Math.hypot(t.x - w.m.x, t.z - w.m.z) < R;
  TT.mode({
    id: 'hill', name: 'King of the Hill', either: true, ice: true, openEdge: false, goal: 'Hold the ring', what: 'Stay in the ring and push everyone out', time: TIME, ring: R,
    init(w) { w.walls = w.walls.filter(s => s.kind !== 'net' && s.kind !== 'crease'); w.m = { x: 99, z: 99, to: null, t: STAY, king: -1, side: -1, pt: w.tubs.map(() => 0), stood: w.tubs.map(() => 0), away: w.tubs.map(() => 9) }; const c = next(w); w.m.x = c.x; w.m.z = c.z; if (w.mode.teams) w.m.goals = [0, 0]; K.clock(w, TIME); },
    step(w, dt) {
      const m = w.m; m.t -= dt; if (!m.to && m.t < WARN) { m.to = next(w); w.emit('hillNext', { x: m.to.x, z: m.to.z }); }
      if (m.t <= 0) { m.x = m.to.x; m.z = m.to.z; m.to = null; m.t = STAY; m.stood.fill(0); w.emit('hill', { x: m.x, z: m.z }); }
      const inn = w.tubs.filter(t => { const i = inside(w, t); m.away[t.id] = i ? 0 : m.away[t.id] + dt; if (i) m.stood[t.id] += dt; else if (m.away[t.id] > SLIP) m.stood[t.id] = 0; return i; }); let king = -1, side = -1;
      if (w.mode.teams) { const n = [0, 0]; inn.forEach(t => n[t.team]++); if (n[0] !== n[1]) side = n[0] > n[1] ? 0 : 1; for (const t of inn) if (t.team === side) { m.pt[t.id] += dt; t.score = Math.floor(m.pt[t.id]); } if (side >= 0) { m.hold = m.hold || [0, 0]; m.hold[side] += dt; m.goals[side] = Math.floor(m.hold[side]); } }
      else if (inn.length) { king = inn.reduce((a, t) => (m.stood[t.id] > m.stood[a.id] ? t : a)).id; m.pt[king] += dt; w.tubs[king].score = Math.floor(m.pt[king]); }
      if (king !== m.king) { m.king = king; if (king >= 0) w.emit('crown', { id: king, x: m.x, z: m.z }); } m.side = side;
      K.tick(w, dt, t => (w.mode.teams ? (m.hold || [0, 0])[t.team] : m.pt[t.id]));
    },
    botGoal(w, t, S) {
      const m = w.m, at = m.to && m.t < 1.6 && S.wits > .4 ? m.to : m, d = Math.hypot(t.x - at.x, t.z - at.z);
      if (d > R + 1.5) return { x: at.x, z: at.z, dash: true };
      const c = TT.botChase(w, t, o => Math.hypot(o.x - m.x, o.z - m.z) < R + 1.5 && (w.mode.teams || m.king !== t.id || Math.hypot(o.x - t.x, o.z - t.z) < 3.5)); return c || { x: at.x, z: at.z, slow: true };
    },
    hud: (w, t) => t.score
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
