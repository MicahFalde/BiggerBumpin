// Overboard: hatches fall away from the rim inwards. Each tub has LIVES splashes a round (t.lives);
// the last tub left takes the round. First to 2 rounds wins, and round 3 is always the last: most rounds won,
// then who lasted longest over the match (t.stand).
// The deck shrinks on a clock, not a hatch count, so a round lasts about a minute on every arena. The last patch holds from calm + shrink to final: time for the last few to fight over it.
// Knock Off is the same game with one life and a floor that holds for longer.
(function (g) {
  const TT = g.TT, WINS = 2, ROUNDS = 3, LAST = .035; // LAST: share of the floor left at the end, small enough that not everyone fits on it
  function land(w, t) {
    const m = w.m, others = w.tubs.filter(o => o !== t && o.state === 'drive'); let best = null, bs = -1e9;
    for (const c of w.cells.values()) {
      if (c.state !== 'ok') continue; let s = 0;
      for (let di = -1; di <= 1; di++) for (let dk = -1; dk <= 1; dk++) { const o = w.cells.get((c.i + di) + ',' + (c.k + dk)); if (o && o.state === 'ok') s += 2; }
      s += Math.min(6, ...others.map(o => Math.hypot(o.x - c.x, o.z - c.z))) - Math.hypot(c.x - m.cx, c.z - m.cz) * .05 - (TT.kit.wallDist(w, c.x, c.z) < 1.2 * t.r ? 40 : 0) - (w.arena.danger ? w.arena.danger(w, c.x, c.z) * 10 : 0);
      if (s > bs) { bs = s; best = c; }
    }
    if (best) Object.assign(t, { x: best.x, z: best.z, vx: 0, vz: 0, y: 0, vy: 0 });
  }
  function deck(o) {
    const { id, name, goal, what, lives, calm, shrink, final } = o;
    TT.mode({
      id, name, teams: false, openEdge: true, goal, what,
      init(w) {
        let n = 0, cx = 0, cz = 0; for (const c of w.cells.values()) { n++; cx += c.x; cz += c.z; }
        w.m = { next: calm, out: [], total: n, cx: cx / n, cz: cz / n, was: {} };
        for (const t of w.tubs) t.lives = w.mode.lives; // the mode's own number, unless createWorld overrode it
      },
      step(w, dt) {
        const m = w.m; m.next -= dt;
        // A tub just back from a splash: put it on the soundest hatch left, away from the others.
        for (const t of w.tubs) { if (t.state === 'drive' && m.was[t.id] === 'wait') land(w, t); m.was[t.id] = t.state; }
        if (m.next <= 0) {
          m.next = .3;
          const ok = [...w.cells.values()].filter(c => c.state === 'ok'), k = Math.max(0, w.clock - calm) / shrink;
          const keep = w.clock > final ? 0 : Math.ceil(m.total * Math.max(LAST, 1 - Math.pow(Math.min(1, k), 1.15) * (1 - LAST)));
          if (ok.length > keep) {
            const far = c => Math.hypot(c.x - m.cx, c.z - m.cz) + c.i * .001;
            ok.sort((a, b) => far(b) - far(a));
            const fresh = w.tubs.filter(t => t.state === 'drive' && t.safe > 0); // never pull the deck from under a tub that just came back
            const pool = ok.filter(c => !fresh.some(t => Math.hypot(c.x - t.x, c.z - t.z) < 2.15 * t.r));
            for (let n = Math.min(pool.length, ok.length - keep, 8); n > 0; n--) { // outer ring first, picked loosely so the rim crumbles unevenly
              const j = Math.floor(w.rnd() * Math.min(pool.length, 14)), c = pool.splice(j, 1)[0];
              c.state = 'shake'; c.t = 1.4; w.emit('shake', { i: c.i, k: c.k });
            }
          }
        }
        const up = w.tubs.filter(t => t.state !== 'out');
        if (up.length <= 1) {
          const win = up[0] || w.tubs[m.out[m.out.length - 1]]; win.wins++;
          m.out.filter(id => id !== win.id).concat(win.id).forEach((id, i) => { w.tubs[id].stand = (w.tubs[id].stand || 0) + i; });
          if (win.wins >= WINS || w.round >= ROUNDS && !TT.kit.level(w, t => t.wins * 1000 + (t.stand || 0))) TT.endMatch(w, TT.rank(w, t => t.wins * 1000 + (t.stand || 0))); else TT.endRound(w, [win.id]);
        }
      },
      // Same schedule as step(): how many hatches are meant to be up at round clock s.
      botGoal: (w, t, S) => TT.botHold(w, t, S, s => s > final ? 0 : Math.ceil(w.m.total * Math.max(LAST, 1 - Math.pow(Math.min(1, Math.max(0, s - calm) / shrink), 1.15) * (1 - LAST)))),
      onOut(w, t, by) {
        if (by >= 0) w.emit('ko', { id: t.id, by });
        if (--t.lives > 0 && [...w.cells.values()].some(c => c.state === 'ok')) return true; // no deck left: no coming back
        w.m.out.push(t.id); return false;
      },
      hud: (w, t) => t.wins, max: WINS, rounds: ROUNDS, lives
    });
  }
  deck({ id: 'overboard', name: 'Overboard', goal: 'Stay on deck', what: 'The floor falls away. Last car on deck wins', lives: 5, calm: 4, shrink: 36, final: 70 });
  deck({ id: 'knockoff', name: 'Knock Off', goal: 'Knock them off the edge', what: 'One life. No walls. Last car on the floor wins', lives: 1, calm: 25, shrink: 35, final: 65 });
})(typeof globalThis !== 'undefined' ? globalThis : this);
