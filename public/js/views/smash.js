// A car taking a beating, in every game without health of its own (wear.js does Wreckers and Scrap): it smokes past half way, burns near the end and blows apart. Driven by views/items.js, which runs in every mode.
(function () {
  const TT = window.TT, K = TT.vkit, SMOKE = [0xe9eeea, 0x9fb0b0, 0x44575b];
  const on = w => !w.mode.hp && w.mode.id !== 'fuse';
  const own = (v, w) => (v.smash && v.smash.w === w ? v.smash : (v.smash = { w, blast: K.blasts(v), cars: w.tubs.map(() => ({ puff: 0, spit: 0 })) }));
  TT.views.smash = {
    update(v, w, dt) {
      if (!on(w)) return; const s = own(v, w); s.blast.step(dt);
      w.tubs.forEach((t, i) => {
        const q = s.cars[i], k = (t.dmg || 0) / 100; if (t.state !== 'drive' || k < .5) return; const c = Math.cos(t.a), n = Math.sin(t.a), y = K.floorH(w, t.x, t.z) + t.y, r = t.r * .5;
        q.puff -= dt * (K.still.matches ? .4 : 1); if (q.puff <= 0 && k <= .75) { q.puff = .2 - k * .14; s.blast.smoke.add(t.x + c * r, y + 1.6, t.z + n * r, SMOKE[k > .85 ? 2 : k > .68 ? 1 : 0], 1.6 + k * 2.4, .9 + k * .6, t.vx * .25, t.vz * .25); }
        q.spit -= dt; if (k > .75 && q.spit <= 0 && !K.still.matches) { q.spit = .045; s.blast.smoke.add(t.x - c * r * 2.4 + (Math.random() - .5) * 3, y + 2.4, t.z - n * r * 2.4 + (Math.random() - .5) * 3, Math.random() < .55 ? 0xff5a1f : 0xffc233, 3, .6, -c * 9, -n * 9); s.blast.bits.add(t.x + c * r, y + 1.5, t.z + n * r, (Math.random() - .5) * 5 + t.vx * .5, 3 + Math.random() * 4, (Math.random() - .5) * 5 + t.vz * .5, Math.random() < .5 ? 0xe4572e : 0xf2b632, .4, .8); } // on fire
      });
    },
    event(v, w, e) { if (e.t === 'wreck' && on(w)) { const c = K.seat(w, e.id); own(v, w).blast.go(w, e.x, e.z, 15, [c, 0xe4572e, 0xf2b632, 0x44575b, c]); } }
  };
})();
