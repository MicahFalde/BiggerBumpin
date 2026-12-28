// The game on the phones of people who are not in the room. Their phone asks (net 'rtc'), and gets the picture straight from this laptop as live video with sound.
// Where two networks will not talk to each other directly, it falls back to small still pictures through the online link: less smooth, and silent.
// The name tags, clock and scores are page elements on top of the game, so they are painted into the picture here.
(function () {
  const TT = window.TT, net = TT.net, seats = {}, W = 1280, EVERY = 30, STILL = 55, ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
  let big = null, bx = null, small = null, sx = null, stream = null, last = 0, lastStill = 0, lastEar = 0, busy = false;
  const INK = '#1a1613', PALE = '#f6efe0', DARK = 'rgba(33,29,25,.9)', $ = s => document.querySelector(s);
  const T = TT.cast = { seats, frame, get size() { return big ? [big.width, big.height] : null; } };

  function plate(x, y, w, h, r, fill) { bx.fillStyle = fill; bx.beginPath(); bx.roundRect(x, y, w, h, r); bx.fill(); }
  function word(t, x, y, size, col, face, edge) { bx.font = `${face ? 'normal' : 'bold'} ${size}px ${face || 'Pilcrow'}, sans-serif`; bx.textAlign = 'center'; bx.textBaseline = 'middle'; if (edge) { bx.lineWidth = size * .14; bx.lineJoin = 'round'; bx.strokeStyle = edge; bx.strokeText(t, x, y); } bx.fillStyle = col; bx.fillText(t, x, y); }
  function paint() {
    const v = TT.game.view, c = v.renderer.domElement, sh = c.height * (1 - (v.foot || 0)), H = Math.round(W * sh / c.width / 2) * 2, k = W / Math.max(1, c.clientWidth); // the strip kept clear for the score cards is left off
    if (big.height !== H) { big.width = W; big.height = H; small.width = 640; small.height = Math.round(640 * H / W); }
    bx.drawImage(c, 0, 0, c.width, sh, 0, 0, W, H);
    const hud = $('#hud'); if (!hud || hud.hidden) return;
    for (const e of document.querySelectorAll('#tags .tag')) {
      if (e.hidden) continue; const p = /translate\((-?\d+)px, ?(-?\d+)px\)/.exec(e.style.transform); if (!p) continue;
      const me = e.classList.contains('me'), size = me ? 34 : 19, t = e.classList.contains('lost') ? e.dataset.lost : e.lastChild.textContent, x = p[1] * k, y = p[2] * k; bx.font = `bold ${size}px Pilcrow, sans-serif`;
      const w = bx.measureText(t).width + size * .8, h = size * 1.35, col = e.style.getPropertyValue('--s'), top = y - h - (me ? 12 : 0);
      if (me) { plate(x - w / 2 - 3, top - 3, w + 6, h + 6, 12, DARK); plate(x - w / 2, top, w, h, 9, col); word(t, x, top + h / 2 + 1, size, e.style.getPropertyValue('--si')); } else { bx.globalAlpha = .8; plate(x - w / 2, top, w, h, 6, DARK); word(t, x, top + h / 2 + 1, size, PALE); bx.globalAlpha = 1; }
    }
    const clock = $('#hud .clock'), tg = [...document.querySelectorAll('#hud .hclock .tg')], ct = clock ? clock.textContent : '';
    if (ct) { plate(W / 2 - 62, 10, 124, 54, 12, DARK); word(ct, W / 2, 39, 38, clock.classList.contains('late') ? '#ff8a6b' : PALE, 'Striper'); }
    tg.forEach((e, i) => { const x = W / 2 + (i ? 104 : -104); plate(x - 34, 10, 68, 54, 12, e.style.getPropertyValue('--t')); word(e.textContent, x, 39, 40, PALE, 'Striper', INK); });
    const b = $('#hud .ban.show b'); if (b) { let s = 130; bx.font = `normal ${s}px Striper, sans-serif`; s = Math.min(s, s * (W - 120) / bx.measureText(b.textContent).width); word(b.textContent, W / 2, H / 2, s, b.style.color || PALE, 'Striper', INK); const sub = $('#hud .ban.show .sub'); if (sub) word(sub.textContent, W / 2, H / 2 - s * .8, 34, PALE, '', INK); }
  }
  function frame(now) { // called right after the game has drawn, the only moment its canvas can be copied
    const all = Object.values(seats); if (!all.length || now - last < EVERY - 4) return; last = now;
    if (!big) { big = document.createElement('canvas'); bx = big.getContext('2d', { alpha: false }); small = document.createElement('canvas'); sx = small.getContext('2d', { alpha: false }); }
    paint();
    if (now - lastEar > 1000) { lastEar = now; all.forEach(listen); }
    const due = Object.keys(seats).filter(i => seats[i].stills && (seats[i].out < 3 || now - seats[i].sent > 1500)); // never more than three on the way: a slow line gets fewer pictures, not late ones
    if (!due.length || busy || now - lastStill < STILL) return; lastStill = now; busy = true; sx.drawImage(big, 0, 0, small.width, small.height);
    small.toBlob(b => { busy = false; if (!b) return; let mask = 0; for (const i of due) { const s = seats[i]; if (!s || !s.stills) continue; if (now - s.sent > 1500) s.out = 0; mask |= 1 << i; s.out++; s.sent = now; } if (mask) net.raw(new Blob([new Uint8Array([mask]), b])); }, 'image/jpeg', .55);
  }
  // Sound only exists once somebody has pressed something on the laptop, so it may join a picture already running.
  function listen(s) { if (!s.ear || s.heard) return; const a = TT.audio && TT.audio.stream && TT.audio.stream(); if (a) { s.heard = true; s.ear.replaceTrack(a.getAudioTracks()[0]).catch(() => { s.heard = false; }); } }
  function drop(i) { const s = seats[i]; delete seats[i]; if (s && s.pc) { s.pc.onconnectionstatechange = null; s.pc.close(); } }
  async function answer(i, offer) {
    drop(i); const pc = new RTCPeerConnection({ iceServers: ICE }), s = seats[i] = { pc, out: 0, sent: 0 };
    if (!big) frame(last + 1e3); if (!stream) { stream = big.captureStream(30); stream.getVideoTracks()[0].contentHint = 'motion'; }
    pc.onconnectionstatechange = () => { if (seats[i] === s && ['failed', 'closed'].includes(pc.connectionState)) drop(i); };
    await pc.setRemoteDescription({ type: 'offer', sdp: offer.sdp });
    for (const t of pc.getTransceivers()) { t.direction = 'sendonly'; if (t.receiver.track.kind === 'video') await t.sender.replaceTrack(stream.getVideoTracks()[0]); else s.ear = t.sender; }
    listen(s); await pc.setLocalDescription(await pc.createAnswer());
    for (const t of pc.getSenders()) if (t.track && t.track.kind === 'video') { const p = t.getParameters(); p.degradationPreference = 'maintain-framerate'; if (p.encodings[0]) p.encodings[0].maxBitrate = 3.5e6; t.setParameters(p).catch(() => {}); }
    await new Promise(ok => { if (pc.iceGatheringState === 'complete') return ok(); pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && ok()); setTimeout(ok, 1500); });
    if (seats[i] === s) net.toPad(i, { t: 'rtc', d: JSON.stringify({ n: offer.n, sdp: pc.localDescription.sdp }) });
  }
  net.on('rtc', m => {
    const s = seats[m.seat]; if (m.d === 'got') { if (s) s.out = Math.max(0, s.out - 1); return; }
    if (m.d === 'stills') { drop(m.seat); seats[m.seat] = { stills: true, out: 0, sent: 0 }; return; }
    let o; try { o = JSON.parse(m.d); } catch (e) { return; } if (o && typeof o.sdp === 'string') answer(m.seat, o).catch(e => { console.warn('no live picture for seat', m.seat, e.message); drop(m.seat); });
  });
  net.on('left', m => drop(m.seat)); net.on('drop', m => { if (seats[m.seat] && seats[m.seat].stills) drop(m.seat); });
})();
