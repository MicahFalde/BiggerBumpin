// Scrap, solo or in teams: beat the other cars up until they break. No coming back within a round; the last car (or side) running takes it.
// First to 2 rounds, or most after 3, then who lasted longest (t.stand). Damage is TT.kit.crash, as in Wreckers.
// Saws come faster as the round runs, and from HARDEN seconds every hit costs more, and from SPENT seconds cars fall apart untouched, so a round always ends. Fewer cars meet less often, so there each hit costs more too.
// Once every player with a controller is out, the bots left finish it at double damage. Events: 'hurt' {id, n, x, z}, 'wreck' {id, by, x, z}, and the saws' own.
(function (g) {
  const TT = g.TT, K = TT.kit, WINS = 2, ROUNDS = 3, FULL = 100, HARDEN = 32, SOFT = .34, SPENT = 70;
  const up = w => w.tubs.filter(t => t.state !== 'out');
  const bite = w => SOFT * (1 + (8 - w.tubs.length) * .13) * (1 + Math.max(0, w.clock - HARDEN) / 14) * (w.m.people && !w.tubs.some(t => t.bot == null && t.state !== 'out') ? 2 : 1);
  function gone(w, t, by) {
    if (by == null || by < 0) by = w.t - t.lastHitT < 3 ? t.lastHit : -1; if (by >= 0 && w.tubs[by].team === t.team) by = -1;
    t.state = 'out'; w.m.out.push(t.id); if (by >= 0) w.tubs[by].broke = (w.tubs[by].broke || 0) + 1; w.emit('wreck', { id: t.id, by, x: t.x, z: t.z });
  }
  const hurt = (w, t, n, by) => { if (K.hurt(w, t, n)) gone(w, t, by); };
  TT.mode({
    id: 'scrap', name: 'Scrap', either: true, openEdge: false, hp: FULL, last: true, goal: 'Be the last car running', what: 'One life. Saws in the walls, last car running wins', hurt,
    init(w) { w.m = { out: [], people: w.tubs.some(t => t.bot == null) }; for (const t of w.tubs) t.hp = FULL; },
    step(w, dt) {
      const m = w.m; if (TT.saws) TT.saws.wild(w, dt, Math.max(1.6, 6.5 - w.clock * .11));
      if (w.clock > SPENT && (m.rot = (m.rot || 0) - dt) <= 0 && (m.rot = .8)) for (const t of up(w).sort((a, b) => a.hp - b.hp)) if (new Set(up(w).map(o => o.team)).size > 1) hurt(w, t, 4, -1); // the last two never met: every car comes apart by itself, the healthiest last
      const left = up(w), sides = new Set(left.map(t => t.team)); if (sides.size > 1) return;
      const last = left[0] || w.tubs[m.out[m.out.length - 1]], won = w.tubs.filter(t => t.team === last.team); // both broke at once: the one that broke last
      won.forEach(t => t.wins++); m.out.concat(left.map(t => t.id)).forEach((id, i) => { w.tubs[id].stand = (w.tubs[id].stand || 0) + i; });
      const stand = t => (w.mode.teams ? w.tubs.reduce((a, o) => a + (o.team === t.team ? o.stand : 0), 0) : t.stand);
      if (last.wins >= WINS || w.round >= ROUNDS && !TT.kit.level(w, t => t.wins * 1000 + stand(t))) TT.endMatch(w, TT.rank(w, t => t.wins * 1000 + stand(t))); else TT.endRound(w, won.map(t => t.id));
    },
    onHit(w, att, vic, power) { if (att.team === vic.team) return; const [n, back] = K.crash(att, vic, power), k = bite(w); hurt(w, vic, n * k, att.id); hurt(w, att, back * k, vic.id); },
    onOut(w, t, by) { t.hp -= 40; if (t.hp > 0) return true; t.hp = 0; gone(w, t, by); return false; },
    botGoal(w, t, S) { // clever ones pick on the weak, and run for a moment when they are nearly done themselves
      if (S.wits && t.hp < 30 && w.clock < HARDEN && up(w).length > 3) { const near = w.tubs.filter(o => o.state === 'drive' && o.team !== t.team && Math.hypot(o.x - t.x, o.z - t.z) < 7); if (near.length) return K.flee(w, t, near); }
      return TT.botChase(w, t, S.wits > .5 ? o => o.hp < 50 || Math.hypot(o.x - t.x, o.z - t.z) < 9 : null) || TT.botChase(w, t);
    },
    hud: (w, t) => t.wins, max: WINS, rounds: ROUNDS
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
