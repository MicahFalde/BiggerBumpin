// Wreckers, solo or in teams: every hit does damage by how hard it lands (TT.kit.crash), and a car at zero is wrecked and comes back whole. Most wrecks wins.
// Buzz saws (saws.js) run across the floor. Events: 'hurt' {id, n, x, z}, 'wreck' {id, by, x, z}, and the saws' own.
(function (g) {
  const TT = g.TT, K = TT.kit, TIME = 150, FULL = 100;
  const credit = (w, t, by) => { if (by == null || by < 0) by = w.t - t.lastHitT < 3 ? t.lastHit : -1; if (by < 0 || by === t.id || w.tubs[by].team === t.team) return -1; w.tubs[by].score++; if (w.m.goals) w.m.goals[w.tubs[by].team]++; return by; };
  function hurt(w, t, n, by) { if (K.hurt(w, t, n)) { t.state = 'wait'; t.wait = 2.4; w.emit('wreck', { id: t.id, by: credit(w, t, by), x: t.x, z: t.z }); } }
  TT.mode({
    id: 'wreck', name: 'Wreckers', either: true, openEdge: false, hp: FULL, goal: 'Break the other cars', what: 'Hit hard, break cars. They come back, you score', time: TIME, hurt,
    init(w) { w.m = {}; if (w.mode.teams) w.m.goals = [0, 0]; for (const t of w.tubs) t.hp = FULL; K.clock(w, TIME); },
    step(w, dt) {
      const m = w.m; for (const t of w.tubs) if (t.state === 'drive' && t.hp <= 0) t.hp = FULL;
      if (TT.saws) TT.saws.wild(w, dt, Math.max(4, 7.5 - w.clock * .025)); K.tick(w, dt, t => (m.goals ? m.goals[t.team] : t.score));
    },
    onHit(w, att, vic, power) { if (att.team === vic.team) return; const [n, back] = K.crash(att, vic, power); hurt(w, vic, n, att.id); hurt(w, att, back, vic.id); },
    onOut(w, t, by) { credit(w, t, by); t.hp = 0; return true; },
    botGoal: (w, t, S) => K.brawl(w, t, S),
    hud: (w, t) => t.score
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
