// Laptop side of the phone link. TT.net.seats[i] = {name,driver,tub,on,input}; TT.net.on(type, fn).
// Types: room, seats, joined, back, look, drop, left, ready, menu, in, down, any.
// TT.net.toPad(seat, msg) sends to one phone (seat -1 = every phone), e.g. {t:'fx',k:'hit',p}, {t:'state',s:'play'}.
(function () {
  const TT = window.TT, subs = {}, net = TT.net = { seats: {}, room: null, nets: [], up: false };
  const idle = () => ({ x: 0, z: 0, boost: false, item: false, drift: false });
  net.on = (t, f) => (subs[t] = subs[t] || []).push(f);
  const fire = (t, m) => (subs[t] || []).forEach(f => { try { f(m); } catch (e) { console.error(e); } });
  let ws, wait = 500;
  const set = m => { const o = net.seats[m.seat]; net.seats[m.seat] = Object.assign(o || { input: idle() }, { name: m.name, driver: m.driver, tub: m.tub, on: m.on !== false }); };
  const out = o => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(o)); return true; } return false; };
  net.toPad = (seat, m) => out({ t: 'pad', seat, m });
  net.raw = b => { if (ws && ws.readyState === 1 && ws.bufferedAmount < 400000) ws.send(b); }; // a picture for phones far away (cast.js)
  net.share = {}; net.online = on => out({ t: 'online', on }); // the link for people who are not in the room
  net.kick = seat => out({ t: 'kick', seat });
  net.release = seat => { if (seat < 0) net.seats = {}; else delete net.seats[seat]; return out({ t: 'release', seat }); }; // out of the game (-1: every phone); they may join again
  function room() { fetch('/room.json').then(r => r.json()).then(r => { net.room = r.room; net.nets = r.nets; fire('room', r); }).catch(() => setTimeout(room, 2000)); }
  function open() {
    ws = new WebSocket('ws://' + location.host + '/host');
    ws.onopen = () => { net.up = true; wait = 500; room(); };
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== 'object') return;
      const s = net.seats[m.seat];
      if (m.t === 'seats') { const old = net.seats; net.seats = {}; m.seats.forEach(x => { if (old[x.seat]) net.seats[x.seat] = old[x.seat]; set(x); }); }
      else if (m.t === 'joined' || m.t === 'back' || m.t === 'look') set(m);
      else if (m.t === 'in') { if (s) { s.input.x = m.x; s.input.z = m.z; s.input.boost = !!m.b; s.input.item = !!m.i; s.input.drift = !!m.d; s.at = performance.now(); } return; }
      else if (m.t === 'drop' && s) { s.on = false; s.input = idle(); }
      else if (m.t === 'left') delete net.seats[m.seat];
      if (m.t === 'share') { net.share = m; room(); }
      fire(m.t, m); fire('any', m);
    };
    ws.onclose = e => {
      net.up = false; for (const k in net.seats) net.seats[k].input = idle(); // nothing held while the line is down
      fire('down', {});
      if (e.code !== 4001) { setTimeout(open, wait); wait = Math.min(4000, wait * 2); } // 4001: another tab on this laptop took over
    };
  }
  net.open = open;
})();
