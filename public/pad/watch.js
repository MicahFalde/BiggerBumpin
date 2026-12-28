// The game picture on a phone that is not in the room, behind the controls. Live video straight from the laptop; if that has not started in time, still pictures through the online link.
(function () {
  const TT = window.TT = window.TT || {}, $ = id => document.getElementById(id), body = document.body, tv = $('tv'), ear = $('ear'), shot = $('shot'), WAIT = 9000;
  let pc = null, n = 0, tx = null, timer = 0, tries = 0, stills = false, on = false, frames = 0;
  const seen = () => { frames++; body.classList.add('seen'); };
  const hearIt = () => { if (ear.srcObject && ear.paused) { const p = ear.play(); if (p) p.catch(() => {}); } }; // phones only start sound at a touch
  addEventListener('touchend', hearIt); addEventListener('click', hearIt);
  function shut() { clearTimeout(timer); n++; if (pc) { pc.onconnectionstatechange = pc.ontrack = null; pc.close(); pc = null; } }
  function fall() { shut(); stills = true; body.classList.add('stills'); tx({ t: 'rtc', d: 'stills' }); }
  async function ask() {
    shut(); if (!window.RTCPeerConnection || tries++ >= 2) return fall(); const me = n, p = pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] });
    const v = p.addTransceiver('video', { direction: 'recvonly' }); p.addTransceiver('audio', { direction: 'recvonly' });
    try { const c = RTCRtpReceiver.getCapabilities('video').codecs, is = x => c.filter(q => q.mimeType.toLowerCase() === 'video/' + x); v.setCodecPreferences([...is('h264'), ...is('vp8'), ...is('rtx')]); } catch (e) { /* the browser's own order */ } // h264: laptop and phone both have a chip for it
    p.ontrack = e => { try { e.receiver.jitterBufferTarget = 0; e.receiver.playoutDelayHint = 0; } catch (x) { /* older browser */ } const el = e.track.kind === 'video' ? tv : ear; el.srcObject = new MediaStream([e.track]); if (el === ear) hearIt(); else { const q = tv.play(); if (q) q.catch(() => {}); } }; // two elements: tied together, the picture would wait for the sound
    p.onconnectionstatechange = () => { if (pc !== p) return; if (p.connectionState === 'connected') tries = 0; if (p.connectionState === 'failed') ask(); else if (p.connectionState === 'disconnected') { clearTimeout(timer); timer = setTimeout(() => pc === p && p.connectionState !== 'connected' && ask(), 4000); } };
    timer = setTimeout(() => { if (pc === p && p.connectionState !== 'connected') fall(); }, WAIT);
    try {
      await p.setLocalDescription(await p.createOffer());
      await new Promise(ok => { if (p.iceGatheringState === 'complete') return ok(); p.addEventListener('icegatheringstatechange', () => p.iceGatheringState === 'complete' && ok()); setTimeout(ok, 1500); });
      if (me === n && !tx({ t: 'rtc', d: JSON.stringify({ n: me, sdp: p.localDescription.sdp }) })) shut();
    } catch (e) { if (me === n) fall(); }
  }
  tv.addEventListener('playing', seen); tv.addEventListener('pause', () => { if (on && !document.hidden) tv.play().catch(() => {}); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && on && !stills) tv.play().catch(() => {}); });
  TT.watch = {
    start(send) { tx = send; on = true; body.classList.add('watch'); if (stills) return tx({ t: 'rtc', d: 'stills' }); if (!pc || pc.connectionState !== 'connected') { tries = 0; ask(); } }, // at every (re)join; a picture still running is left alone
    again() { if (on) { tries = 0; stills = false; body.classList.remove('stills'); ask(); } }, // the laptop's page was reloaded
    hear(d) { let a; try { a = JSON.parse(d); } catch (e) { return; } if (pc && a.n === n) pc.setRemoteDescription({ type: 'answer', sdp: a.sdp }).catch(() => fall()); },
    async still(b) { try { const i = await createImageBitmap(b); if (shot.width !== i.width || shot.height !== i.height) { shot.width = i.width; shot.height = i.height; } shot.getContext('2d').drawImage(i, 0, 0); i.close(); seen(); } catch (e) { /* a broken one */ } tx({ t: 'rtc', d: 'got' }); },
    get state() { return { stills, frames, live: pc && pc.connectionState, w: tv.videoWidth, h: tv.videoHeight, sound: !!ear.srcObject && !ear.paused }; }
  };
})();
