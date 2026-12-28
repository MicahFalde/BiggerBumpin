// Phone controller. Pick a car, then drive: floating stick on the left half; boost, drift (held) and item on the right half.
// Talks to server.js over /pad: join, in {x,z,b,i,d}, look, ping. Hears seat, fx, state, host, nohost, kicked, no.
(function () {
  const TT = window.TT || {}, $ = id => document.getElementById(id), body = document.body;
  const DRIVERS = TT.DRIVERS || [{ name: 'Driver' }], COLORS = TT.COLORS || ['#e4572e'], PATTERNS = TT.PATTERNS || ['Plain'], FLAGS = TT.FLAGS || ['None'];
  const SEATS = ['#e4572e', '#2a7de1', '#f2b632', '#2f9e5b', '#e86fa4', '#7b4b2a', '#f4f1e6', '#173a40']; // TT.PAL.seats
  const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem('tt.' + k)); return v == null ? d : v; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tt.' + k, JSON.stringify(v)); } catch {} } };
  const pick = (v, n) => Number.isInteger(v) && v >= 0 && v < n ? v : 0;
  const any = (v, n) => (v == null ? Math.floor(Math.random() * n) : v); // a first visit rolls a driver, so a room full of new phones is not all one car
  const saved = store.get('look', {}), st = saved.tub || {};
  const look = { name: typeof saved.name === 'string' ? saved.name : '', driver: pick(any(saved.driver, DRIVERS.length), DRIVERS.length), tub: { a: pick(any(st.a, 5), COLORS.length), b: pick(st.b == null ? 6 : st.b, COLORS.length), p: pick(st.p, PATTERNS.length), f: pick(st.f, FLAGS.length) } };
  let room = ((location.search.slice(1).match(/[a-z]{4}/i) || [''])[0]).toUpperCase();
  const myTok = () => { const t = store.get('tok', null); return t && t.room === room ? t.token : undefined; };

  let ws = null, seat = -1, num = 0, want = false, stop = false, hostUp = true, phase = 'lobby', tries = 0, everUp = false, had = false, retry = 0, fullT = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const buzz = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch {} };
  const show = s => { if (body.dataset.s !== s) { release(); body.dataset.s = s; } };

  // ---------- the car preview (top-down) ----------
  const NS = 'http://www.w3.org/2000/svg';
  // Paint patterns as they lie on the car, nose up, inside a circle or body of half-length r.
  function patternSvg(p, a, b, r) {
    const P = d => `<path d="${d}" fill="${b}"/>`, n = q => (q * r).toFixed(1), at = pts => 'M' + pts.map(([x, y]) => n(x) + ' ' + n(y)).join('L') + 'Z';
    if (p === 1) return P(at([[-.3, -1.2], [-.08, -1.2], [-.08, 1.2], [-.3, 1.2]])) + P(at([[.08, -1.2], [.3, -1.2], [.3, 1.2], [.08, 1.2]]));
    if (p === 2) return P(at([[-1.2, .1], [1.2, -.15], [1.2, 1.3], [-1.2, 1.3]]));
    if (p === 3) return P(`M${n(-1)} ${n(-1.2)}H${n(1)}V${n(-.1)}Q${n(.8)} ${n(-.5)} ${n(.62)} ${n(-.45)}T${n(.34)} ${n(.45)}Q${n(.3)} ${n(-.35)} ${n(.14)} ${n(-.4)}T${n(-.12)} ${n(.2)}Q${n(-.14)} ${n(-.4)} ${n(-.32)} ${n(-.38)}T${n(-.56)} ${n(.5)}Q${n(-.6)} ${n(-.3)} ${n(-1)} ${n(-.2)}Z`);
    if (p === 4) { const k = [], s = r / 2.5; for (let x = -3; x < 4; x++) for (let y = -4; y < 4; y++) if ((x + y) & 1) k.push(`<rect x="${x * s}" y="${y * s}" width="${s}" height="${s}" fill="${b}"/>`); return k.join(''); }
    if (p === 5) return P(at([[.05, -.95], [-.6, .1], [-.12, .1], [-.3, .95], [.6, -.2], [.1, -.2], [.42, -.95]]));
    return '';
  }
  // Top-down street car, nose up, in this player's paint: tyres, body, glass, lights and the wing.
  function drawTub() {
    const a = COLORS[look.tub.a], b = COLORS[look.tub.b], f = look.tub.f, svg = $('tub'), DARK = '#1a1613', PALE = '#f6efe0', BODY = 'M0 -52C14 -52 23 -49 25 -40L27 -24C25 -14 24 -4 25 6L28 24C28 38 27 46 23 50C14 53 -14 53 -23 50C-27 46 -28 38 -28 24L-25 6C-24 -4 -25 -14 -27 -24L-25 -40C-23 -49 -14 -52 0 -52Z';
    const wing = ['', `<rect x="-22" y="45" width="44" height="6" rx="3" fill="${b}"/>`, `<rect x="-28" y="42" width="56" height="8" rx="2.5" fill="${b}"/>`, `<path d="M-14 38V46M14 38V46" stroke="${DARK}" stroke-width="3.5"/><rect x="-33" y="44" width="66" height="11" rx="2.5" fill="${b}"/>`, `<rect x="-31" y="37" width="62" height="7" rx="2.5" fill="${b}"/><rect x="-31" y="47" width="62" height="7" rx="2.5" fill="${b}"/>`, `<rect x="-17" y="-8" width="34" height="7" rx="3.5" fill="${DARK}"/>${[-12, -4, 4, 12].map(x => `<circle cx="${x}" cy="-4.5" r="2.7" fill="#ffe9b0"/>`).join('')}`][f] || '';
    svg.innerHTML = `<defs><clipPath id="body"><path d="${BODY}"/></clipPath></defs>
      ${[[-29, -32], [29, -32], [-30, 32], [30, 32]].map(([x, y]) => `<rect x="${x - 5}" y="${y - 10}" width="10" height="20" rx="3.5" fill="${DARK}"/>`).join('')}
      <g clip-path="url(#body)"><rect x="-34" y="-56" width="68" height="112" fill="${a}"/>${patternSvg(look.tub.p, a, b, 48)}</g>
      <path d="${BODY}" fill="none" stroke="${DARK}" stroke-opacity=".35" stroke-width="2"/>
      <path d="M-20 -20Q0 -28 20 -20L16 -7Q0 -11 -16 -7Z M-15 24Q0 28 15 24L19 35Q0 40 -19 35Z M-22 -13L-18.5 -3V20L-22.5 28Z M22 -13L18.5 -3V20L22.5 28Z" fill="${DARK}"/>
      <path d="M-23 -44L-13 -48L-15 -42L-23 -37Z M23 -44L13 -48L15 -42L23 -37Z" fill="#fff3d0"/><path d="M-23 46H-12V50H-22Z M23 46H12V50H22Z" fill="#e23a22"/>${wing}
      ${seat >= 0 ? `<text y="8" text-anchor="middle" dominant-baseline="central" font-family="Striper" font-size="24" fill="${PALE}" stroke="${DARK}" stroke-width="4" paint-order="stroke">${num + 1}</text>` : ''}`;
    $('who').textContent = DRIVERS[look.driver].name; $('face').src = face(look.driver);
  }
  // portraits rendered from the real cars by test/pad_portraits.py
  function face(i) { return '/pad/drivers/' + encodeURIComponent((DRIVERS[i] && DRIVERS[i].id) || 'x') + '.webp'; }
  function group(id, n, label, cls, onPick, current, paint) {
    const el = $(id); el.innerHTML = '';
    for (let i = 0; i < n; i++) {
      const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-label', label(i)); b.dataset.i = i;
      paint(b, i); b.onclick = () => { onPick(i); [...el.children].forEach(c => c.setAttribute('aria-checked', c === b)); drawTub(); store.set('look', look); };
      b.setAttribute('aria-checked', i === current()); el.appendChild(b);
    }
  }
  group('drivers', DRIVERS.length, i => DRIVERS[i].name, '', i => (look.driver = i), () => look.driver, (b, i) => { const im = new Image(192, 192); im.src = face(i); im.alt = ''; im.onerror = () => im.remove(); const n = document.createElement('span'); n.textContent = DRIVERS[i].name; b.append(im, n); });
  group('paint', COLORS.length, i => 'Paint ' + (i + 1), '', i => (look.tub.a = i), () => look.tub.a, (b, i) => b.style.setProperty('--c', COLORS[i]));
  group('trim', COLORS.length, i => 'Trim ' + (i + 1), '', i => (look.tub.b = i), () => look.tub.b, (b, i) => b.style.setProperty('--c', COLORS[i]));
  group('pattern', PATTERNS.length, i => PATTERNS[i], '', i => (look.tub.p = i), () => look.tub.p, (b, i) => (b.innerHTML = `<svg viewBox="-20 -20 40 40"><defs><clipPath id="pc${i}"><circle r="17"/></clipPath></defs><circle r="17" fill="#e4572e"/><g clip-path="url(#pc${i})">${patternSvg(i, '#e4572e', '#f2b632', 17)}</g></svg>`));
  group('flag', FLAGS.length, i => FLAGS[i], '', i => (look.tub.f = i), () => look.tub.f, (b, i) => (b.textContent = FLAGS[i]));
  const nameEl = $('name'); nameEl.value = look.name;
  nameEl.oninput = () => { look.name = nameEl.value.replace(/[^\p{L}\p{N} '._-]/gu, '').slice(0, 12); if (look.name !== nameEl.value) nameEl.value = look.name; store.set('look', look); };
  nameEl.onkeydown = e => { if (e.key === 'Enter') nameEl.blur(); };
  drawTub();

  // ---------- connection ----------
  const tx = o => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(o)); return true; } return false; };
  const join = again => tx({ t: 'join', again: !!again, room, token: myTok(), was: store.get('was', -1), name: look.name.trim() || DRIVERS[look.driver].name, driver: look.driver, tub: look.tub });
  function link() { // the strip at the bottom of the controller when something is wrong with the line
    const up = ws && ws.readyState === 1 && seat >= 0;
    body.classList.toggle('cut', !up || !hostUp);
    $('link').textContent = !up ? 'Reconnecting' : !hostUp ? 'Game screen closed' : '';
  }
  function note(say, act, fn, ask) { $('say').textContent = say; $('act').textContent = act || ''; $('act').onclick = fn || null; body.classList.toggle('ask', !!ask); show('note'); }
  function open() {
    clearTimeout(retry); if (stop || !room) return;
    try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/pad'); } catch { return later(); }
    const me = ws; lastPong = performance.now();
    me.onopen = () => { if (me !== ws) return; tries = 0; everUp = true; if (want || myTok()) join(had || !!myTok()); /* a first Join pressed before the line was up is a first join, not a return */ else tx({ t: 'check', room }); };
    me.onmessage = e => { if (me === ws) { if (typeof e.data !== 'string') return TT.watch.still(e.data); let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === 'object') hear(m); } };
    me.onclose = e => {
      if (me !== ws) return; seat = -1; link();
      if (e.code === 4001 || e.code === 4003 || stop) return;
      if (!everUp && tries > 3) note("Can't reach the game");
      later();
    };
  }
  const later = () => { clearTimeout(retry); retry = setTimeout(open, Math.min(3000, 250 * 2 ** tries++)); };
  let ver = 0; // of this page, as the laptop first told it; a different one later means the game was updated
  function hear(m) {
    if (m.ver) { if (ver && m.ver !== ver) return location.reload(); ver = m.ver; }
    if (m.t === 'pong') { lastPong = performance.now(); rtt = lastPong - m.n; return; }
    if (m.t === 'ok') { if (m.back) { want = true; return join(true); } if (m.full) return full(); if (body.dataset.s !== 'make') show('make'); return; }
    if (m.t === 'no') {
      if (m.why === 'room') { stop = true; ws.close(); return askRoom('Wrong room'); }
      if (m.why === 'full') return full();
      if (m.why === 'kicked') return kickedNote();
    }
    if (m.t === 'seat') {
      seat = num = m.seat; hostUp = m.host !== false; store.set('tok', { room, token: m.token }); want = had = true;
      store.set('was', seat); $('go').textContent = 'Done'; paintSeat(); if (body.dataset.s !== 'menu') show('drive'); link(); flush(true); if (m.far) TT.watch.start(tx); return;
    }
    if (m.t === 'host') { hostUp = true; if (seat >= 0) TT.watch.again(); return link(); }
    if (m.t === 'rtc') return TT.watch.hear(m.d);
    if (m.t === 'share') { invite = m; return paintShare(); }
    if (m.t === 'nohost') { hostUp = false; release(); return link(); }
    if (m.t === 'kicked') { stop = true; store.set('tok', null); return kickedNote(); }
    if (m.t === 'out') { seat = -1; want = had = false; store.set('tok', null); $('go').textContent = 'Join'; show('make'); return link(); } // no seat now: Join puts this phone back in
    if (m.t === 'moved') { stop = true; return note('Playing in another tab', 'Play here', () => { stop = false; want = true; open(); }); }
    if (m.t === 'state') return setState(m);
    if (m.t === 'menu') { menuMsg = m; return paintMenu(); }
    if (m.t === 'fx') return fx(m);
  }
  function full() { note('Game is full'); clearTimeout(fullT); fullT = setTimeout(() => { if (ws && ws.readyState === 1) tx({ t: 'check', room }); else open(); }, 3000); }
  function kickedNote() { stop = true; seat = -1; store.set('tok', null); note('Removed from the game', 'Join again', () => { stop = false; want = false; tries = 0; show('make'); open(); }); }
  function askRoom(say) {
    note(say, 'Join', () => { const c = $('code').value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 4) return $('code').focus(); room = c; history.replaceState(null, '', '/p?' + c); stop = false; tries = 0; open(); }, true);
    $('code').value = '';
  }
  $('code').oninput = () => { const c = $('code'); c.value = c.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); };

  // Drive: join (first time) or send the new look (coming back from the tub screen).
  $('go').onclick = () => {
    look.name = look.name.trim(); store.set('look', look); nameEl.blur(); want = true; wake();
    if (document.documentElement.requestFullscreen && !document.fullscreenElement && matchMedia('(pointer: coarse)').matches) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {});
    if (seat >= 0) { tx({ t: 'look', name: look.name || DRIVERS[look.driver].name, driver: look.driver, tub: look.tub }); paintSeat(); show('drive'); paintMenu(); }
    else if (ws && ws.readyState === 1) join(); else if (!ws || ws.readyState > 1) open(); // still connecting: it joins by itself once it is up
  };
  $('tag').onclick = () => { if (phase === 'play') menu('pause'); };
  // ---------- inviting a friend who is not in the room ----------
  let invite = {}; const sheet = $('share');
  function paintShare() {
    const u = invite.url, own = !!navigator.share; $('slink').textContent = u ? u.replace('https://', '') : invite.err || 'Making a link'; $('ssend').textContent = own ? 'Share' : 'Text it'; $('ssend').disabled = $('scopy').disabled = !u;
  }
  const openShare = () => { buzz(8); release(); $('scopy').textContent = 'Copy link'; sheet.hidden = false; if (!invite.url) { invite = { busy: true }; tx({ t: 'share' }); } paintShare(); };
  $('mshare').onclick = $('dshare').onclick = openShare; $('sshut').onclick = () => { sheet.hidden = true; };
  // The phone's own share menu only exists on https, which is how phones that came by the link are here. Phones on the Wi-Fi get a text message instead.
  $('ssend').onclick = () => { const say = 'Play BiggerBumpin with me'; if (navigator.share) navigator.share({ title: 'BiggerBumpin', text: say, url: invite.url }).catch(() => {}); else location.href = 'sms:?&body=' + encodeURIComponent(say + ' ' + invite.url); };
  $('scopy').onclick = () => {
    const t = document.createElement('textarea'); t.value = invite.url; t.readOnly = true; t.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px;user-select:text;-webkit-user-select:text'; document.body.append(t); t.focus(); t.select(); t.setSelectionRange(0, 999);
    let ok = false; try { ok = document.execCommand('copy'); } catch {} t.remove(); $('scopy').textContent = ok ? 'Copied' : 'Copy did not work';
  };
  $('mvote').onclick = () => { buzz(8); menu('callvote'); };
  $('mleave').onclick = () => { buzz(8); tx({ t: 'leave' }); };
  $('mcar').onclick = () => { drawTub(); show('make'); };

  // ---------- the menu: what the game screen can do right now, as plain buttons ----------
  let menuMsg = null, pane = ''; // pane: '' both choices, 'game' or 'map' the list of one
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const act = (text, v, cls) => { const b = el('button', cls, text); b.onclick = () => { buzz(8); menu(v); }; return b; };
  function paintMenu() {
    const m = menuMsg; if (!m || seat < 0) return;
    if (m.at === 'play' || m.at === 'hold') { if (body.dataset.s === 'menu') show('drive'); return; }
    if (body.dataset.s !== 'make') show('menu');
    if (m.at !== 'setup') pane = ''; const box = $('mbody'), top = box.scrollTop, kids = [], go = $('mgo'), set = (text, v) => { go.textContent = text || ''; go.onclick = () => { wake(); buzz(8); menu(v); }; };
    const say = (t, cls) => kids.push(el('p', cls || 'mbig', t)); set();
    const list = (l, cur, k) => { const d = el('div', 'words'); l.forEach(([id, name]) => { const b = act(name, k + ':' + id); b.setAttribute('aria-pressed', id === cur); d.append(b); }); kids.push(d); };
    $('mvote').hidden = !m.vote;
    if (m.at === 'vote') { kids.push(el('h2', 'mhead', 'Captain')); const d = el('div', 'words vote'); for (const [id, name] of m.names) { const b = act(name, 'vote:' + id); b.setAttribute('aria-pressed', id === m.mine); d.append(b); } kids.push(d); }
    else if (m.at === 'lobby') { const d = el('div', 'crew'); for (const [name, ok] of m.crew) d.append(el('p', ok ? 'ok' : '', name)); kids.push(d); set(m.ready ? 'Ready' : 'Ready up', 'ready'); }
    else if (m.at === 'sides') {
      const d = el('div', 'sidepick'); m.teams.forEach(([name, c, ink], t) => { const b = act(name, 'side:' + t); b.style.setProperty('--t', c); b.style.setProperty('--ti', ink); b.setAttribute('aria-pressed', t === m.side); d.append(b); }); kids.push(d);
      if (m.side < 0) say('Pick a team', 'mline'); else if (!m.go) say('Waiting for ' + m.wait.join(', '), 'mline'); else if (m.boss) set('Start', 'start'); else say(m.by + ' starts the game', 'mline'); if (m.boss) { const w = el('div', 'words one'); w.append(act('Change game', 'change')); kids.push(w); }
    } else if (m.at === 'setup' && m.boss) {
      const nameOf = (l, id) => (l.find(x => x[0] === id) || ['', ''])[1], pic = id => { const i = el('img'); i.src = '/maps/' + id + '.webp'; i.alt = ''; i.width = 400; i.height = 225; return i; }, open = p => () => { buzz(8); pane = p; box.scrollTop = 0; paintMenu(); };
      if (pane) {
        const map = pane === 'map', d = el('div', map ? 'mapgrid' : 'words modes'); kids.push(el('h2', 'mhead', map ? 'Map' : 'Game'));
        for (const [id, name] of map ? m.arenas : m.modes) { const b = el('button', '', map ? null : name); if (map) b.append(pic(id), el('span', '', name)); b.setAttribute('aria-pressed', id === (map ? m.arena : m.mode)); b.onclick = () => { buzz(8); menu((map ? 'arena:' : 'mode:') + id); pane = ''; box.scrollTop = 0; paintMenu(); }; d.append(b); }
        kids.push(d); go.textContent = 'Back'; go.onclick = open('');
      } else {
      const two = el('div', 'picks'), g = el('button', 'pgame'); g.append(el('span', '', 'Game'), el('b', '', nameOf(m.modes, m.mode))); g.onclick = open('game'); two.append(g);
      if (m.arenas.length) { const a = el('button', 'pmap'); a.append(pic(m.arena), el('span', '', 'Map'), el('b', '', nameOf(m.arenas, m.arena))); a.onclick = open('map'); a.disabled = m.arenas.length < 2; two.append(a); } kids.push(two);
      const steps = el('div', 'steps');
      for (const [name, k, v] of [['Cars', 'total', m.total], ['Bots', 'skill', m.skill]].concat(m.game ? [] : [['Ride', 'ride', m.ride], ['Games', 'games', m.games]], m.puck ? [['Puck', 'puck', m.puck]] : [], m.time ? [['Time', 'time', m.time]] : [], m.wins ? [['Goals', 'wins', m.wins]] : [], m.lives ? [['Lives', 'lives', m.lives]] : [], m.sides ? [['Sides', 'sides', m.sides]] : [])) {
        const d = el('div', 'mstep'), less = act('', k + ':-1'), more = act('', k + ':1'); less.setAttribute('aria-label', 'less ' + name); more.setAttribute('aria-label', 'more ' + name);
        less.innerHTML = '<svg viewBox="0 0 16 16"><path d="M10 3L5 8L10 13"/></svg>'; more.innerHTML = '<svg viewBox="0 0 16 16"><path d="M6 3L11 8L6 13"/></svg>';
        d.append(el('span', '', name), less, el('b', '', v), more); steps.append(d);
      }
      kids.push(steps); set(m.game ? 'Play ' + m.game + '/' + m.of : 'Play', 'play'); }
    } else if (m.at === 'setup') { const f = (l, id) => (l.find(x => x[0] === id) || ['', ''])[1]; say(f(m.modes, m.mode)); if (m.arenas.length) say(f(m.arenas, m.arena), 'mline'); say(m.by + ' starts the game', 'mline'); }
    else if (m.at === 'results') { if (lastPlace) say(ORD(lastPlace), 'mplace'); if (m.boss) { set(m.last ? 'Leaderboard' : 'Next game', 'next'); if (!m.last) { const d = el('div', 'words two'); d.append(act('Change game', 'change'), act('Finish', 'finish')); kids.push(d); } } }
    else if (m.at === 'board') { if (m.place) { say(ORD(m.place), 'mplace'); say(m.pts + ' points', 'mline'); } if (m.boss) { set('Play again', 'again'); const d = el('div', 'words one'); d.append(act('Change game', 'change')); kids.push(d); } }
    else if (m.at === 'paused') { say('Paused'); if (m.go) set('Resume', 'resume'); else say(m.by + ' can resume', 'mline'); if (m.boss) { const d = el('div', 'words one'); d.append(act('End game', 'quit')); kids.push(d); } }
    else if (m.at === 'next') say("You're in the next game"); else say('Use the laptop');
    if (m.tip) say(m.tip, 'mtip');
    go.classList.toggle('yes', m.at === 'lobby' && m.ready); $('menu').classList.toggle('list', m.at === 'setup' && m.boss); box.replaceChildren(...kids); box.scrollTop = top;
  }

  function paintSeat() {
    const c = SEATS[seat] || COLORS[look.tub.a], r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
    body.style.setProperty('--seat', c); body.style.setProperty('--seatInk', 1.05 / (.05 + [r, g, b].reduce((s, v, i) => s + [.2126, .7152, .0722][i] * ((v /= 255) <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), 0)) < 4 ? '#1a1613' : '#ffffff');
    $('num').textContent = num + 1; $('me').textContent = $('mme').textContent = look.name || DRIVERS[look.driver].name; $('mnum').textContent = num + 1; drawTub();
    document.querySelector('meta[name=theme-color]').content = c;
  }
  const ORD = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  let lastPlace = 0;
  function setState(m) {
    if (m.s === 'over') lastPlace = m.place | 0;
    if (m.ride) { // only street cars drift
      body.classList.toggle('nodrift', m.ride === 'bumper');
      if (m.ride === 'bumper' && out.d) { for (const t of touches.values()) if (t.kind === 'btn' && t.on === 'd') t.on = ''; out.d = 0; buttons(); flush(); } // a thumb still on the hidden button lets go
    }
    phase = ['lobby', 'play', 'over'].includes(m.s) ? m.s : phase;
    if (typeof m.color === 'string' && /^#[0-9a-f]{6}$/i.test(m.color)) { SEATS[seat] = m.color; if (Number.isInteger(m.num)) num = m.num; paintSeat(); }
    body.classList.toggle('over', phase === 'over' && m.place > 0);
    if (phase === 'over') { $('place').textContent = m.place > 0 ? ORD(m.place | 0) : ''; $('score').textContent = Number.isFinite(m.score) ? m.score : ''; if (m.place === 1) buzz([40, 60, 40, 60, 160]); }
    if (phase === 'play') { fx({ k: 'out', s: 0 }); fx({ k: 'carry', on: 0 }); setItem(null); power(null); if (body.dataset.s !== 'drive') show('drive'); }
  }
  function setItem(id) {
    const held = $('held'), item = $('item'); held.innerHTML = '';
    item.classList.toggle('has', !!id); item.classList.remove('new');
    if (!id) { held.innerHTML = '<span class="empty">Item</span>'; return item.setAttribute('aria-label', 'Item'); }
    let icon = null; try { icon = typeof TT.itemIcon === 'function' ? TT.itemIcon(id) : null; } catch {}
    if (icon instanceof Node) held.appendChild(icon);
    else if (typeof icon === 'string' && /^\s*<svg[\s>]/i.test(icon)) held.innerHTML = icon;
    else held.textContent = typeof icon === 'string' && icon ? icon : (TT.items && TT.items[id] && TT.items[id].name) || String(id).slice(0, 14);
    item.setAttribute('aria-label', held.textContent || 'Item'); void item.offsetWidth; item.classList.add('new');
  }
  // What the car is carrying that needs no button: a magnet, a shield, the bomb. It drains away and goes.
  let powerT = 0;
  function power(id, secs) {
    const e = $('power'), i = e.querySelector('i'); clearTimeout(powerT); e.className = ''; if (!id || !TT.itemIcon) return;
    e.querySelector('span').innerHTML = TT.itemIcon(id); i.style.transition = 'none'; i.style.transform = 'none'; e.className = 'on' + (id === 'bomb' ? ' bomb' : ''); void i.offsetWidth; i.style.transition = `transform ${secs}s linear`; i.style.transform = 'scaleX(0)'; powerT = setTimeout(() => power(null), secs * 1000);
  }
  // The boost button is its own gauge: it drains while the boost runs and fills up again after (same rates as TT.PHYS).
  let carry = false, goneT = 0, goneAt = 0; const fuel = $('fuel');
  function tank(on, v) { fuel.style.transition = 'none'; fuel.style.transform = `translateY(${(1 - v) * 100}%)`; void fuel.offsetHeight; fuel.style.transition = `transform ${on ? v / .135 : (1 - v) / .5}s linear`; fuel.style.transform = `translateY(${on ? 100 : 0}%)`; boost.classList.toggle('on', on); }
  function fx(m) {
    const p = Math.max(0, Math.min(40, +m.p || 0));
    if (m.k === 'hit') buzz(Math.round(18 + p * 4));
    else if (m.k === 'fall') buzz([70, 50, 140]);
    else if (m.k === 'boost') tank(!!m.on, +m.v || 0);
    else if (m.k === 'carry') { carry = !!m.on; boost.querySelector('span').textContent = carry ? 'Throw' : 'Boost'; boost.classList.toggle('throw', carry); boost.classList.toggle('wind', carry && !!m.w); } // the puck is on this car's nose
    else if (m.k === 'flare') { drift.dataset.k = +m.n || 0; if (m.n) buzz(m.n > 1 ? 26 : 14); } // the drift has stored a burst
    else if (m.k === 'out') { goneAt = performance.now() + (+m.s || 0) * 1000; clearInterval(goneT); const tick = () => { const s = Math.ceil((goneAt - performance.now()) / 1000); $('gone').textContent = s > 0 ? 'Back in ' + s : ''; if (s <= 0) clearInterval(goneT); }; goneT = setInterval(tick, 200); tick(); }
    else if (m.k === 'win') buzz([40, 60, 40, 60, 160]);
    else if (m.k === 'power') { power(m.item, +m.s || 0); if (m.item) buzz(m.item === 'bomb' ? [90, 40, 90] : [14, 40, 14]); }
    else if (m.k === 'item') { setItem(m.item || null); if (m.item) buzz([14, 40, 14]); }
  }

  // ---------- input ----------
  const out = { x: 0, z: 0, b: 0, i: 0, d: 0 }; let sent = '', lastSend = 0, pend = 0, lastPong = 0, rtt = 0;
  // Send on change, at most one message per 16 ms; anything newer than the last send goes out when the gap is up.
  function flush(force) {
    const now = performance.now(), key = out.x + ',' + out.z + ',' + out.b + ',' + out.i + ',' + out.d;
    if (!force && key === sent) return;
    if (!force && now - lastSend < 16) { if (!pend) pend = setTimeout(() => { pend = 0; flush(); }, 16 - (now - lastSend)); return; }
    if (tx({ t: 'in', x: out.x, z: out.z, b: out.b, i: out.i, d: out.d })) { sent = key; lastSend = now; }
  }
  // The line can go dead without closing, and so can the new one opened in its place: a phone may wait minutes on a connection that will never answer. So as long as nothing is heard, a fresh one is tried every few seconds, for ever.
  setInterval(() => {
    if (stop || document.hidden || !room) return;
    if (performance.now() - lastPong > (seat >= 0 ? 3000 : 5000)) { seat = -1; const old = ws; ws = null; tries = 0; open(); try { if (old) old.close(); } catch {} link(); return; }
    tx({ t: 'ping', n: performance.now() }); if (seat >= 0 && performance.now() - lastSend > 900) flush(true);
  }, 1000); // keepalive, and resend the held state

  const ring = $('ring'), knob = $('knob'), boost = $('boost'), item = $('item'), drift = $('drift'), KEYS = { b: boost, i: item, d: drift };
  const touches = new Map(); // id -> {kind:'stick'|'btn', ox, oy, x, y, on}
  let stickId = null;
  const R = () => ring.offsetWidth / 2 || 70;
  function rest() { // where the stick waits when no thumb is on it
    const portrait = innerHeight > innerWidth; ring.classList.remove('on');
    place(innerWidth * (portrait ? .25 : .22), innerHeight * (portrait ? .7 : .62), 0, 0);
  }
  function place(cx, cy, kx, ky) { ring.style.transform = `translate(${cx}px,${cy}px)`; knob.style.transform = `translate(${kx}px,${ky}px)`; }
  function moveStick(t) {
    const r = R(); let dx = t.x - t.ox, dy = t.y - t.oy, m = Math.hypot(dx, dy);
    if (m > r) { dx *= r / m; dy *= r / m; m = r; } // the pivot stays where the thumb first landed, however far it slides
    place(t.ox, t.oy, dx, dy);
    const n = m / r, DZ = .12, s = n < DZ ? 0 : Math.min(1, (n - DZ) / (1 - DZ - .04)) / (n || 1);
    out.x = Math.round(dx / r * s * 50) / 50; out.z = Math.round(dy / r * s * 50) / 50;
  }
  const menu = v => tx({ t: 'menu', v }); // the laptop decides whether it applies right now
  const centre = el => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  // whichever button's rim is closest to the finger; on the seam between Boost and Drift, both, so one thumb can boost through a drift
  function nearest(x, y) { let best = 'b', d = 1e9; const far = {}; for (const k in KEYS) { if (!KEYS[k].offsetWidth) continue; const c = centre(KEYS[k]), q = Math.hypot(x - c[0], y - c[1]) - KEYS[k].offsetWidth / 2; far[k] = q; if (q < d) { d = q; best = k; } } return best !== 'i' && Math.abs(far.b - far.d) < 26 ? 'bd' : best; }
  function buttons() {
    const now = { b: 0, i: 0, d: 0 }; touches.forEach(t => { if (t.kind === 'btn') for (const k of t.on) now[k] = 1; });
    if (Object.keys(now).some(k => now[k] && !out[k])) buzz(8);
    for (const k in KEYS) { out[k] = now[k]; KEYS[k].classList.toggle('down', !!now[k]); }
  }
  function start(id, x, y) {
    if (body.dataset.s !== 'drive' || touches.has(id)) return;
    if (x < innerWidth / 2) { if (stickId !== null) return; stickId = id; const t = { kind: 'stick', ox: x, oy: y, x, y }; touches.set(id, t); ring.classList.add('on'); moveStick(t); }
    else touches.set(id, { kind: 'btn', on: nearest(x, y) });
    buttons(); flush();
  }
  function move(id, x, y) { const t = touches.get(id); if (!t) return; if (t.kind === 'stick') { t.x = x; t.y = y; moveStick(t); } else { const o = nearest(x, y); if (o !== t.on) { t.on = o; buttons(); } } flush(); }
  function end(id) {
    const t = touches.get(id); if (!t) return; touches.delete(id);
    if (t.kind === 'stick') { stickId = null; out.x = out.z = 0; rest(); }
    buttons(); flush();
  }
  function release() { touches.clear(); stickId = null; out.x = out.z = out.b = out.i = out.d = 0; for (const k in KEYS) KEYS[k].classList.remove('down'); rest(); flush(); }

  const drive = $('drive'), opt = { passive: false };
  const isTag = e => e.target && e.target.closest && e.target.closest('#tag, #dshare'); // the seat tag: change car between matches, pause during one
  drive.addEventListener('touchstart', e => { if (isTag(e) && e.touches.length === 1) return; e.preventDefault(); for (const t of e.changedTouches) start('t' + t.identifier, t.clientX, t.clientY); }, opt);
  drive.addEventListener('touchmove', e => { if (isTag(e) && e.touches.length === 1) return; e.preventDefault(); for (const t of e.changedTouches) move('t' + t.identifier, t.clientX, t.clientY); }, opt);
  const lift = e => {
    for (const t of e.changedTouches) end('t' + t.identifier);
    // Belt and braces: any finger we track that the browser no longer lists is gone (lost events, a call, a swipe from the edge).
    const live = new Set([...e.touches].map(t => 't' + t.identifier)); [...touches.keys()].forEach(id => id[0] === 't' && !live.has(id) && end(id));
  };
  drive.addEventListener('touchend', lift, opt); drive.addEventListener('touchcancel', lift, opt);
  // Mouse, for trying it on a laptop.
  drive.addEventListener('mousedown', e => { if (isTag(e) || e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return; start('m', e.clientX, e.clientY); });
  addEventListener('mousemove', e => move('m', e.clientX, e.clientY)); addEventListener('mouseup', () => end('m'));
  // Anything that takes the phone away from the player lets go of everything.
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); else { wake(); if (!stop && (!ws || ws.readyState > 1)) { tries = 0; open(); } } });
  addEventListener('pagehide', release); addEventListener('blur', release);
  addEventListener('pageshow', e => { if (e.persisted && !stop) { tries = 0; open(); } });
  addEventListener('online', () => { if (!stop && (!ws || ws.readyState > 1)) { tries = 0; open(); } });
  addEventListener('resize', () => { if (stickId === null) rest(); });
  // No zoom, no long-press menu, no double-tap, no drag-select.
  ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick', 'selectstart', 'dragstart'].forEach(t => document.addEventListener(t, e => { if (!(e.target.tagName === 'INPUT' && t === 'selectstart')) e.preventDefault(); }, opt));
  let downY = 0; document.addEventListener('touchstart', e => { downY = e.touches[0].clientY; }, { passive: true });
  const canScroll = el => { for (; el && el !== document; el = el.parentNode) if (el.scrollTop > 0) return true; return false; };
  document.addEventListener('touchmove', e => { if (e.cancelable && e.touches[0].clientY - downY > 10 && !canScroll(e.target)) return e.preventDefault(); /* a pull down from the top reloads the page in some browsers, and the car is lost */ if (e.touches.length > 1 || !e.target.closest('.pick, #mbody, button')) e.preventDefault(); }, opt); // iOS drops a button's click if the finger's tiny wobble is prevented

  // ---------- keep the screen on ----------
  // The Wake Lock API needs https (or localhost), and the game is plain http on the local network. So: use it when it is
  // there, otherwise play a tiny silent looping video, which phones treat as "something is playing" and stay awake for.
  let lock = null;
  function wake() {
    if (navigator.wakeLock && window.isSecureContext) { if (!lock || lock.released) navigator.wakeLock.request('screen').then(l => (lock = l)).catch(() => {}); return; }
    const v = $('awake'); if (v.paused) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
  }
  addEventListener('touchend', wake, { once: true }); addEventListener('click', wake, { once: true });

  TT.pad = { get out() { return Object.assign({}, out); }, get seat() { return seat; }, get rtt() { return rtt; }, get touches() { return touches.size; } }; // for tests
  document.title = (TT.CONFIG && TT.CONFIG.name) || document.title;
  setItem(null); rest();
  if (!room) askRoom('Room code'); else { show(myTok() ? 'wait' : 'make'); open(); }
})();
