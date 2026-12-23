// Cars that break down (Wreckers, Scrap). TT.vkit.wear(v, w) -> {hurt(w, id, n), fix(id), step(w, dt), burst(w, id)}.
// Every solid hit presses a dent into the car's own copy of its shell; as health falls the paint dulls, it smokes, the bumper hangs, the pole bends and it sparks.
(function () {
  const TT = window.TT, T = window.THREE, K = TT.vkit, P = TT.PAL, PI = Math.PI, SMOKE = [0xe9eeea, 0x9fb0b0, 0x44575b];
  K.wear = (v, w) => {
    const full = w.mode.hp, blast = K.blasts(v), cars = w.tubs.map((t, i) => {
      const g = v.tubs[i], c = g.userData.car, shell = c.children.find(m => m.isMesh && m.material.map); if (!shell) return null;
      shell.geometry = shell.geometry.clone(); shell.material = shell.material.clone(); // its own, so one car's dents are not everyone's
      return { g, c, shell, bumper: g.userData.bumper, base: shell.geometry.attributes.position.array.slice(), puff: Math.random(), spit: 0, seen: 1, dents: 0 };
    }), look = [P.mustard, P.rail, P.coral];
    function dent(q, a, deep) { // push the shell in round a spot on its side
      const p = q.shell.geometry.attributes.position, dx = Math.cos(a), dz = Math.sin(a), cx = dx * 1.15, cz = dz * .8, cy = .45 + Math.random() * .35;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.hypot(x - cx, (y - cy) * 1.1, z - cz); if (d < .62) { const k = deep * Math.pow(1 - d / .62, .7); p.setXYZ(i, x - dx * k, y - k * .18, z - dz * k); } }
      p.needsUpdate = true; q.shell.geometry.computeVertexNormals(); q.dents++;
    }
    const chips = (t, n, colours) => { const y = K.floorH(w, t.x, t.z) + t.y + .8; for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2, s = 3 + Math.random() * 6; blast.bits.add(t.x, y, t.z, Math.cos(a) * s + t.vx * .3, 3 + Math.random() * 5, Math.sin(a) * s + t.vz * .3, colours[i % colours.length], .5 + Math.random() * .5, .35 + Math.random() * .5); } };
    return {
      blast,
      hurt(w, id, n) {
        const t = w.tubs[id], q = cars[id]; if (!q || n < 3) return; if (!K.still.matches) chips(t, Math.min(14, 2 + n * .6 | 0), [K.seat(w, id), P.mustard, P.rail]);
        if (q.dents < 9) { const o = w.tubs[t.lastHit]; dent(q, o ? Math.atan2(o.z - t.z, o.x - t.x) - t.a : Math.random() * 6.3, Math.min(.42, .14 + n * .014)); }
      },
      fix(id) { const q = cars[id]; if (!q) return; const p = q.shell.geometry.attributes.position; p.array.set(q.base); p.needsUpdate = true; q.shell.geometry.computeVertexNormals(); q.dents = 0; },
      burst(w, id, x, z) { const c = K.seat(w, id); blast.go(w, x, z, 3.4, [c, 0xe4572e, 0xf2b632, 0x44575b, c]); },
      step(w, dt) {
        blast.step(dt);
        w.tubs.forEach((t, i) => {
          const q = cars[i]; if (!q) return; const k = Math.max(0, Math.min(1, t.hp / full)), bad = 1 - k;
          q.shell.material.color.setRGB(1, 1, 1).lerp(new T.Color(.2, .19, .18), Math.max(0, bad - .25) * .95);
          q.bumper.rotation.set(k < .5 ? .1 + bad * .1 : 0, 0, k < .5 ? -.1 - bad * .12 : 0); q.bumper.position.y = k < .5 ? -.08 : 0; // hangs off at half health
          q.c.scale.set(1, k < .25 ? .9 : 1, 1); if (q.g.userData.flag) q.g.userData.flag.visible = k > .3; if (t.state !== 'drive') return;
          q.puff -= dt * (K.still.matches ? .4 : 1); if (k < .62 && q.puff <= 0) { q.puff = .05 + k * .3; const s = Math.cos(t.a), c = Math.sin(t.a), y = K.floorH(w, t.x, t.z) + t.y; blast.smoke.add(t.x + s * .9, y + 1.1, t.z + c * .9, SMOKE[k < .22 ? 2 : k < .42 ? 1 : 0], .5 + bad * .8, .7 + bad * .5, t.vx * .25, t.vz * .25); }
          q.spit -= dt; if (k < .35 && q.spit <= 0 && !K.still.matches) { q.spit = .12 + Math.random() * .35; chips(t, 3, look); }
        });
      }
    };
  };

  function mode() {
    return {
      build(v, w) { v.paintCell = null; v.mv = { wear: K.wear(v, w), bars: K.cards(v, K.health), rings: w.mode.teams ? K.rings(v, w) : null, round: w.round }; },
      update(v, w, dt) {
        const s = v.mv; if (s.round !== w.round) { s.round = w.round; w.tubs.forEach(t => s.wear.fix(t.id)); }
        s.wear.step(w, dt); s.bars.update(w, t => Math.ceil(t.hp / w.mode.hp * 10)); if (s.rings) s.rings(w);
      },
      event(v, w, e) { const s = v.mv; if (!s) return; if (e.t === 'hurt') s.wear.hurt(w, e.id, e.n); else if (e.t === 'wreck') s.wear.burst(w, e.id, e.x, e.z); else if (e.t === 'back') s.wear.fix(e.id); }
    };
  }
  TT.views.modes.wreck = mode(); TT.views.modes.scrap = mode();
})();
