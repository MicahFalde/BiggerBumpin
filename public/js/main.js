// Match runner. ui.js drives it through TT.game; it knows nothing about menus.
(function () {
  const TT = window.TT, G = TT.game = { w: null, view: null, paused: false, listeners: [] };
  G.on = f => G.listeners.push(f);           // f(event, world) for every sim event
  // seats: [{name,driver,tub,src|null,bot,team}]. src null = bot.
  G.start = o => { G.opts = o; G.w = TT.createWorld(Object.assign({ seed: (Math.random() * 1e9) | 0 }, o, { seats: o.seats.map(s => Object.assign({}, s, { bot: s.src ? null : (s.bot == null ? 1 : s.bot) })) })); G.view.load(G.w); G.paused = false; acc = 0; return G.w; };
  G.stop = () => { G.w = null; };
  let acc = 0, last = 0;
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; const w = G.w; if (!w) return;
    if (!G.paused) {
      G.opts.seats.forEach((s, i) => { if (!s.src) return; const t = w.tubs[i], n = TT.input.read(s.src); if (n) { t.bot = null; t.input = n; } else if (t.bot == null) t.bot = 1; }); // a dropped phone hands over to a bot
      acc += dt; while (acc >= TT.CONFIG.step) { TT.step(w, TT.CONFIG.step); acc -= TT.CONFIG.step; }
      for (const e of w.events) { G.view.event(w, e); for (const f of G.listeners) f(e, w); } w.events.length = 0;
      G.view.update(w, dt);
    }
    G.view.render();
  }
  G.boot = canvas => { G.view = TT.createView(canvas); requestAnimationFrame(frame); };
})();
