// Match runner. ui.js drives it through TT.game; it knows nothing about menus.
(function () {
  const TT = window.TT, G = TT.game = { w: null, view: null, paused: false, listeners: [] };
  G.on = f => G.listeners.push(f);           // f(event, world) for every sim event
  // seats: [{name,driver,tub,src|null,bot,team}]. src null = bot.
  G.start = o => { G.opts = o; G.w = TT.createWorld(Object.assign({ seed: (Math.random() * 1e9) | 0 }, o, { seats: o.seats.map(s => Object.assign({}, s, { bot: s.src ? null : (s.bot == null ? 1 : s.bot) })) })); G.view.load(G.w); G.paused = false; acc = 0; return G.w; };
  G.stop = () => { G.w = null; };
  let acc = 0, last = 0;
  // Sharpness follows the machine: if frames fall well short of the screen's rate, draw fewer pixels; if that did not help, put it back and leave it.
  const SHARP = [1, .82, .68, .56], q = { i: 0, n: 0, t: 0, best: 1, skip: 1, was: 0, stop: false };
  function sharpness(raw) {
    if (q.stop || document.hidden || raw > .25) { q.n = q.t = 0; return; } if (raw > .003) q.best = Math.min(q.best, raw); q.n++; q.t += raw; if (q.t < 1.5) return;
    const fps = q.n / q.t, want = Math.min(1 / q.best, 100) * .85; q.n = q.t = 0; if (q.skip) { q.skip--; return; } // the second after a change is not typical
    if (q.was) { const helped = fps > q.was * 1.06; q.was = 0; if (!helped) { G.view.sharp(SHARP[--q.i]); q.stop = true; return; } }
    if (fps < want && q.i < SHARP.length - 1) { q.was = fps; G.view.sharp(SHARP[++q.i]); q.skip = 1; }
  }
  G.quality = q;
  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - last) / 1000 || 0, dt = Math.min(.1, raw); last = now; const w = G.w; if (!w) return;
    if (!G.paused) {
      sharpness(raw); if (G.view.stage) { G.view.stage.step(dt); return G.view.render(); } // the match behind the home screen waits
      G.opts.seats.forEach((s, i) => { if (!s.src) return; const t = w.tubs[i], n = TT.input.read(s.src); if (n) { t.bot = null; t.input = n; } else if (t.bot == null) t.bot = 1; t.lost = !n; }); // a dropped phone hands over to a bot
      acc += dt; while (acc >= TT.CONFIG.step / 2) { TT.step(w, TT.CONFIG.step); acc -= TT.CONFIG.step; } // to the nearest step, so a steady screen gets a steady number of steps
      for (const e of w.events) { G.view.event(w, e); for (const f of G.listeners) f(e, w); } w.events.length = 0;
      G.view.update(w, dt);
    }
    G.view.render(); if (TT.cast) TT.cast.frame(now);
  }
  G.boot = canvas => { G.view = TT.createView(canvas); requestAnimationFrame(frame); };
})();
