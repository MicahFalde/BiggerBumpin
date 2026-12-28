// Short Fuse: someone has the bomb. Bump a car to hand it over; whoever holds it when it blows is out. Last car left wins.
// Six or more cars means two bombs. Events: 'bomb' {id}, 'pass' {id, from}, 'boom' {id, x, z}.
(function (g) {
  const TT = g.TT, K = TT.kit, HOT = .55, BLAST = 7.5;
  const alive = w => w.tubs.filter(t => t.state !== 'out');
  function give(w) {
    const m = w.m, up = alive(w).filter(t => t.state === 'drive' && !m.bombs.some(b => b.id === t.id)); if (!up.length) return; const t = up[Math.floor(w.rnd() * up.length)];
    const secs = Math.max(8, 14 - m.n * .8) + w.rnd() * 1.5; m.n++; m.bombs.push({ id: t.id, t: secs, of: secs, hot: HOT }); w.emit('bomb', { id: t.id, x: t.x, z: t.z });
  }
  function boom(w, b) {
    const t = w.tubs[b.id], x = t.x, z = t.z; t.state = 'out'; t.item = null; t.fx = {}; t.score = w.tubs.length - alive(w).length - 1; w.m.gone.push(t.id); t.outs++; w.emit('boom', { id: t.id, by: b.from == null ? -1 : b.from, x, z });
    for (const o of alive(w)) { if (o.state !== 'drive') continue; const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 1; if (d < BLAST) { const k = 20 * (1 - d / BLAST) + 4; o.vx += dx / d * k; o.vz += dz / d * k; o.stun = Math.max(o.stun, .3); } }
  }
  function swap(w, a, c) { for (const b of w.m.bombs) if (b.id === a.id && b.hot <= 0 && !w.m.bombs.some(q => q.id === c.id)) { b.id = c.id; b.from = a.id; b.hot = HOT; w.emit('pass', { id: c.id, from: a.id, x: c.x, z: c.z }); return true; } return false; }
  TT.mode({
    id: 'fuse', name: 'Short Fuse', teams: false, openEdge: false, goal: 'Pass the bomb', what: 'One life. You have the bomb, give it to somebody', last: true,
    init(w) { w.m = { bombs: [], wait: 1.5, n: 0, gone: [] }; },
    step(w, dt) {
      const m = w.m; for (const b of m.bombs) { const q = b.t < 2 ? 4 : 1; if (b.t < 5 && Math.floor(b.t * q) !== Math.floor((b.t - dt) * q)) w.emit('tick', { x: w.tubs[b.id].x, z: w.tubs[b.id].z }); b.t -= dt; b.hot -= dt; if (b.t <= 0) { boom(w, b); b.done = true; } } const had = m.bombs.length; m.bombs = m.bombs.filter(b => !b.done); if (had > m.bombs.length && !m.bombs.length) m.wait = 1.6;
      const up = alive(w); if (up.length <= 1) { up.forEach(t => (t.score = w.tubs.length - 1)); return TT.endMatch(w, TT.rank(w, t => (t.state === 'out' ? m.gone.indexOf(t.id) : 99))); }
      const want = up.length >= 6 ? 2 : 1; if (m.bombs.length < want && (m.wait -= dt) <= 0) { give(w); m.wait = 1.6; }
    },
    onHit(w, att, vic) { swap(w, att, vic) || swap(w, vic, att); },
    onOut(w, t) { return t.state !== 'out'; },
    botGoal(w, t, S) {
      const m = w.m, me = m.bombs.find(b => b.id === t.id); if (me) return TT.botChase(w, t, o => !m.bombs.some(b => b.id === o.id));
      const foes = m.bombs.map(b => w.tubs[b.id]).filter(o => Math.hypot(o.x - t.x, o.z - t.z) < 9 + 6 * S.wits); return foes.length ? K.flee(w, t, foes) : null;
    },
    hud: (w, t) => { const b = w.m.bombs.find(q => q.id === t.id); return b ? Math.ceil(b.t) : ''; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
