// Capture the Flag, always teams: take their flag from its stand and carry it to yours. A hard bump shakes it loose.
// First to 5, or most after two and a half minutes. Events: 'grab' {id, team}, 'loose' {id, by, x, z}, 'home' {team, id}, 'goal' {team, by, x, z}.
(function (g) {
  const TT = g.TT, K = TT.kit, TIME = 150, WIN = 5, HOLD = 9, REACH = 2.3, HOME = 3.2, HARD = 10, GRIP = .9;
  const live = t => t.state === 'drive';
  function base(w, q) { // the clear spot nearest the goal line's middle, pulled in from the rail
    let best = null, bd = 1e9; const tx = q.x * .84, tz = q.z * .84;
    for (const c of w.cells.values()) { if (K.wallDist(w, c.x, c.z) < 1.8) continue; const d = Math.hypot(c.x - tx, c.z - tz); if (d < bd) { bd = d; best = c; } } return { x: best.x, z: best.z };
  }
  function loose(w, f, by) { const t = w.tubs[f.by]; f.by = -1; f.state = 'down'; f.t = HOLD; f.wait = .6; f.x = t.x; f.z = t.z; if (!w.floorAt(f.x, f.z)) home(w, f, -1); else w.emit('loose', { id: t.id, by, x: f.x, z: f.z }); }
  function home(w, f, id) { f.state = 'home'; f.by = -1; f.x = f.bx; f.z = f.bz; w.emit('home', { team: f.team, id, x: f.x, z: f.z }); }
  TT.mode({
    id: 'flag', name: 'Capture the Flag', teams: true, openEdge: false, goal: 'Bring their flag home', what: 'Steal their flag and drive it home', time: TIME, win: WIN,
    init(w) {
      const gs = K.goals(w).slice(0, 2).sort((a, b) => a.x - b.x);
      w.m = { goals: [0, 0], flags: gs.map((q, team) => { const b = base(w, q); return { team, bx: b.x, bz: b.z, x: b.x, z: b.z, state: 'home', by: -1, t: 0, wait: 0 }; }) }; K.clock(w, TIME);
    },
    step(w, dt) {
      const m = w.m;
      for (const f of m.flags) {
        f.wait = Math.max(0, f.wait - dt); f.grip = Math.max(0, (f.grip || 0) - dt); // fresh hands hold tight for a moment
        if (f.state === 'carried') {
          const t = w.tubs[f.by]; if (!live(t)) { loose(w, f, -1); continue; } f.x = t.x; f.z = t.z; const h = m.flags[t.team];
          if (Math.hypot(t.x - h.bx, t.z - h.bz) < HOME) { m.goals[t.team]++; t.score++; w.emit('goal', { team: t.team, by: t.id, x: t.x, z: t.z }); f.state = 'home'; f.by = -1; f.x = f.bx; f.z = f.bz; if (!w.time && m.goals[t.team] >= WIN || m.sudden) return TT.endMatch(w, TT.rank(w, o => m.goals[o.team])); }
          continue;
        }
        if (f.state === 'down' && (f.t -= dt) <= 0) { home(w, f, -1); continue; }
        if (f.wait) continue;
        for (const t of w.tubs) if (live(t) && t.y < 1.2 && Math.hypot(t.x - f.x, t.z - f.z) < REACH) {
          if (t.team !== f.team) { f.state = 'carried'; f.by = t.id; f.grip = GRIP; w.emit('grab', { id: t.id, team: f.team, x: t.x, z: t.z }); break; }
          if (f.state === 'down') { home(w, f, t.id); break; }
        }
      }
      K.tick(w, dt, t => m.goals[t.team], 60);
    },
    onHit(w, att, vic, power) { if (att.team === vic.team || power < HARD) return; for (const f of w.m.flags) if (f.state === 'carried' && !f.grip && (f.by === vic.id || (f.by === att.id && power > HARD * 2))) loose(w, f, f.by === vic.id ? att.id : vic.id); },
    onOut(w, t) { for (const f of w.m.flags) if (f.by === t.id) home(w, f, -1); return true; },
    botGoal(w, t, S) {
      const m = w.m, own = m.flags[t.team], their = m.flags[1 - t.team], d = (o, f) => Math.hypot(o.x - f.x, o.z - f.z);
      if (their.by === t.id) { const foes = w.tubs.filter(o => live(o) && o.team !== t.team); return { x: own.bx, z: own.bz, dash: true, avoid: foes.filter(o => d(o, t) < 9).map(o => ({ x: o.x + o.vx * .2, z: o.z + o.vz * .2, r: 2.6 })), busy: true }; }
      const mates = w.tubs.filter(o => live(o) && o.team === t.team && o.id !== their.by).sort((a, b) => d(a, own) - d(b, own)), k = mates.indexOf(t), guards = Math.max(1, Math.floor(mates.length / 2));
      if (own.state === 'down' && k === 0) return { x: own.x, z: own.z, dash: true, busy: true };
      if (own.state === 'carried' && (k < guards || S.wits < .3)) { const c = w.tubs[own.by], l = Math.min(.6, d(t, c) / 22) * S.look; return { x: c.x + c.vx * l, z: c.z + c.vz * l, ram: true, foe: c }; }
      if (their.state === 'carried') return TT.botChase(w, t, o => d(o, w.tubs[their.by]) < 12) || { x: their.x, z: their.z };
      if (k < guards && mates.length > 1) { const near = w.tubs.filter(o => live(o) && o.team !== t.team && d(o, own) < 11); if (near.length) return TT.botChase(w, t, o => near.includes(o)); if (mates.length > 2) return { x: own.bx * .72, z: own.bz * .72 + (k % 2 ? 3 : -3), slow: true }; }
      return { x: their.x, z: their.z, dash: true };
    },
    hud: (w, t) => t.score
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
