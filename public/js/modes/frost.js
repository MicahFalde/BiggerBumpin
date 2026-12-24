// Cold Snap, two teams: a hard hit freezes a rival solid, a bump from a team mate thaws them. A point for every freeze; freeze the whole other side at once for FULL more and everyone thaws.
// t.ice counts the seconds left frozen: no steering, no grip, so a frozen car can be shoved about. Events: 'freeze' {id, by, x, z}, 'thaw' {id, by, x, z}, 'snap' {team, x, z}.
(function (g) {
  const TT = g.TT, K = TT.kit, TIME = 120, HARD = 14, LONG = 8, FULL = 3, WARM = 2.4;
  const live = t => t.state === 'drive';
  function thaw(w, t, by) { t.ice = 0; w.m.warm[t.id] = w.t; w.emit('thaw', { id: t.id, by, x: t.x, z: t.z }); }
  TT.mode({
    id: 'frost', name: 'Cold Snap', teams: true, openEdge: false, goal: 'Freeze the other team', what: 'Freeze rivals, thaw friends', time: TIME,
    init(w) { w.m = { goals: [0, 0], warm: w.tubs.map(() => -9) }; for (const t of w.tubs) t.ice = 0; K.clock(w, TIME); },
    step(w, dt) {
      const m = w.m; for (const t of w.tubs) if (t.ice > 0 && ((t.ice -= dt) <= 0 || !live(t))) thaw(w, t, -1);
      for (const k of [0, 1]) { const side = w.tubs.filter(t => t.team === k); if (!side.length || !side.every(t => t.ice > 0)) continue; m.goals[1 - k] += side.length > 1 ? FULL : 0; if (side.length > 1) w.emit('snap', { team: 1 - k, x: 0, z: 0 }); for (const t of side) if (side.length > 1 || t.ice < LONG - 3) thaw(w, t, -1); }
      K.tick(w, dt, t => m.goals[t.team]);
    },
    onHit(w, att, vic, power) {
      const m = w.m; if (att.team === vic.team) { if (!att.ice !== !vic.ice) { const [a, b] = vic.ice > 0 ? [att, vic] : [vic, att]; if (b.ice < LONG - .6) thaw(w, b, a.id); } return; }
      if (att.ice > 0 || vic.ice > 0 || vic.safe > 0 || power < HARD || w.t - m.warm[vic.id] < WARM) return; vic.ice = LONG; vic.boosting = false; att.score++; m.goals[att.team]++; w.emit('freeze', { id: vic.id, by: att.id, x: vic.x, z: vic.z });
    },
    onOut(w, t, by) { if (by >= 0) w.emit('ko', { id: t.id, by }); return true; },
    botGoal(w, t, S) {
      if (t.ice > 0) return { x: t.x, z: t.z, slow: true, busy: true };
      const cold = w.tubs.filter(o => o !== t && o.team === t.team && o.ice > 0 && live(o)).map(o => ({ o, d: TT.nav.driveDist(w, t, o.x, o.z) })).sort((a, b) => a.d - b.d)[0];
      if (cold && cold.d < 5 + 16 * S.wits && w.tubs.filter(o => o.team === t.team && !(o.ice > 0)).every(o => o === t || Math.hypot(o.x - cold.o.x, o.z - cold.o.z) > cold.d - 2)) return { x: cold.o.x, z: cold.o.z, foe: cold.o, busy: true };
      return TT.botChase(w, t, o => !(o.ice > 0) && w.t - w.m.warm[o.id] > WARM - .6);
    },
    hud: (w, t) => w.m.goals[t.team], full: LONG
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
