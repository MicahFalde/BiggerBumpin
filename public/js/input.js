// Keyboard and gamepads. TT.input.read(src) -> {x,z,boost,item,drift}. Sources: 'k1','k2','g0'..'g7','p0'..'p7' (phones).
// 'gN' is a controller SLOT, not the browser's gamepad index: a controller that drops out (cable pulled, Bluetooth
// asleep) and comes back gets its old slot again, so it keeps its seat even if the browser hands it a new index.
(function () {
  const TT = window.TT, down = new Set(), K = { k1: ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'ShiftLeft', 'KeyE', 'KeyQ'], k2: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'ShiftRight', 'Slash'] };
  addEventListener('keydown', e => { down.add(e.code); if (/^Arrow|^Space$/.test(e.code) && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); });
  addEventListener('keyup', e => down.delete(e.code)); addEventListener('blur', () => down.clear());
  document.addEventListener('visibilitychange', () => document.hidden && down.clear());

  const DEAD = .2, OUTER = .95, TRIG = .3, SLOTS = 8;
  // Radial dead zone: ignore a small circle in the middle, then rescale so steering starts at 0 and still reaches 1.
  const stick = (x, y) => { x = +x || 0; y = +y || 0; const m = Math.hypot(x, y); if (m < DEAD) return [0, 0]; const s = Math.min(1, (m - DEAD) / (OUTER - DEAD)) / m; return [x * s, y * s]; };
  const raw = () => { try { return navigator.getGamepads ? [...navigator.getGamepads()] : []; } catch { return []; } };
  const usable = g => g && g.connected !== false && g.buttons && g.buttons.length >= 4 && g.axes && g.axes.length >= 2;

  // slot -> {index, id, gone}. index is the browser index while connected, -1 while unplugged.
  const slots = Array.from({ length: SLOTS }, () => null), padSubs = [];
  const firePad = (slot, on) => padSubs.forEach(f => { try { f({ src: 'g' + slot, on }); } catch (e) { console.error(e); } });
  // Plugging in a wireless controller makes the browser list the wired one BEFORE the wireless one drops. So when a controller somebody plays with goes,
  // one that turned up moments ago and that nobody has claimed is taken to be the same one, and gets its slot.
  let owned = () => false; const JUST = 20000;
  const heir = i => owned('g' + i) ? slots.findIndex((s, j) => s && j !== i && s.index >= 0 && performance.now() - s.came < JUST && !owned('g' + j)) : -1;
  function take(from, to) { const f = slots[from], t = slots[to]; if (!f || !t || f.index < 0) return; Object.assign(t, { index: f.index, id: f.id, came: f.came, gone: 0 }); slots[from] = null; prev['g' + to] = prev['g' + from] || {}; delete prev['g' + from]; firePad(to, true); }
  function sync() {
    const list = raw(), live = new Set();
    for (const g of list) if (usable(g)) live.add(g.index);
    slots.forEach((s, i) => { if (s && s.index >= 0 && !live.has(s.index)) { s.index = -1; s.gone = performance.now(); const h = heir(i); if (h >= 0) take(h, i); else firePad(i, false); } });
    for (const g of list) {
      if (!usable(g) || slots.some(s => s && s.index === g.index)) continue;
      // Same model that left most recently first, then any empty or unplugged slot (newest gap first), then a fresh slot.
      const gaps = slots.map((s, i) => [s, i]).filter(([s]) => s && s.index < 0).sort((a, b) => (b[0].id === g.id) - (a[0].id === g.id) || b[0].gone - a[0].gone);
      let i = gaps.length ? gaps[0][1] : slots.indexOf(null); if (i < 0) continue; // more than eight: ignore the extra
      slots[i] = { index: g.index, id: g.id, gone: 0, came: performance.now() }; firePad(i, true);
    }
  }
  addEventListener('gamepadconnected', sync); addEventListener('gamepaddisconnected', sync);
  const pad = slot => { const s = slots[slot]; if (!s || s.index < 0) return null; const g = raw()[s.index]; return usable(g) ? g : null; };
  const btn = (g, i) => { const b = g.buttons[i]; return !!b && (b.pressed || b.value > .5); };
  const trig = (g, i) => { const b = g.buttons[i]; return !!b && (b.value > TRIG || b.pressed); };

  TT.input = { keys: K, down,
    // Connected controllers, one per slot: {index: slot, src, id, axes, buttons, mapping}.
    pads: () => { sync(); const out = []; slots.forEach((s, i) => { const g = pad(i); if (g) out.push({ index: i, src: 'g' + i, id: g.id, mapping: g.mapping, connected: true, axes: g.axes, buttons: g.buttons }); }); return out; },
    read(src) {
      if (typeof src !== 'string') return null;
      if (K[src]) { const k = K[src], h = c => down.has(c) ? 1 : 0; const x = h(k[1]) - h(k[0]), z = h(k[3]) - h(k[2]); const m = Math.hypot(x, z) || 1; return { x: x / m, z: z / m, boost: !!h(k[4]), item: !!h(k[5]), drift: !!h(k[6]) }; }
      if (src[0] === 'g') {
        const g = pad(+src.slice(1)); if (!g) return null;
        let [x, z] = stick(g.axes[0], g.axes[1]);
        if (!x && !z) { x = btn(g, 15) - btn(g, 14); z = btn(g, 13) - btn(g, 12); const m = Math.hypot(x, z) || 1; x /= m; z /= m; }
        return { x, z, drift: trig(g, 7), boost: btn(g, 0) || btn(g, 1) || btn(g, 4) || btn(g, 5) || trig(g, 6), item: btn(g, 2) };
      }
      if (src[0] === 'p') { const s = TT.net && TT.net.seats[+src.slice(1)]; return s && s.on ? s.input : null; }
      return null;
    },
    kind: src => ({ k: 'keyboard', g: 'controller', p: 'phone' })[src && src[0]],
    // power 0..1. Chrome and Edge rumble Xbox controllers over USB and Bluetooth; other browsers may ignore it.
    rumble(src, power) {
      if (typeof src !== 'string' || src[0] !== 'g') return;
      const slot = +src.slice(1), g = pad(slot); if (!g) return;
      const now = performance.now(), s = slots[slot]; if (now - (s.buzz || 0) < 70) return; s.buzz = now; // a pile-up of hits is one buzz, not a stutter
      const p = Math.max(0, Math.min(1, +power || 0)), a = g.vibrationActuator;
      try {
        if (a && a.playEffect) { const r = a.playEffect('dual-rumble', { duration: 80 + p * 160, strongMagnitude: p, weakMagnitude: Math.min(1, p * .7) }); if (r && r.catch) r.catch(() => {}); }
        else if (g.hapticActuators && g.hapticActuators[0]) g.hapticActuators[0].pulse(p, 80 + p * 160);
      } catch {}
    },
    // nav(f): f({src, act}) with act 'up','down','left','right','ok' (A, right trigger),'back' (left trigger),'b' (B, which the menus treat as back),'start','view','x','y','any' (every other button) once per press, stick included.
    nav: f => navs.push(f),
    // onPad(f): f({src, on}) when a controller arrives (on: true) or drops out (on: false). Its slot is kept for it.
    onPad: f => padSubs.push(f),
    // owns(f): f(src) says whether somebody plays with that controller. take(from, to): the controller in one slot carries on as the other.
    owns: f => { owned = f; }, take: (from, to) => take(+from.slice(1), +to.slice(1)) };

  const navs = [], prev = {}, held = {}, DIRS = ['up', 'down', 'left', 'right'], BTN = { 0: 'ok', 1: 'b', 2: 'x', 3: 'y', 4: 'any', 5: 'any', 6: 'back', 7: 'ok', 10: 'any', 11: 'any', 8: 'view', 9: 'start', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
  (function poll() {
    requestAnimationFrame(poll);
    for (const g of TT.input.pads()) {
      const now = {}; for (const b in BTN) if (btn(g, +b)) now[BTN[b]] = 1;
      const x = +g.axes[0] || 0, y = +g.axes[1] || 0; if (Math.abs(x) > .6 || Math.abs(y) > .6) now[Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up')] = 1;
      const old = prev[g.src] || {}; prev[g.src] = now;
      // A direction held down repeats, for crossing long lists and the letters.
      const t = performance.now(), dir = DIRS.find(d => now[d]), h = held[g.src]; let again = ''; if (!dir || !h || h.dir !== dir) held[g.src] = { dir, at: t + 380 }; else if (t >= h.at) { h.at = t + 95; again = dir; }
      for (const a in now) if (!old[a] || a === again) navs.forEach(f => { try { f({ src: g.src, act: a }); } catch (e) { console.error(e); } });
    }
    for (const k in prev) if (!pad(+k.slice(1))) delete prev[k]; // a button held while unplugging must not stay "pressed"
  })();
})();
