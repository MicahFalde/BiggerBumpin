// Bot driver. A mode may supply botGoal(w,t) -> {x,z,ram?:bool}; default is "ram the nearest tub".
(function (g) {
  const TT = g.TT;
  const SKILL = TT.BOT_SKILL = [{ think: .34, aim: .5, boost: .3, look: .45 }, { think: .2, aim: .25, boost: .6, look: .7 }, { think: .1, aim: .08, boost: .95, look: 1 }];
  function safe(w, x, z) { const c = w.cellAt(x, z); return !!c && c.state === 'ok'; }
  TT.bot = function (w, t, dt) {
    const S = SKILL[t.bot] || SKILL[1], b = t.brain;
    b.next = (b.next || 0) - dt; if (b.next > 0) return; b.next = S.think * (.7 + .6 * w.rnd());
    if (w.phase !== 'play') { t.input = { x: 0, z: 0, boost: false, item: false }; return; }
    let goal = w.mode.botGoal ? w.mode.botGoal(w, t) : null;
    if (!goal) {
      let best = null, bd = 1e9;
      for (const o of w.tubs) if (o !== t && o.state === 'drive' && (!w.mode.teams || o.team !== t.team)) { const d = Math.hypot(o.x - t.x, o.z - t.z) + (b.foe === o.id ? -2 : 0); if (d < bd) { bd = d; best = o; } }
      if (best) { b.foe = best.id; const lead = Math.min(.5, bd / 24); goal = { x: best.x + best.vx * lead, z: best.z + best.vz * lead, ram: true }; }
      else goal = { x: 0, z: 0 };
    }
    const want = Math.atan2(goal.z - t.z, goal.x - t.x) + (w.rnd() - .5) * S.aim, dist = Math.hypot(goal.x - t.x, goal.z - t.z);
    // Pick the heading nearest to "want" whose path, including current drift, stays on deck.
    let bestA = want, bs = -1e9; const v = Math.hypot(t.vx, t.vz), reach = 2 + v * .45 * S.look;
    for (let i = 0; i < 16; i++) {
      const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 8; let s = Math.cos(a - want) * 2;
      for (let k = 1; k <= 3; k++) { const q = k / 3; if (!safe(w, t.x + Math.cos(a) * reach * q + t.vx * .3 * q * S.look, t.z + Math.sin(a) * reach * q + t.vz * .3 * q * S.look)) s -= 4 / k; }
      if (s > bs) { bs = s; bestA = a; }
    }
    const clear = bs > 1.2;
    // Stuck against something: back off for a moment.
    if (Math.hypot(t.x - (b.px || 0), t.z - (b.pz || 0)) < .25) b.stuck = (b.stuck || 0) + 1; else b.stuck = 0;
    b.px = t.x; b.pz = t.z; if (b.stuck > 5) { bestA += Math.PI * (.6 + w.rnd() * .8); if (b.stuck > 8) b.stuck = 0; }
    t.input = { x: Math.cos(bestA), z: Math.sin(bestA), boost: clear && !!goal.ram && dist < 11 && t.boost > .3 && w.rnd() < S.boost, item: !!t.item && w.rnd() < .25 + S.boost * .3 };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
