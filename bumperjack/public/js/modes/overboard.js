// Overboard: hatches fall away from the rim inwards. Last tub on deck takes the round, first to 3 rounds wins.
(function (g) {
  const TT = g.TT, WINS = 3;
  TT.mode({
    id: 'overboard', name: 'Overboard', teams: false, openEdge: true, goal: 'Stay on deck',
    init(w) { w.m = { next: 5, out: [] }; },
    step(w, dt) {
      const m = w.m; m.next -= dt;
      if (m.next <= 0) {
        m.next = Math.max(.35, 1.5 - w.clock * .02);
        const ok = [...w.cells.values()].filter(c => c.state === 'ok');
        if (ok.length > 4) { ok.sort((a, b) => (Math.hypot(b.x, b.z) + b.i * .001) - (Math.hypot(a.x, a.z) + a.i * .001)); for (let n = 0; n < 4; n++) { const c = ok[Math.floor(w.rnd() * Math.min(16, ok.length - 4))]; if (c.state === 'ok') { c.state = 'shake'; c.t = 1.4; w.emit('shake', { i: c.i, k: c.k }); } } }
        else if (w.clock > 75) ok.forEach(c => { c.state = 'shake'; c.t = 1.4; });
      }
      const up = w.tubs.filter(t => t.state !== 'out');
      if (up.length <= 1) {
        const win = up[0] || w.tubs[m.out[m.out.length - 1]]; win.wins++;
        if (win.wins >= WINS) TT.endMatch(w, TT.rank(w, t => t.wins)); else TT.endRound(w, [win.id]);
      }
    },
    onOut(w, t, by) { w.m.out.push(t.id); if (by >= 0) w.emit('ko', { id: t.id, by }); return false; },
    hud: (w, t) => t.wins, max: WINS
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
