// Gull Trouble: score by bumping rivals hard (a hit of 10 scores 1, of 18 scores 2; the same rival again only after 1.2s). A thieving gull circles over whoever leads,
// marks a spot on deck, and dives on it: every tub inside the ring loses a share of its points, and whoever
// bumped a victim in there gets half of what that victim lost. Most points when time runs out wins.
// Events: 'mark' {x,z,warn,r,id} when the strike spot is chosen, 'swoop' {id,ids,by,n,x,z} when it lands.
(function (g) {
  const TT = g.TT, K = TT.kit, TIME = 90, WARN = 1.6, DIVE = .35, RISE = 1.1, HARD = 10, HIGH = 9, R = 2.8, TAKE = .35;
  function leader(w, gl) {
    const up = w.tubs.filter(t => t.state === 'drive'); if (!up.length) return null;
    const top = Math.max(...up.map(t => t.score)), lead = up.filter(t => t.score === top);
    if (top === 0) return lead[Math.floor(w.rnd() * lead.length)];
    return lead.sort((a, b) => Math.hypot(a.x - gl.x, a.z - gl.z) - Math.hypot(b.x - gl.x, b.z - gl.z))[0];
  }
  TT.mode({
    id: 'gull', name: 'Gull Trouble', teams: false, openEdge: false, goal: 'Bump for points, dodge the gull', what: 'Bump for points and dodge the gull', time: TIME,
    init(w) {
      w.m = { gull: { x: 0, z: -30, y: HIGH + 4, vx: 0, vz: 0, phase: 'circle', t: 5, target: -1, mx: 0, mz: 0, n: 0 }, pair: {} };
      K.clock(w, TIME);
    },
    step(w, dt) {
      const m = w.m, gl = m.gull; gl.t -= dt;
      const tg = w.tubs[gl.target];
      if (gl.phase === 'circle') {
        if (!tg || tg.state !== 'drive' || gl.t > 2.5 && w.rnd() < dt * .5) { const l = leader(w, gl); gl.target = l ? l.id : -1; }
        const o = w.tubs[gl.target], a = w.t * 1.3, tx = o ? o.x + Math.cos(a) * 3 : Math.cos(a) * 6, tz = o ? o.z + Math.sin(a) * 3 : Math.sin(a) * 6;
        gl.vx += ((tx - gl.x) * 2 - gl.vx) * Math.min(1, dt * 2); gl.vz += ((tz - gl.z) * 2 - gl.vz) * Math.min(1, dt * 2);
        gl.y += (HIGH - gl.y) * Math.min(1, dt * 1.5);
        if (gl.t <= 0 && o) {
          // Strike where the target is heading, on solid deck.
          let x = o.x + o.vx * .45, z = o.z + o.vz * .45; const c = w.cellAt(x, z); if (!c || c.state !== 'ok') { x = o.x; z = o.z; }
          Object.assign(gl, { phase: 'mark', t: WARN, mx: x, mz: z, n: gl.n + 1 }); w.emit('mark', { x, z, warn: WARN, r: R, id: o.id });
        } else if (gl.t <= 0) gl.t = 1;
      } else if (gl.phase === 'mark') {
        const a = w.t * 2.2; gl.vx += ((gl.mx + Math.cos(a) * 2.5 - gl.x) * 3 - gl.vx) * Math.min(1, dt * 3); gl.vz += ((gl.mz + Math.sin(a) * 2.5 - gl.z) * 3 - gl.vz) * Math.min(1, dt * 3);
        gl.y += (HIGH - 2 - gl.y) * Math.min(1, dt * 2);
        if (gl.t <= 0) { gl.phase = 'dive'; gl.t = DIVE; gl.from = { x: gl.x, z: gl.z, y: gl.y }; }
      } else if (gl.phase === 'dive') {
        const k = 1 - Math.max(0, gl.t) / DIVE; gl.x = gl.from.x + (gl.mx - gl.from.x) * k; gl.z = gl.from.z + (gl.mz - gl.from.z) * k; gl.y = gl.from.y * (1 - k * k) + .8 * k * k; gl.vx = gl.vz = 0;
        if (gl.t <= 0) strike(w, gl);
      } else if (gl.t <= 0) { gl.phase = 'circle'; gl.t = Math.max(2.6, 4.6 - w.clock * .02) + w.rnd(); gl.target = -1; }
      if (gl.phase === 'rise') gl.y += (HIGH + 2 - gl.y) * Math.min(1, dt * 2.5);
      if (gl.phase !== 'dive') { gl.x += gl.vx * dt; gl.z += gl.vz * dt; }
      K.tick(w, dt, t => t.score);
    },
    onHit(w, att, vic, power) {
      const k = att.id + '>' + vic.id; if (power < HARD || w.t - (w.m.pair[k] || -9) < 1.2) return;
      w.m.pair[k] = w.t; att.score += power >= HARD * 1.8 ? 2 : 1;
    },
    onOut(w, t, by) {
      if (by >= 0 && w.phase === 'play') { w.tubs[by].score += 3; w.emit('ko', { id: t.id, by }); }
      return true;
    },
    botGoal(w, t, S) {
      const gl = w.m.gull, b = t.brain, live = gl.phase === 'mark' || gl.phase === 'dive';
      const ring = live ? [{ x: gl.mx, z: gl.mz, r: R + 1.2 }] : null;
      if (live) {
        if (b.seen !== gl.n) { b.seen = gl.n; b.react = w.rnd() < .3 + .7 * S.wits; }
        const d = Math.hypot(t.x - gl.mx, t.z - gl.mz);
        if (b.react && d < R + 2.2) { const a = Math.atan2(t.z - gl.mz, t.x - gl.mx); return { x: gl.mx + Math.cos(a) * (R + 6), z: gl.mz + Math.sin(a) * (R + 6), avoid: ring }; }
        if (S.wits > .5) { // shove a rival into the ring from the far side
          const o = w.tubs.filter(o => o !== t && o.state === 'drive' && Math.hypot(o.x - gl.mx, o.z - gl.mz) < R + 4.5 && Math.hypot(o.x - t.x, o.z - t.z) < 12)
            .sort((a, c) => c.score - a.score)[0];
          if (o) {
            let ux = gl.mx - o.x, uz = gl.mz - o.z; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
            if ((t.x - o.x) * ux + (t.z - o.z) * uz < -.5) return { x: o.x + ux * 2, z: o.z + uz * 2, ram: true };
            return { x: o.x - ux * 3, z: o.z - uz * 3, avoid: [{ x: o.x, z: o.z, r: 2.2 }].concat(ring) };
          }
        }
      }
      const c = TT.botChase(w, t, S.wits > .5 ? o => w.t - (w.m.pair[t.id + '>' + o.id] || -9) > 1.2 : null); // a fresh rival scores
      return c ? Object.assign(c, { avoid: ring }) : null;
    },
    hud: (w, t) => t.score
  });
  function strike(w, gl) {
    const ids = []; let n = 0, by = -1;
    for (const t of w.tubs) {
      if (t.state !== 'drive' || t.y > 2) continue;
      const dx = t.x - gl.mx, dz = t.z - gl.mz, d = Math.hypot(dx, dz); if (d > R + t.r * .5) continue;
      const lose = t.score > 0 ? Math.max(1, Math.ceil(t.score * TAKE)) : 0; t.score -= lose; n += lose; ids.push(t.id);
      const a = d > .1 ? Math.atan2(dz, dx) : w.rnd() * 6.28; t.vx += Math.cos(a) * 9; t.vz += Math.sin(a) * 9; t.vy = 4; t.stun = Math.max(t.stun, .45);
      if (t.lastHit >= 0 && w.t - t.lastHitT < 2.5 && lose) { const o = w.tubs[t.lastHit]; o.score += Math.ceil(lose / 2); by = o.id; }
    }
    w.emit('swoop', { id: ids.length ? ids[0] : -1, ids, by, n, x: gl.mx, z: gl.mz });
    gl.phase = 'rise'; gl.t = RISE;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
