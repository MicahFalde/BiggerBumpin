// The shell: title, join, mode and arena pick, HUD, pause, results, solo season, settings.
// Every control works by mouse, keyboard (WASD+Shift, arrows+Enter, Esc, Space, Tab) and Xbox controller (TT.input.nav).
// Screens are plain HTML strings; [data-f] marks a focus stop, [data-act] what OK does, [data-lr] what left/right does.
(function () {
  const TT = window.TT, G = TT.game, PAL = TT.PAL, NAME = TT.CONFIG.name;
  const DR = TT.DRIVERS, COLORS = TT.COLORS, PATTERNS = TT.PATTERNS, FLAGS = TT.FLAGS, SEASON = TT.season;
  const ui = document.getElementById('ui'), shotEl = document.getElementById('shot'), layerEl = document.getElementById('layer'), hudEl = document.getElementById('hud'), tagsEl = document.getElementById('tags');
  const A = TT.audio || {}, au = (f, a, b) => { try { if (A[f]) return A[f](a, b); } catch (e) { /* sound must never break play */ } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const hex = n => '#' + (n >>> 0).toString(16).padStart(6, '0');
  const seatCol = i => hex(PAL.seats[i % 8]);
  const inkOn = c => { const n = parseInt(c.slice(1), 16), f = v => (v /= 255) <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, L = .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255); return 1.05 / (L + .05) < 4 ? '#1a1613' : '#ffffff'; }; // white, unless it would be hard to read
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  const SKILL = ['Easy', 'Steady', 'Sharp', 'Expert'], ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
  // Controllers go by their slot in input.js ('g0'..), never by the browser's own number: over Bluetooth the two differ.
  const pads = () => TT.input.pads(), padOn = n => pads().some(p => p.index === n);

  // ---------- little drawings ----------
  // Live 3D turntables (TT.tubPreview) for the laptop pickers. One canvas per key, kept across redraws and
  // moved into each new [data-pv] box; anything not shown after a redraw is stopped.
  const PV = {};
  const pv = (key, driver, tub) => TT.tubPreview ? `<div class="prev live" data-pv="${key}" data-d="${driver | 0}" data-t="${esc(JSON.stringify(tub || null))}"></div>` : `<div class="prev"></div>`;
  function killPv(k) {
    const p = PV[k]; delete PV[k]; if (!p) return;
    try { p.api.stop(); } catch (e) { /* already stopped */ }
  }
  function mountPv() {
    const seen = new Set();
    for (const el of ui.querySelectorAll('[data-pv]')) {
      const k = el.dataset.pv, d = +el.dataset.d, t = JSON.parse(el.dataset.t), sig = TT.ride + d + JSON.stringify(t); seen.add(k); // the ride is in it, so a swap redraws every turntable
      let p = PV[k];
      if (!p) { const cv = document.createElement('canvas'); el.appendChild(cv); try { PV[k] = p = { cv, api: TT.tubPreview(cv, d, t), sig }; } catch (e) { cv.remove(); continue; } }
      else { el.appendChild(p.cv); if (p.sig !== sig) { p.sig = sig; try { p.api.set(d, t); } catch (e) { /* keep the old look */ } } }
    }
    for (const k in PV) if (!seen.has(k)) killPv(k);
  }
  // device glyphs, drawn for this game: a phone, a controller, a key
  const GLYPH = {
    p: '<svg viewBox="0 0 24 24" class="gl"><rect x="6" y="2.5" width="12" height="19" rx="3" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="17.5" r="1.4" fill="currentColor"/></svg>',
    g: '<svg viewBox="0 0 24 24" class="gl"><path d="M6 7h12a4 4 0 0 1 4 4.5l-.6 4.2a2.6 2.6 0 0 1-4.6 1.3L15 15H9l-1.8 2a2.6 2.6 0 0 1-4.6-1.3L2 11.5A4 4 0 0 1 6 7z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M7 10v3.4M5.3 11.7h3.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="16.5" cy="11.7" r="1.4" fill="currentColor"/></svg>',
    k: '<svg viewBox="0 0 24 24" class="gl"><rect x="2" y="6" width="20" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 15h10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    b: '<svg viewBox="0 0 24 24" class="gl"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8.5 10.5h.01M15.5 10.5h.01M8.5 15c2 1.6 5 1.6 7 0" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'
  };
  const chipCol = slot => { const i = cur === 'play' && M && M.kind !== 'bg' ? M.opts.seats.findIndex(q => q.slot === slot) : -1; return i < 0 ? seatCol(slot) : slotColOfTub(i); }; // during a team match the news wears the sides' colors too
  const chip = (slot, name, col = chipCol(slot)) => `<span class="chip" style="--s:${col};--si:${inkOn(col)}"><b>${slot + 1}</b>${name != null ? `<span>${esc(name)}</span>` : ''}</span>`;
  const itemIcon = id => {
    if (!id) return '';
    if (TT.itemIcon) { try { const r = TT.itemIcon(id); if (typeof r === 'string') return r; if (r && r.outerHTML) return r.outerHTML; } catch (e) { /* text instead */ } }
    const it = TT.items[id]; return `<span class="itxt">${esc(it ? it.name : id)}</span>`;
  };

  // ---------- lobby ----------
  const ROWS = ['driver', 'a', 'b', 'p', 'f'], NAMED = 5, READY = 6; // under the rows of a card sit two buttons: Name and Ready
  const L = { slots: Array(8).fill(null), total: store.get('tt.total', 8), skill: store.get('tt.skill', 1), games: store.get('tt.games', 5), net: 0 };
  const lastRow = s => s.kind === 'g' ? NAMED : READY; // a controller readies up with Y, so its cursor stops at Name
  const slotOf = src => L.slots.findIndex(s => s && s.src === src);
  const players = () => L.slots.filter(s => s && !s.off).length;
  const unlocked = k => SEASON ? SEASON.list(k) : (k === 'c' ? COLORS : k === 'p' ? PATTERNS : FLAGS).map((_, i) => i);
  const fixLook = t => { const ok = (k, v) => { const l = unlocked(k); return l.includes(v) ? v : l[0]; }; return { a: ok('c', t.a), b: ok('c', t.b), p: ok('p', t.p), f: ok('f', t.f) }; };
  function lookFor(src, slot) {
    const saved = store.get('tt.look.' + src, null), l = unlocked('c');
    const d = saved || { driver: slot % DR.length, tub: { a: l[slot % l.length], b: l[(slot + 3) % l.length], p: slot % 2, f: 0 } };
    return { driver: d.driver % DR.length, tub: fixLook(d.tub), own: typeof d.own === 'string' && !L.slots.some(s => s && s.own === d.own) ? d.own.slice(0, 12) : '' };
  }
  function freeSlot(want) { if (want != null && !L.slots[want]) return want; const phones = new Set(Object.keys(TT.net.seats).map(Number)); let i = L.slots.findIndex((s, k) => !s && !phones.has(k)); if (i < 0) i = L.slots.findIndex(s => !s); return i; }
  function join(src) {
    const i = freeSlot(); if (i < 0) { au('sfx', 'back'); return; }
    const k = src[0], lk = lookFor(src, i);
    L.slots[i] = { src, kind: k, driver: lk.driver, tub: lk.tub, own: lk.own, name: lk.own || DR[lk.driver].name, row: k === 'k' ? READY : NAMED };
    if (cur === 'join') nameList(L.slots[i]);
    L.total = Math.max(L.total, players()); au('sfx', 'join', { n: i }); if (k === 'g') TT.input.rumble(src, .4); if (lobby()) render(); else tellPhones(); return i;
  }
  function leave(i) { const s = L.slots[i]; if (!s) return; if (s.kind === 'p') TT.net.release(+s.src.slice(1)); if (L.type === i) L.type = null; L.slots[i] = null; au('sfx', 'leave'); render(); goOn(); }
  // ---------- the captain ----------
  // One person runs the menus: the first controller to sit down, or whoever was voted in. A keyboard player, then a phone, only when nobody has a controller.
  // The laptop's own mouse, Esc and Space always work.
  const here = s => !!s && !s.off && (s.kind !== 'g' || padOn(+s.src.slice(1))), humans = () => L.slots.filter(here);
  function captain() {
    const h = humans(), now = h.find(s => s.src === L.cap); if (now && (L.voted || now.kind === 'g' || !h.some(s => s.kind === 'g'))) return now;
    const next = h.find(s => s.kind === 'g') || h.find(s => s.kind === 'k') || h[0] || null; L.voted = false; L.cap = next ? next.src : null; return next;
  }
  const isCap = src => { const c = captain(); return !c || c.src === src; };
  const mayRun = src => src === 'kb' || src === 'mouse' || isCap(src) || (src[0] === 'k' && slotOf(src) < 0) || (M && M.kind === 'season') || (layer && layer.id === 'unplug') || (cur === 'title' && slotOf(src) < 0);
  const CROWN = '<svg viewBox="0 0 24 24" class="gl crown"><path d="M3 8l4.6 3.6L12 5l4.4 6.6L21 8l-1.8 10.5H4.8z" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  const VIEW = '<svg viewBox="0 0 24 24" class="gl"><rect x="4" y="4.5" width="11" height="9" rx="1.6" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M9 17.5v.4a1.6 1.6 0 0 0 1.6 1.6h7.8a1.6 1.6 0 0 0 1.6-1.6v-5.8a1.6 1.6 0 0 0-1.6-1.6H18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'; // the controller's View button
  const capEl = document.createElement('div'); capEl.id = 'cap'; capEl.hidden = true; document.body.append(capEl); let capWas = '', V = null; // V: a vote going on
  const canVote = () => !V && humans().length > 1 && !(M && M.kind === 'season') && (['join', 'pick', 'sides', 'results', 'board'].includes(cur) && !layer || cur === 'play' && layer && layer.id === 'pause');
  function paintCap() {
    const c = captain(), on = c && !V && !(M && M.kind === 'season') && (cur === 'title' && humans().length > 1 || ['join', 'pick', 'sides', 'results', 'board'].includes(cur) || cur === 'play' && layer && layer.id === 'pause');
    const h = on ? `${CROWN}${chip(L.slots.indexOf(c), c.name)}${canVote() ? `<button type="button" tabindex="-1">${pads().length ? VIEW : ''}Vote</button>` : ''}` : ''; if (h !== capWas) { capEl.innerHTML = capWas = h; capEl.hidden = !h; }
  }
  capEl.addEventListener('click', e => { if (e.target.closest('button')) callVote(); });
  function notYou() { au('sfx', 'back'); capEl.classList.remove('nudge'); void capEl.offsetWidth; capEl.classList.add('nudge'); }
  function callVote() {
    if (!canVote()) return; const again = layer && layer.id === 'pause' ? layer : null; V = { at: {}, in: {}, left: 12, won: null, again }; humans().forEach(s => { V.at[s.src] = captain().src; });
    au('sfx', 'ok'); showVote();
  }
  function showVote() {
    openLayer({ id: 'vote', cls: 'pause vote', back: () => endVote(null), html: () => { const h = humans();
      if (V.won) return `<div class="won">${CROWN}<h2 class="big">${esc(V.won.name)}</h2></div>`;
      return `<h2 class="big">Captain</h2><div class="cands">${h.map(s => { const i = L.slots.indexOf(s); return `<div class="cand" style="--s:${seatCol(i)};--si:${inkOn(seatCol(i))}"><header><b class="num">${i + 1}</b><span class="nm">${esc(s.name)}</span></header><div class="votes">${h.filter(q => V.in[q.src] ? V.in[q.src] === s.src : q.kind !== 'p' && V.at[q.src] === s.src).map(q => { const k = L.slots.indexOf(q); return `<b class="num ${V.in[q.src] ? 'in' : ''}" style="--s:${seatCol(k)};--si:${inkOn(seatCol(k))}">${k + 1}</b>`; }).join('')}</div></div>`; }).join('')}</div>`; } });
  }
  function voteNav(src, act) {
    if (V.won) return; if (src === 'kb') { if (act === 'back') endVote(null); return; }
    const h = humans(); if (!h.some(s => s.src === src)) return; const i = h.findIndex(s => s.src === (V.at[src] || h[0].src));
    if (act === 'left' || act === 'right') { if (V.in[src]) return; V.at[src] = h[(Math.max(0, i) + (act === 'left' ? -1 : 1) + h.length) % h.length].src; au('sfx', 'move'); }
    else if (act === 'ok') { castVote(src, V.at[src] || h[0].src); return; } else if (act === 'back') { delete V.in[src]; au('sfx', 'back'); } else return;
    showVote();
  }
  function castVote(src, to) { if (!V || V.won || !humans().some(s => s.src === to)) return; V.in[src] = to; V.at[src] = to; au('sfx', 'ok'); showVote(); const h = humans(), n = h.filter(s => V.in[s.src] === to).length; if (n * 2 > h.length || h.every(s => V.in[s.src])) V.left = Math.min(V.left, .7); } // more than half for one person settles it: nobody has to wait for the rest
  function countVote() { // most votes wins; a tie leaves the captain as is, unless the captain is not in it
    const n = {}, h = humans(); for (const s of h) if (V.in[s.src]) n[V.in[s.src]] = (n[V.in[s.src]] || 0) + 1; const max = Math.max(0, ...Object.values(n)), top = h.filter(s => max && n[s.src] === max), c = captain();
    const won = !top.length || top.includes(c) ? c : top[Math.random() * top.length | 0]; if (!won) return endVote(null); L.cap = won.src; L.voted = true; V.won = won; V.left = 1.9; au('sfx', 'join', { n: L.slots.indexOf(won) }); showVote();
  }
  function endVote() { const again = V && V.again; V = null; closeLayer(); if (again) openLayer(again); else if (lobby()) { render(); goOn(); } }

  // A controller nobody has seen yet presses A anywhere but the sign-up screen: it gets a seat, and in a match a bot's car.
  function lateJoin(src) {
    if (M && M.kind === 'season' && (cur === 'play' || cur === 'results')) return false; const i = join(src); if (i == null) return true; const j = cur === 'play' ? sitIn(i) : -1, k = j >= 0 ? j : i; hello(L.slots[k]); return true;
  }
  function hello(s) { const el = document.createElement('div'); el.className = 'hello'; el.innerHTML = chip(L.slots.indexOf(s), s.name); document.body.append(el); setTimeout(() => el.remove(), 2400); }
  // Names: every card has its own letters, so several people can type at once.
  const ABC = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ' ', '<', '!'], KC = 6; // < deletes, ! is Done and two wide
  const saveLook = s => { const l = { driver: s.driver, tub: s.tub, own: s.own || '' }; store.set('tt.look.' + s.src, l); if (s.own) store.set('tt.who.' + s.own.toLowerCase(), l); };
  // Names used before are picked from a list, on any controller, and bring their car along. Newest first; the last line types a new one.
  const known = () => { const l = store.get('tt.names', []); return Array.isArray(l) ? l.filter(n => typeof n === 'string' && n) : []; };
  const remember = n => { if (n) store.set('tt.names', [n, ...known().filter(q => q.toLowerCase() !== n.toLowerCase())].slice(0, 8)); };
  function nameList(s) { const taken = L.slots.filter(q => q && q !== s).map(q => (q.name || '').toLowerCase()), list = known().filter(n => !taken.includes(n.toLowerCase())); if (!list.length) return false; s.type = { list, at: Math.max(0, list.indexOf(s.own)) }; return true; }
  // A name just taken leaves everyone else's open list.
  function relist(s) {
    for (const q of L.slots) {
      if (!q || !q.type || !q.type.list) continue; if (q !== s && q.own && q.own === s.own) { q.own = ''; q.name = DR[q.driver].name; }
      const n = q.type.list[q.type.at]; if (!nameList(q)) { q.type = null; continue; }
      if (n == null) q.type.at = q.type.list.length; else if (q.type.list.includes(n)) q.type.at = q.type.list.indexOf(n);
    }
  }
  function pickName(s) {
    const n = s.type.list[s.type.at]; if (n == null) { s.own = ''; s.type = { at: 0 }; if (s.src[0] === 'k') L.type = L.slots.indexOf(s); au('sfx', 'move'); return render(); }
    const l = store.get('tt.who.' + n.toLowerCase(), null); if (l && l.tub) { s.driver = (l.driver | 0) % DR.length; s.tub = fixLook(l.tub); } s.own = n; typeOff(s);
  }
  function typeOn(i) { const s = L.slots[i]; if (!s || s.kind === 'p') return; s.ready = false; if (!nameList(s)) { s.type = { at: 0 }; s.own = s.own || ''; } au('sfx', 'move'); render(); }
  function typeOff(s) { s.own = (s.own || '').trim(); s.name = s.own || DR[s.driver].name; s.type = null; s.row = lastRow(s); saveLook(s); remember(s.own); relist(s); if (L.type != null && L.slots[L.type] === s) L.type = null; au('sfx', 'ok'); render(); }
  function letter(s, ch) {
    if (ch === '!') return typeOff(s);
    if (ch === '<') s.own = s.own.slice(0, -1); else if (s.own.length < 12 && !(ch === ' ' && (!s.own || s.own.endsWith(' ')))) s.own += !s.own || s.own.endsWith(' ') ? ch : ch.toLowerCase();
    au('sfx', 'move'); render();
  }
  function typeNav(s, act) {
    if (s.type.list) {
      const q = s.type, m = q.list.length + 1; if (act === 'ok') return pickName(s); if (act === 'back' || act === 'start') return typeOff(s);
      if (act === 'up') q.at = (q.at + m - 1) % m; else if (act === 'down') q.at = (q.at + 1) % m; else return; au('sfx', 'move'); return render();
    }
    const k = s.type, n = ABC.length - 1; let c = k.at % KC, r = Math.floor(k.at / KC);
    if (act === 'ok') return letter(s, ABC[k.at]); if (act === 'start') return typeOff(s);
    if (act === 'back' || act === 'x') { if (act === 'back' && !s.own) return typeOff(s); return letter(s, '<'); }
    if (act === 'left') k.at = c ? k.at - 1 : Math.min(n, r * KC + KC - 1); else if (act === 'right') k.at = c === KC - 1 || k.at === n ? r * KC : k.at + 1;
    else if (act === 'up') k.at = Math.min(n, ((r + 4) % 5) * KC + c); else if (act === 'down') k.at = Math.min(n, ((r + 1) % 5) * KC + c); else return;
    au('sfx', 'move'); render();
  }
  // Everyone readies up, phones too, and nothing goes on before that. A connected controller nobody sat down with holds it as well, until the captain presses Y once more.
  const allReady = () => players() > 0 && L.slots.every(q => !q || q.ready || (q.off && party())), spare = () => pads().filter(p => slotOf(p.src) < 0).length;
  function setReady(s) {
    if (s.ready) return isCap(s.src) && allReady() ? ACT.next() : undefined; s.ready = true; s.row = lastRow(s); au('sfx', 'ok'); render();
    goOn();
  }
  const lobby = () => cur === 'join' || cur === 'sides'; // the screens before a match, where who is here can still change
  const goOn = () => setTimeout(() => { if (cur === 'join' && !layer && allReady() && !spare()) ACT.next(); }, 450);
  function seatPhone(m) {
    const src = 'p' + m.seat; let i = slotOf(src);
    if (i < 0) { i = freeSlot(m.seat); if (i < 0) return; L.slots[i] = { src, kind: 'p' }; au('sfx', 'join', { n: i }); L.total = Math.max(L.total, players()); }
    const s = L.slots[i], d = (m.driver | 0) % DR.length; Object.assign(s, { name: m.name || DR[d].name, driver: d, tub: m.tub || { a: i % COLORS.length, b: 6, p: 0, f: 0 }, off: m.on === false }); if (m.name && !DR.some(q => q.name === m.name)) remember(m.name.slice(0, 12));
    const j = sitIn(i); TT.net.toPad(m.seat, { t: 'state', s: inMatch() && j >= 0 ? 'play' : 'lobby', num: j >= 0 ? j : i, color: seatCol(j >= 0 ? j : i), score: 0, place: 0, ride: TT.ride });
    delete sent[m.seat]; tellPhones();
  }
  // Someone who joins while a match is on takes over a bot's car. Returns their slot, or -1 when there is no car for them yet.
  function sitIn(i) {
    if (!inMatch() || M.kind !== 'party') return -1;
    const me = L.slots[i], S = M.opts.seats, had = S.find(x => x.src === me.src); if (had) return had.slot;
    let k = S.findIndex(x => !x.src && x.slot === i); if (k < 0) k = S.findIndex(x => !x.src && !L.slots[x.slot]); if (k < 0) return -1;
    const s = S[k]; if (s.team != null) me.side = s.team; s.src = me.src; s.name = me.name; if (s.slot !== i) { L.slots[i] = null; L.slots[s.slot] = me; }
    const nm = M.cards[k].el.querySelector('.nm'); nm.innerHTML = `<span class="nt">${esc(s.name)}</span>`; buildTags();
    return s.slot;
  }
  function changeRow(s, row, dir) {
    const cyc = (list, v) => { const i = list.indexOf(v); return list[((i < 0 ? 0 : i) + dir + list.length) % list.length]; };
    const r = ROWS[row];
    if (r === 'driver') { s.driver = (s.driver + dir + DR.length) % DR.length; s.name = s.own || DR[s.driver].name; }
    else if (r === 'a' || r === 'b') s.tub[r] = cyc(unlocked('c'), s.tub[r]);
    else s.tub[r] = cyc(unlocked(r), s.tub[r]);
    if (s.src) saveLook(s);
    au('sfx', 'move'); render();
  }
  function partySeats(cars) {
    const out = [], used = new Set();
    L.slots.forEach((s, i) => { if (s && !s.off) { out.push({ slot: i, name: s.name, driver: s.driver, tub: s.tub, src: s.src }); used.add(s.driver); } });
    let bots = Math.max(0, (cars || Math.min(8, L.total)) - out.length), d = 0;
    for (let i = 0; i < 8 && bots > 0; i++) if (!L.slots[i] || L.slots[i].off) {
      while (used.has(d % DR.length) && used.size < DR.length) d++; const old = party() && P.rows[i], same = old && DR[old.driver] && old.name === DR[old.driver].name && !out.some(x => x.driver === old.driver); // a bot stays itself for the whole party
      const dv = same ? old.driver : d % DR.length; used.add(dv); if (!same) d++;
      const l = unlocked('c'); out.push({ slot: i, name: DR[dv].name, driver: dv, bot: L.skill, tub: { a: l[(i + 2) % l.length], b: l[(i + 4) % l.length], p: i % PATTERNS.length, f: i % FLAGS.length } }); bots--;
    }
    return out.sort((a, b) => a.slot - b.slot);
  }

  // ---------- a party: a set number of games, points for every place, then the leaderboard ----------
  const POINTS = SEASON.points; let P = null; // {of, i: games played, done, rows: {slot: {slot, name, driver, tub, pts, wins}}}
  const party = () => (P && !P.done ? P : null);
  const keep = () => { try { sessionStorage.setItem('tt.party', JSON.stringify({ P, slots: L.slots.map(s => (s && s.kind !== 'p' ? s : null)) })); } catch (e) { /* private window: a refresh starts over */ } };
  function scoreParty(rank, pl) {
    const gained = {}; P.i++;
    for (const r of rank) {
      const s = M.opts.seats[r.id], e = P.rows[s.slot] || (P.rows[s.slot] = { slot: s.slot, pts: 0, wins: 0 });
      gained[r.id] = POINTS[pl[r.id]] || 0; Object.assign(e, { name: s.name, driver: s.driver, tub: s.tub }); e.pts += gained[r.id]; if (pl[r.id] === 0) e.wins++;
    }
    keep(); return { gained, table: standings() };
  }
  function standings() {
    const t = Object.values(P ? P.rows : {}).sort((a, b) => b.pts - a.pts || b.wins - a.wins || a.slot - b.slot);
    t.forEach((e, i) => { const q = t[i - 1]; e.place = q && q.pts === e.pts && q.wins === e.wins ? q.place : i; }); return t;
  }

  // ---------- matches ----------
  let M = null; // {kind:'bg'|'party'|'season', opts, prev:[], cards:[], ...}
  const inMatch = () => M && M.kind !== 'bg' && !M.done;
  const modeList = () => Object.values(TT.modes);
  const fits = (m, a) => TT.fits ? TT.fits(m, a) : (!m.arenas || m.arenas.includes(a.id));
  const maps = () => { const l = Object.values(TT.arenas); return [...l.filter(a => a.odd), ...l.filter(a => !a.odd)]; }; // the odd shapes come first
  const arenasFor = m => maps().filter(a => !m || fits(m, a));
  const TEAM = () => (TT.TEAM || [0xe4572e, 0x2a7de1]).map(hex), TEAMN = ['Coral', 'Blue'];
  const pick = store.get('tt.pick', {});
  pick.ride = pick.ride === 'bumper' ? 'bumper' : 'cars';
  // A mode with a home map is offered there; leaving it goes back to the map picked by hand.
  function pickMode(id) { pick.mix = id === 'mix'; if (pick.mix) return store.set('tt.pick', pick); const m = TT.modes[id], fits = a => a && arenasFor(m).some(x => x.id === a); if (!pick.mine && !TT.modes[pick.mode].home) pick.mine = pick.arena; pick.mode = id; if (fits(m.home)) pick.arena = m.home; else if (fits(pick.mine)) pick.arena = pick.mine; fixPick(); store.set('tt.pick', pick); }
  function pickArena(id) { pick.any = id === 'any'; if (pick.any) return store.set('tt.pick', pick); pick.arena = id; if (!TT.modes[pick.mode].home) pick.mine = id; store.set('tt.pick', pick); }
  function fixPick() {
    if (!TT.modes[pick.mode]) pick.mode = (TT.modes.overboard ? 'overboard' : Object.keys(TT.modes)[0]);
    const ok = arenasFor(TT.modes[pick.mode]); if (!ok.some(a => a.id === pick.arena)) pick.arena = ok[0] && ok[0].id;
  }
  fixPick();
  TT.setRide(pick.ride); // the engine's cars, physics and name lists follow the saved pick from the first frame on
  // Any map: one that has not been on for a while. The last dozen are remembered.
  const lately = []; function anyArena(m) { const ok = arenasFor(m), fresh = ok.filter(a => !lately.includes(a.id)), l = fresh.length ? fresh : ok, a = l[Math.random() * l.length | 0].id; return a; }
  const played = id => { lately.push(id); if (lately.length > 12) lately.shift(); }, mapPicked = () => (pick.any ? 'any' : pick.arena);
  // Mix: every game of the party is a different one, each on a map that has not been on lately.
  function mixNext() {
    let left = modeList().filter(m => !P.seen.includes(m.id)); if (!left.length) { P.seen = P.seen.slice(-1); left = modeList().filter(m => !P.seen.includes(m.id)); }
    const any = l => l[Math.random() * l.length | 0], m = any(left); P.seen.push(m.id);
    return { mode: m.id, arena: m.home && arenasFor(m).some(a => a.id === m.home) ? m.home : anyArena(m), teams: !!m.either && Math.random() < .5 };
  }
  const bgPick = () => pick.mix ? startBg() : startBg(pick.mode, pick.arena);
  // Timed games: half a minute to ten, remembered for each game. Left alone, a game keeps its own time and its own finish line.
  const OFF = 9999, scored = id => ['hockey', 'ball', 'flag'].includes(id), mins = s => s === Infinity ? 'Off' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, timeOf = id => { const t = pick.times && +pick.times[id]; if (t === OFF && scored(id)) return Infinity; return t >= 30 && t <= 600 && t % 30 === 0 ? t : TT.modes[id].time; };
  // Goals that end the match, in the games with goals. A time of your own drops the usual finish line, unless you pick one; with the clock off there always is one.
  const GOALS = [0, 1, 3, 5, 7, 10, 15, 20], winOf = id => { const v = pick.wins && pick.wins[id], t = timeOf(id); return GOALS.includes(v) && (v || t !== Infinity) ? v : t === Infinity ? 10 : t !== TT.modes[id].time ? 0 : TT.modes[id].win || 0; }, goalsText = id => winOf(id) ? String(winOf(id)) : 'Off';
  // Only a deck with more than one splash has a number to pick; a one-life game keeps its own and shows no row.
  const livesOf = id => { const v = pick.lives && +pick.lives[id]; return v >= 1 && v <= 5 ? v : TT.modes[id].lives; };
  const sides = id => !!(TT.modes[id].either && pick.teams); // Solo or Teams, for the modes that can be played either way
  function startBg(mode, arena) {
    const ms = modeList(); if (!ms.length) return;
    const m = mode ? TT.modes[mode] : ms[Math.random() * ms.length | 0], ar = arena || (a => a[Math.random() * a.length | 0].id)(arenasFor(m));
    const seats = Array.from({ length: 8 }, (_, i) => ({ slot: i, name: DR[i % DR.length].name, driver: i % DR.length, bot: i % 3, tub: { a: i % COLORS.length, b: (i + 5) % COLORS.length, p: i % PATTERNS.length, f: (i + 1) % FLAGS.length } }));
    run('bg', { mode: m.id, arena: ar, seats, teams: sides(m.id) });
  }
  let musicN = 0;
  function run(kind, opts) {
    opts.ride = pick.ride === 'bumper' ? 'bumper' : 'cars'; if (kind === 'bg') opts.catch = opts.mode === 'hockey' && !pick.mix && !!pick.catch;
    try { G.start(opts); } catch (e) { console.warn(e); return false; }
    M = { kind, opts, prev: opts.seats.map(() => ({})), feed: [], t0: performance.now(), count: 0 };
    G.paused = false; if (kind !== 'bg') G.view.leave(0, null); tagsEl.innerHTML = ''; hudEl.hidden = kind === 'bg'; if (kind === 'bg') TT.talk.stop(); else TT.talk.begin(G.w);
    if (kind !== 'bg') {
      buildHud(); buildTags(); musicN++;
      au('music', ['match1', 'match2', 'match3'][musicN % 3]);
      opts.seats.forEach((s, i) => { if (s.src && s.src[0] === 'p') TT.net.toPad(+s.src.slice(1), { t: 'state', s: 'play', num: s.slot, color: markOfTub(i), score: 0, place: 0, ride: TT.ride }); });
    }
    return true;
  }
  // Everyone on a side drives the same color, so each person gets a color of their own that no side wears: on the big tag over the car, round the score card, and on the phone in their hand.
  const MARKS = ['#ffd23f', '#3ecf6b', '#ff7ac8', '#ffffff', '#a06bff', '#3fe0e0', '#c98a4a', '#1c1c22'];
  const markOfTub = i => { const w = G.w, q = M.opts.seats; return w && w.mode.teams && q[i].src ? MARKS[q.slice(0, i).filter(s => s.src).length % 8] : slotColOfTub(i); };
  const slotColOfTub = i => { const w = G.w; return w && w.mode.teams ? TEAM()[w.tubs[i].team] : seatCol(M.opts.seats[i].slot); }; // with sides, a car's number wears its side's color, like the car
  const nameOfTub = i => M.opts.seats[i].name;
  function gotTag(i, what) { const el = tagsEl.children[i], s = el && el.querySelector('span'); if (!s) return; s.textContent = what + '!'; clearTimeout(el.back); el.back = setTimeout(() => { s.textContent = nameOfTub(i); }, 1500); } // what a car just picked up, said on its own tag

  G.on((e, w) => {
    if (!M || w !== G.w) return;
    if (M.kind === 'bg') { if (e.t === 'over') setTimeout(() => { if (M && M.kind === 'bg' && G.w === w) cur === 'pick' ? bgPick() : cur === 'sides' && T ? startBg(T.mode, T.arena) : startBg(); }, 2500); return; }
    au('event', e, w); TT.talk.event(e, w);
    const S = M.opts.seats, src = i => (S[i] && S[i].src) || null, pad = i => { const s = src(i); return s && s[0] === 'p' ? +s.slice(1) : -1; };
    const fx = (i, m) => { const p = pad(i); if (p >= 0) TT.net.toPad(p, Object.assign({ t: 'fx' }, m)); }, rum = (i, v) => { const s = src(i); if (s) TT.input.rumble(s, Math.min(1, v)); };
    const side = i => Math.max(-1, Math.min(1, w.tubs[i].x / (22 * TT.ROOM))) * .6;
    if (e.t === 'flare') { fx(e.id, { k: 'flare', n: e.k }); rum(e.id, .12 * e.k); if (src(e.id)) au('sfx', 'flare', { k: e.k, pan: side(e.id) }); }
    if (e.t === 'turbo') { rum(e.id, .3); au('sfx', 'turbo', { k: e.k, pan: side(e.id) }); }
    if (e.t === 'drift' && !e.on) fx(e.id, { k: 'flare', n: 0 });
    if (e.t === 'hit') { for (const i of [e.a, e.b]) { fx(i, { k: 'hit', p: Math.round(e.power * 10) / 10 }); rum(i, e.power / 20); } }
    else if (e.t === 'grab') rum(e.id, .3);
    else if (e.t === 'steal') { rum(e.id, .7); if (e.by >= 0) gotTag(e.by, 'Stolen'); }
    else if (e.t === 'slam') rum(e.id, e.power / (e.heavy ? 36 : 60)); // a magnet's puck landing on its own car
    else if (e.t === 'wall') rum(e.id, e.power / 40);
    else if (e.t === 'fall') { fx(e.id, { k: 'fall' }); rum(e.id, .45); }
    else if (e.t === 'get' || e.t === 'use') { fx(e.id, { k: 'item', item: e.item }); if (e.t === 'get') { rum(e.id, .15); gotTag(e.id, TT.items[e.item].name); } }
    else if (e.t === 'ko') { koFeed(e.by, e.id); if (e.by >= 0) rum(e.by, .35); }
    else if (e.t === 'wreck') { koFeed(e.by, e.id, 'wrecked'); fx(e.id, { k: 'fall' }); if (w.tubs[e.id].state === 'wait') fx(e.id, { k: 'out', s: Math.ceil(w.tubs[e.id].wait) }); rum(e.id, .9); if (e.by >= 0) rum(e.by, .4); }
    else if (e.t === 'hurt') { if (e.n > 9) rum(e.id, Math.min(.8, e.n / 40)); }
    else if (e.t === 'sawHit') { fx(e.id, { k: 'fall' }); rum(e.id, .8); }
    else if (e.t === 'bomb' || e.t === 'pass') { const b = w.m.bombs.find(q => q.id === e.id); fx(e.id, { k: 'power', item: 'bomb', s: b ? b.t : 0 }); rum(e.id, .6); if (e.from != null) fx(e.from, { k: 'power', item: null }); }
    else if (e.t === 'boom') { koFeed(-1, e.id, 'out'); fx(e.id, { k: 'fall' }); fx(e.id, { k: 'power', item: null }); rum(e.id, 1); }
    else if (e.t === 'rust') { koFeed(e.by, e.id, 'rusty'); fx(e.id, { k: 'fall' }); rum(e.id, .6); }
    else if (e.t === 'caught') { feed(e.id, 'stuck in paint'); rum(e.id, .8); }
    else if (e.t === 'towed') { koFeed(-1, e.id, 'towed'); fx(e.id, { k: 'fall' }); rum(e.id, .9); }
    else if (e.t === 'puff') { feed(e.id, 'puffs up'); rum(e.id, .7); }
    else if (e.t === 'bowl') rum(e.to, .5);
    else if (e.t === 'cut') { rum(e.by, .3); rum(e.id, .4); if (e.n > 2) koFeed(e.by, e.id, `lost ${e.n} ducklings`, true); }
    else if (e.t === 'grab') { feed(e.id, 'has the flag'); rum(e.id, .3); }
    else if (e.t === 'crown') rum(e.id, .3);
    else if (e.t === 'spill') { if (e.by != null) rum(e.id, .4); }
    else if (e.t === 'powersOff') w.tubs.forEach(t => fx(t.id, { k: 'power', item: null })); // the icon on the phones goes too
    else if (e.t === 'power') { fx(e.id, { k: 'power', item: e.gives, s: e.gives === 'heavy' ? 1.4 : TT.ITEM[e.gives].time }); rum(e.id, .25); gotTag(e.id, { magnet: 'Magnet', shield: 'Shield', heavy: 'Heavy' }[e.gives]); }
    else if (e.t === 'go') banner('Go', null, .8);
    else if (e.t === 'roundEnd') { const wi = (e.winners || [])[0]; const nm = 'Round ' + w.round; if (w.mode.teams && wi != null) banner(TEAMN[w.tubs[wi].team], TEAM()[w.tubs[wi].team], 2.4, nm); else if ((e.winners || []).length === 1) banner(nameOfTub(wi), slotColOfTub(wi), 2.4, nm); else banner(nm + ' over', null, 2.4); }
    else if (e.t === 'goal') { const by = e.by != null && e.by >= 0 ? e.by : null; banner(e.own ? 'Own goal' : w.mode.id === 'flag' ? 'Captured' : 'Goal', e.team != null && w.mode.teams ? TEAM()[e.team] : by != null ? slotColOfTub(by) : null, 1.6, by != null && !e.own ? nameOfTub(by) : null); }
    else if (e.t === 'sudden') banner(`Next ${{ hockey: 'goal', ball: 'goal', flag: 'flag', wreck: 'wreck' }[w.mode.id] || 'point'} wins`, null, 2.2);
    else if (e.t === 'over') matchOver(w, e.ranking || w.result || []);
  });
  function placesOf(rank) { const out = {}; let p = 0; rank.forEach((r, i) => { if (i === 0 || r.value !== rank[i - 1].value) p = i; out[r.id] = p; }); return out; }
  function matchOver(w, rank) {
    const pl = placesOf(rank), S = M.opts.seats; M.done = true; M.rank = rank; M.places = pl;
    const top = rank.filter(r => pl[r.id] === 0).map(r => r.id);
    const tw = w.mode.teams && top.length ? w.tubs[top[0]].team : -1;
    if (top.some(i => w.tubs[i].team !== w.tubs[top[0]].team)) banner('Draw', null, 2.6); else if (tw >= 0 && w.mode.teams) banner(TEAMN[tw] || 'Team', TEAM()[tw], 2.6, 'Wins'); else banner(nameOfTub(top[0]), slotColOfTub(top[0]), 2.6, 'Wins');
    S.forEach((s, i) => {
      if (!s.src) return; if (pl[i] === 0) TT.input.rumble(s.src, .7);
      if (s.src[0] === 'p') { const p = +s.src.slice(1); if (pl[i] === 0) TT.net.toPad(p, { t: 'fx', k: 'win' }); TT.net.toPad(p, { t: 'state', s: 'over', score: hudVal(w, w.tubs[i]), place: pl[i] + 1, num: s.slot, color: seatCol(s.slot), ride: TT.ride }); }
    });
    if (M.kind === 'season') M.season = SEASON.record(rank); else if (P) M.set = scoreParty(rank, pl);
    setTimeout(() => { if (M && M.done && cur === 'play') go('results'); }, 2800);
  }
  const hudVal = (w, t) => { try { const v = w.mode.hud && !(w.mode.teams && w.m.goals) ? w.mode.hud(w, t) : t.score; return v === '' && w.phase === 'over' ? t.score : v; } catch (e) { return t.score; } };
  const teamGoals = w => (w.mode.teams && w.m && Array.isArray(w.m.goals) ? w.m.goals : null);

  let tipNow = ''; const hint = m => (m = m.id === 'hockey' && (cur === 'sides' ? T && T.catch : G.w && G.w.catch) ? Object.assign({}, m, { id: 'catch' }) : m, tipNow = TT.tip(m, TT.ride === 'bumper')) && `<p class="tip">${esc(tipNow)}</p>`; // a new one each time a screen opens; the phones show the same

  // ---------- HUD ----------
  function buildHud() {
    const w = G.w, S = M.opts.seats, max = w.mode.max | 0, lives = Math.min(9, w.mode.lives | 0), ten = w.mode.hp || w.mode.charge;
    hudEl.innerHTML = `<div class="hclock">${teamGoals(w) ? `<b class="tg" style="--t:${TEAM()[0]}">0</b>` : ''}<b class="clock"></b>${teamGoals(w) ? `<b class="tg" style="--t:${TEAM()[1]}">0</b>` : ''}<span class="rnd"></span></div><div class="feed"></div><div class="ban"></div><div class="aim"><b class="big">${esc(w.mode.name)}</b><span>${esc(w.mode.goal || '')}</span>${hint(w.mode)}</div>
      <div class="cards">${w.tubs.map((t, i) => `<div class="pc${ten ? ' ten' : ''}" data-i="${i}" style="--s:${slotColOfTub(i)};--si:${inkOn(slotColOfTub(i))}${w.mode.teams ? `;--t:${TEAM()[t.team] || 'transparent'}` : ''}">
        <b class="num">${S[i].slot + 1}</b><span class="nm"><span class="nt">${esc(S[i].name)}</span>${S[i].src ? '' : GLYPH.b}</span>
        <span class="sc">${max && max <= 7 ? `<span class="pips">${'<i></i>'.repeat(max)}</span>` : '<b>0</b>'}${lives ? `<span class="lv">${'<i></i>'.repeat(lives)}</span>` : ''}</span>
        <span class="it"></span>${ten ? `<span class="nt10 ${w.mode.hp ? 'hp' : 'chg'}">${'<i></i>'.repeat(10)}</span>` : ''}<span class="bst"><i></i></span></div>`).join('')}</div>`;
    M.cards = [...hudEl.querySelectorAll('.pc')].map(el => ({ el, sc: el.querySelector('.sc b'), pips: [...el.querySelectorAll('.pips i')], lv: [...el.querySelectorAll('.lv i')], l: -1, ten: el.querySelector('.nt10'), n: -1, mark: '', it: el.querySelector('.it'), bst: el.querySelector('.bst i'), v: null, item: undefined, b: -1, st: '' }));
    M.aim = hudEl.querySelector('.aim'); M.clock = hudEl.querySelector('.clock'); M.rnd = hudEl.querySelector('.rnd'); M.big = hudEl.querySelector('.ban'); M.feedEl = hudEl.querySelector('.feed'); M.tg = [...hudEl.querySelectorAll('.tg')]; M.tgv = [];
    if (w.mode.teams) hudEl.querySelector('.cards').classList.add('teams');
  }
  function buildTags() {
    tagsEl.innerHTML = M.opts.seats.map((s, i) => `<div class="tag${s.src ? ' me' : ''}" style="--s:${markOfTub(i)};--si:${inkOn(markOfTub(i))}"><b>${s.slot + 1}</b><span>${esc(s.name)}</span></div>`).join('');
    M.tags = [...tagsEl.children]; if (G.w && G.w.mode.teams) M.cards.forEach((c, i) => { c.el.style.boxShadow = M.opts.seats[i] && M.opts.seats[i].src ? `0 0 0 .28rem ${markOfTub(i)}` : ''; });
  }
  function banner(text, col, secs, sub) {
    if (!M || !M.big) return;
    M.big.innerHTML = `${sub ? `<span class="sub">${esc(sub)}</span>` : ''}<b style="${col ? `color:${col};--o:${inkOn(col) === '#ffffff' ? '#173a40' : '#173a40'}` : ''}">${esc(text)}</b>`;
    M.big.className = 'ban show' + (still.matches ? '' : ' pop'); clearTimeout(M.bigT); M.bigT = setTimeout(() => { if (M && M.big) M.big.className = 'ban'; }, secs * 1000);
  }
  function feed(id, text) { koFeed(-1, id, text, true); }
  function koFeed(by, id, text, calm) {
    if (!M.feedEl) return; const el = document.createElement('div'); el.className = 'ko';
    el.innerHTML = (by >= 0 ? chip(M.opts.seats[by].slot, M.opts.seats[by].name) + '<svg viewBox="0 0 24 24" class="gl hitgl"><path d="M3 12h12M11 6l6 6-6 6" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 5v14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>' : '') + chip(M.opts.seats[id].slot, M.opts.seats[id].name) + `<span class="splash">${esc(text || 'overboard')}</span>`;
    M.feedEl.prepend(el); while (M.feedEl.children.length > 4) M.feedEl.lastChild.remove();
    setTimeout(() => el.remove(), 3600);
    const c = M.cards && M.cards[id]; if (c && !still.matches && !calm) { c.el.classList.remove('flash'); void c.el.offsetWidth; c.el.classList.add('flash'); }
  }
  const fmt = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function tickHud(dt) {
    const w = G.w; if (!w || !M || M.kind === 'bg' || !M.cards) return;
    const left = w.m && typeof w.m.left === 'number' ? w.m.left : null, max = w.mode.max | 0;
    const ct = left != null && left !== Infinity ? fmt(left) : '';
    if (M.clock.textContent !== ct) M.clock.textContent = ct;
    M.clock.classList.toggle('late', left != null && left <= 10);
    const gl = teamGoals(w); if (gl) M.tg.forEach((el, k) => { if (M.tgv[k] !== gl[k]) { M.tgv[k] = gl[k]; el.textContent = gl[k]; } });
    if (gl && w.m.sudden && M.clock.textContent !== '0:00') M.clock.textContent = '0:00';
    const rt = max || w.round > 1 ? 'Round ' + w.round + (w.mode.rounds >= w.round ? '/' + w.mode.rounds : '') : ''; if (M.rnd.textContent !== rt) M.rnd.textContent = rt;
    if (M.aim && (w.phase !== 'count' || w.round > 1)) { M.aim.remove(); M.aim = null; }
    if (w.phase === 'count') { const n = Math.ceil(w.phaseT); if (n !== M.count && n <= 3 && n > 0) { M.count = n; banner(String(n), null, .9); au('sfx', 'count', { n }); } } else M.count = 0;
    au('urgency', left != null ? Math.max(0, Math.min(1, 1 - left / 30)) : (max && w.tubs.some(t => hudVal(w, t) >= max - 1) ? .5 : 0));
    w.tubs.forEach((t, i) => {
      const c = M.cards[i], v = hudVal(w, t);
      if (c.v !== v) { c.v = v; if (c.sc) { c.sc.textContent = v; c.sc.dataset.n = Math.min(6, String(v).length); } c.pips.forEach((p, k) => p.classList.toggle('on', k < v)); }
      if (c.lv.length && c.l !== t.lives) { c.l = t.lives; c.lv.forEach((p, k) => p.classList.toggle('on', k < t.lives)); }
      if (c.ten) { const n = Math.max(0, Math.ceil(w.mode.hp ? t.hp / w.mode.hp * 10 : t.charge / w.mode.charge * 10)); if (c.n !== n) { c.n = n; [...c.ten.children].forEach((p, k) => p.classList.toggle('on', k < n)); c.ten.dataset.v = n > 6 ? 'ok' : n > 3 ? 'mid' : 'low'; } }
      const mk = w.phase === 'over' ? '' : w.mode.id === 'fuse' && v !== '' ? 'bomb' : t.rust ? 'rusty' : w.mode.id === 'hill' && !w.mode.teams && w.m.king === t.id || w.mode.id === 'own' && w.m.own === t.id || w.m.big === t.id ? 'has' : ''; if (c.mark !== mk) { if (c.mark) c.el.classList.remove(c.mark); if (mk) c.el.classList.add(mk); c.mark = mk; }
      if (c.item !== t.item) { c.item = t.item; c.it.innerHTML = itemIcon(t.item); }
      const b = Math.round(t.boost * 40) / 40; if (c.b !== b) { c.b = b; c.bst.style.transform = `scaleX(${b})`; }
      const st = t.state === 'out' ? 'out' : t.state === 'drive' ? '' : 'away'; const gone = t.state === 'wait' && t.wait > 2.5 || c.gone && t.state === 'wait' ? Math.ceil(t.wait) : 0; if (c.gone !== gone) { const p = M.opts.seats[i].src; if (c.gone && !gone && p && p[0] === 'p') TT.net.toPad(+p.slice(1), { t: 'fx', k: 'out', s: 0 }); c.gone = gone; if (gone) c.el.dataset.gone = gone; else delete c.el.dataset.gone; } // seconds until a wrecked car is back
      if (c.st !== st) { c.st = st; c.el.classList.toggle('away', st === 'away'); c.el.classList.toggle('out', st === 'out'); }
      const pv = M.prev[i]; pv.bt = (pv.bt || 0) + dt; // whirr and spark crackle while the pole sparks: on boost start, then every .7 s
      if (t.boosting && (!pv.boost || pv.bt > .7)) { pv.bt = 0; au('sfx', 'boost', { pan: Math.max(-1, Math.min(1, t.x / (22 * TT.ROOM))) * .6, power: (M.opts.seats[i].src ? 1 : .5) * (pv.boost ? .6 : 1) }); }
      const sc = M.opts.seats[i].src; if (sc && sc[0] === 'p' && (pv.boost !== t.boosting || (pv.gt = (pv.gt || 0) + dt) > 1)) { pv.gt = 0; TT.net.toPad(+sc.slice(1), { t: 'fx', k: 'boost', on: t.boosting ? 1 : 0, v: Math.round(t.boost * 100) / 100 }); } // the phone's button drains and fills with it
      if (sc && sc[0] === 'p' && (!!pv.carry !== !!t.carry || !!pv.wind !== !!t.winding)) TT.net.toPad(+sc.slice(1), { t: 'fx', k: 'carry', on: t.carry ? 1 : 0, w: t.winding ? 1 : 0 }); pv.carry = !!t.carry; pv.wind = !!t.winding; // its boost button turns into Throw
      pv.boost = t.boosting;
      const slip = t.state === 'drive' && t.y < .1 ? Math.abs(-t.vx * Math.sin(t.a) + t.vz * Math.cos(t.a)) : 0; pv.sk = (pv.sk || 0) - dt; if (t.drift && slip > 4 && pv.sk <= 0) { pv.sk = .2; au('sfx', 'skid', { pan: Math.max(-1, Math.min(1, t.x / (22 * TT.ROOM))) * .6, power: Math.min(1, slip / 12) }); }
      const tag = M.tags[i]; if (tag) {
        if (tag.lost !== !!t.lost) { tag.lost = !!t.lost; tag.classList.toggle('lost', tag.lost); tag.dataset.lost = sc && sc[0] === 'p' ? 'phone lost' : 'controller lost'; } // a bot is driving for them: say so, or they think the game lost their car
        const on = t.state === 'drive' && w.phase !== 'over';
        if (on) { const p = G.view.project(t.x, t.y + (w.mode.hp || w.mode.charge ? 4.05 : c.mark === 'bomb' ? 4.1 : c.mark === 'has' && w.mode.id === 'hill' ? 3.8 : c.mark === 'has' && w.mode.id === 'puffer' ? 5.35 : 2.3), t.z); tag.style.transform = `translate(${p.x | 0}px,${p.y | 0}px) translate(-50%,-100%)`; }
        if (tag.hidden === on) tag.hidden = !on;
      }
    });
    // controllers that vanish mid-match pause the game and say which seat
    if (!M.done && !layer) for (const s of M.opts.seats) if (s.src && s.src[0] === 'g' && !padOn(+s.src.slice(1))) { unplugged(s); break; }
  }

  // ---------- focus and navigation ----------
  let cur = null, layer = null, focusEl = null, lastSrc = null;
  const focusMem = {};
  const root = () => (layer ? layerEl : ui), spot = () => (layer ? 'layer:' + layer.id : cur === 'pick' ? 'pick:' + stage : cur);
  function stops() { return [...root().querySelectorAll('[data-f]')].filter(el => !el.disabled && el.offsetParent !== null); }
  function setFocus(el, quiet) { // the highlight only: nothing is chosen until it is clicked or confirmed
    if (focusEl === el) return; if (focusEl) focusEl.classList.remove('f'); focusEl = el || null;
    if (!el) return; el.classList.add('f'); focusMem[spot()] = el.dataset.f;
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (!layer && SCR[cur] && SCR[cur].look) SCR[cur].look(el);
    if (!quiet) au('sfx', 'move');
  }
  function restoreFocus() {
    const k = focusMem[spot()], list = stops(); focusEl = null; if (cur === 'sides' && !layer) return; // everybody has their own bar there
    let el = (k && !(cur === 'pick' && !layer && focusEl === null && fresh()) && list.find(e => e.dataset.f === k)) || root().querySelector('[data-first]') || list[0];
    setFocus(el, true);
  }
  // The lists are longer than the screen. They show whole rows only, keep their place when the screen is redrawn, and start at what is chosen.
  let listAt = {}; const fresh = () => stage !== 'opts' && listAt[stage] == null, hiddenIn = el => { const l = el.closest('.modes, .arenas'); if (!l || l.contains(focusEl)) return false; const a = l.getBoundingClientRect(), b = el.getBoundingClientRect(); return b.bottom > a.bottom + 4 || b.top < a.top - 4; };
  function fitMaps() {
    const l = cur === 'pick' && ui.querySelector('.modes, .arenas'), one = l && l.querySelector('.sign'); if (!one) return; l.style.height = ''; const st = getComputedStyle(l), gap = parseFloat(st.rowGap) || 0, row = one.getBoundingClientRect().height + gap, pad = parseFloat(st.paddingTop) + parseFloat(st.paddingBottom), rows = Math.max(1, Math.floor((l.clientHeight - pad + gap + 1) / row)); if (rows < l.children.length) l.style.height = rows * row - gap + pad + 'px';
    const k = stage; if (listAt[k] == null) { const s = l.querySelector('.sel'); l.scrollTop = s ? Math.max(0, s.offsetTop - one.offsetTop - Math.floor(rows / 2) * row) : 0; } else l.scrollTop = listAt[k]; l.onscroll = () => { listAt[k] = l.scrollTop; };
  }
  addEventListener('resize', () => { if (cur === 'pick') fitMaps(); });
  function move(dir) {
    mouseMoved = false; // someone is steering with keys, a pad or a phone: a mouse lying under the redrawn buttons must not take over
    const list = stops(); if (!list.length) return;
    if (!focusEl || !list.includes(focusEl)) { setFocus(list[0]); return; }
    const r = focusEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let best = null, bs = 1e9; const pane = dir === 'up' || dir === 'down' ? focusEl.closest('.pane') : null; // up and down stay in their own panel, left and right cross over
    for (const el of list) {
      if (el === focusEl || pane && !pane.contains(el) || hiddenIn(el)) continue; const q = el.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2;
      const along = dir === 'right' ? q.left - r.right + 1 : dir === 'left' ? r.left - q.right + 1 : dir === 'down' ? q.top - r.bottom + 1 : r.top - q.bottom + 1;
      const dAlong = dir === 'right' ? x - cx : dir === 'left' ? cx - x : dir === 'down' ? y - cy : cy - y;
      if (dAlong <= 4 || along < -(dir === 'left' || dir === 'right' ? Math.min(r.width, q.width) : Math.min(r.height, q.height)) / 2) continue;
      const lap = dir === 'left' || dir === 'right' ? Math.max(0, Math.max(r.top, q.top) - Math.min(r.bottom, q.bottom)) : Math.max(0, Math.max(r.left, q.left) - Math.min(r.right, q.right));
      const s = Math.max(0, along) + lap * 3 + (dir === 'left' || dir === 'right' ? Math.abs(y - cy) : Math.abs(x - cx)) * .3;
      if (s < bs) { bs = s; best = el; }
    }
    // Coming into a row of choices lands on the one already chosen, so passing through never changes it.
    const row = best && best.closest('.row, .modes, .arenas'), sel = row && row !== focusEl.closest('.row, .modes, .arenas') && row.querySelector('.sel'); if (sel && list.includes(sel)) best = sel;
    // Left and right change a stepper's value, so on the bottom row Down walks along it instead: every control there is reachable without changing anything.
    if (cur === 'pick' && !layer) { if (dir === 'right' && focusEl.closest('.modes, .arenas')) return activate(focusEl); if (dir === 'left') return stage === 'game' ? undefined : back(); if (!best && dir === 'up') best = [...ui.querySelectorAll('.crumb')].filter(e => e !== focusEl).pop(); }
    const end = !best && dir === 'down' && focusEl.closest('.end'); if (end) { const q = list.filter(e => end.contains(e)); best = q[(q.indexOf(focusEl) + 1) % q.length]; }
    if (best) setFocus(best);
  }
  function activate(el, src) {
    if (!el || el.disabled) return; setFocus(el, true);
    const a = el.dataset.act; if (a && ACT[a]) { au('sfx', a === 'back' ? 'back' : 'ok'); ACT[a](el, src || lastSrc); }
    else if (el.dataset.lr && LR[el.dataset.lr]) LR[el.dataset.lr](el, 1, src);
  }
  function back() {
    if (layer) { if (layer.back) layer.back(); return; }
    const s = SCR[cur]; if (s && s.back) { au('sfx', 'back'); s.back(); }
  }
  function nav(src, act) {
    au('start'); if (src !== 'kb') lastSrc = src;
    // Y does all that A does, so a controller with a dead A can play. On your own sign-up card Y and B are Ready up, and X is Name.
    // Pads wear out: B, the triggers and the stick are enough for everything. Any button at all gets a controller into sign-up.
    const dir = ['up', 'down', 'left', 'right'].includes(act);
    if (src[0] === 'g' && !dir && !V && !layer && cur === 'title' && act !== 'ok' && act !== 'y') { const f = ui.querySelector('[data-act="party"]'); if (f) { activate(f, src); if (slotOf(src) < 0) join(src); } return; }
    if (src[0] === 'g' && !dir && !V && !layer && lobby() && slotOf(src) < 0) act = 'ok';
    if (act === 'any') return;
    if (act === 'y' || act === 'b') { const i = slotOf(src); if (V || layer || !lobby() || i < 0 || L.slots[i].type) act = act === 'y' ? 'ok' : 'back'; }
    // Players are still hammering boost and item when a match ends: the results stay put until they have been seen.
    if ((cur === 'results' || cur === 'board') && src !== 'kb' && (act === 'back' || performance.now() < calm)) return;
    // A spare controller pressing A while somebody's controller is missing carries on for them.
    if (act === 'ok' && src[0] === 'g' && slotOf(src) < 0) { const lost = L.slots.filter(s => s && s.kind === 'g' && !padOn(+s.src.slice(1))), s = lost.find(q => layer && layer.id === 'unplug' && q.src === 'g' + layer.pad) || lost[0]; if (s) { TT.input.take(src, s.src); if (cur !== 'title') { au('sfx', 'join', { n: L.slots.indexOf(s) }); if (lobby()) render(); else hello(s); return; } src = s.src; } }
    if (V) return voteNav(src, act);
    if (act === 'view') { if (slotOf(src) >= 0) callVote(); return; }
    if (lobby() && !layer && SCR[cur].nav(src, act)) return;
    if (src[0] === 'g' && act === 'ok' && ['pick', 'play', 'results', 'board'].includes(cur) && slotOf(src) < 0 && !(M && M.opts.seats.some(x => x.src === src)) && !(layer && layer.id === 'unplug') && lateJoin(src)) return;
    if (cur === 'play' && act === 'ok' && src[0] === 'g' && slotOf(src) >= 0 && inMatch() && M.kind === 'party' && !M.opts.seats.some(x => x.src === src || x.lost === src)) { const k = sitIn(slotOf(src)); if (k >= 0) { hello(L.slots[k]); return; } } // signed up, but the match began without them
    if (cur === 'play' && !layer) { if (act === 'start' || (src === 'kb' && act === 'back')) pause(src); return; }
    if (cur === 'play' && layer && act === 'start' && (src === pausedBy || mayRun(src))) { if (layer.back) layer.back(); return; }
    if (!mayRun(src) && src === pausedBy && layer && layer.id === 'pause' && (act === 'ok' || act === 'back')) return layer.back(); // whoever paused may carry on, and nothing more
    if (!mayRun(src)) { if (act === 'ok' || act === 'start' || act === 'back') notYou(); return; }
    const f = focusEl && root().contains(focusEl) ? focusEl : null;
    if (act === 'up' || act === 'down' || act === 'left' || act === 'right') {
      if ((act === 'left' || act === 'right') && f && f.dataset.lr && LR[f.dataset.lr]) { LR[f.dataset.lr](f, act === 'left' ? -1 : 1, src); au('sfx', 'move'); return; }
      return move(act);
    }
    if (act === 'tab' || act === 'untab') { const l = stops(), i = l.indexOf(f); if (l.length) setFocus(l[(i + (act === 'tab' ? 1 : -1) + l.length) % l.length]); return; }
    if (act === 'ok') { if (!f) return restoreFocus(); if (cur === 'title' && f.dataset.act === 'party' && src[0] === 'g') { activate(f, src); if (slotOf(src) < 0) join(src); return; } return activate(f, src); }
    if (act === 'back') return back();
    if (act === 'start') { const p = root().querySelector('[data-primary]'); if (p && !p.disabled) activate(p, src); }
    if (act === 'x' && SCR[cur] && SCR[cur].x) SCR[cur].x(src);
  }
  TT.input.nav(n => nav(n.src, n.act));
  const KEYS = { KeyW: ['k1', 'up'], KeyS: ['k1', 'down'], KeyA: ['k1', 'left'], KeyD: ['k1', 'right'], ShiftLeft: ['k1', 'ok'], KeyQ: ['k1', 'back'],
    ArrowUp: ['k2', 'up'], ArrowDown: ['k2', 'down'], ArrowLeft: ['k2', 'left'], ArrowRight: ['k2', 'right'], Enter: ['k2', 'ok'], NumpadEnter: ['k2', 'ok'], Backspace: ['k2', 'back'],
    Escape: ['kb', 'back'], Space: ['kb', 'start'], Tab: ['kb', 'tab'] };
  // A name opened by mouse or by a keyboard player is typed on the real keys.
  function typed(e) {
    const s = cur === 'join' && !layer && L.type != null ? L.slots[L.type] : null; if (s && s.type && s.type.list && e.code === 'Escape') { typeOff(s); e.preventDefault(); return true; } if (!s || !s.type || s.type.list || e.ctrlKey || e.metaKey || e.altKey) return false;
    if (/^Key[A-Z]$/.test(e.code) && /^[a-z]$/i.test(e.key)) letter(s, e.key.toUpperCase()); else if (e.code === 'Space') letter(s, ' '); else if (e.code === 'Backspace') letter(s, '<'); else if (/Enter|Escape/.test(e.code)) { if (!e.repeat) typeOff(s); } else return /^Shift/.test(e.code);
    e.preventDefault(); return true;
  }
  addEventListener('keydown', e => { if (!KEYS[e.code]) typed(e); });
  addEventListener('keydown', e => {
    const k = KEYS[e.code]; if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/INPUT|TEXTAREA/.test(e.target.tagName) || typed(e)) return;
    e.preventDefault(); if (e.repeat && !/up|down|left|right/.test(k[1])) return;
    if (e.repeat && lobby()) return;
    nav(k[0], e.code === 'Tab' && e.shiftKey ? 'untab' : k[1]);
  });
  // Mouse: hover moves the focus, click does the thing, arrows inside steppers step.
  let mouseMoved = false;
  addEventListener('pointermove', e => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 0) { const woke = !mouseMoved; mouseMoved = true; if (woke && root().contains(e.target)) onHover(e); } });
  const onHover = e => { if (!mouseMoved) return; const el = e.target.closest('[data-f]'); if (el && root().contains(el) && el !== focusEl) setFocus(el, true); };
  ui.addEventListener('pointerover', onHover); layerEl.addEventListener('pointerover', onHover);
  addEventListener('pointerdown', () => au('start'), true);
  addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); }); // keep DOM focus off buttons so Enter and Space stay ours
  const onClick = e => {
    const d = e.target.closest('[data-dir]');
    if (d && d.closest('[data-lr]')) { const host = d.closest('[data-lr]'); if (host && LR[host.dataset.lr]) { LR[host.dataset.lr](host, +d.dataset.dir, 'mouse'); au('sfx', 'move'); } return; }
    const el = e.target.closest('[data-act],[data-lr]'); if (el && root().contains(el)) activate(el, lastSrc);
  };
  ui.addEventListener('click', onClick); layerEl.addEventListener('click', onClick);

  // ---------- screens ----------
  const ACT = {}, LR = {}, ON = {}, SCR = {};
  const btn = (f, act, label, extra) => `<button type="button" tabindex="-1" class="sign ${extra && extra.cls || ''}" data-f="${f}" data-act="${act}" ${extra && extra.attrs || ''}>${label}</button>`;
  const step = (f, lr, label, value, extra) => `<div class="step ${extra || ''}" data-f="${f}" data-lr="${lr}"><span class="lab">${label}</span><button type="button" tabindex="-1" data-dir="-1" aria-label="less">${ARW(-1)}</button><b class="val">${value}</b><button type="button" tabindex="-1" data-dir="1" aria-label="more">${ARW(1)}</button></div>`;
  const ARW = d => `<svg viewBox="0 0 16 16" class="arw"><path d="${d < 0 ? 'M10 3 L5 8 L10 13' : 'M6 3 L11 8 L6 13'}" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function go(name, arg) {
    const was = cur; if (was && SCR[was].leave) SCR[was].leave(name);
    cur = name; layer = null; layerEl.innerHTML = ''; layerEl.className = '';
    if (SCR[name].enter) SCR[name].enter(arg, was);
    render();
    tellPhones();
    if (name !== 'play') { hudEl.hidden = true; tagsEl.innerHTML = ''; }
    if (!['play', 'results'].includes(name)) { au('music', 'menu'); for (const k in TT.net.seats) TT.net.toPad(+k, { t: 'state', s: 'lobby', num: Math.max(0, slotOf('p' + k)), color: seatCol(Math.max(0, slotOf('p' + k))), score: 0, place: 0, ride: TT.ride }); }
  }
  function render() {
    const s = SCR[cur]; ui.className = 'scr-' + cur; focusEl = null;
    ui.innerHTML = s.html(); mountPv(); fitMaps(); restoreFocus(); if (cur === 'pick') { const l = ui.querySelector('.modes, .arenas'); if (l) listAt[stage] = l.scrollTop; } tellPhones();
  }
  function openLayer(l) { layer = l; layerEl.className = 'on ' + (l.cls || ''); layerEl.innerHTML = `<div class="panel">${l.html()}</div>`; restoreFocus(); tellPhones(); }
  function closeLayer() { layer = null; layerEl.className = ''; layerEl.innerHTML = ''; restoreFocus(); tellPhones(); }

  // Title
  SCR.title = {
    enter(arg, was) { P = null; if (!M || M.kind !== 'bg' || G.w.phase === 'over') startBg(); G.view.leave(0, null); if (!SCR.title.warm) { SCR.title.warm = true; G.view.update(G.w, 0); G.view.render(); } TT.title.on(G.view); }, leave() { TT.title.off(G.view); }, // warm: the match behind is drawn once first, so leaving the home screen never waits for the graphics card
    html: () => `<h1 class="unseen">${esc(NAME)}</h1><nav class="menu">${word('party', 'Party', 'data-first data-primary')}${word('season', 'Season')}${word('settings', 'Settings')}</nav>${qrCode()}` // the name itself is the lit sign in title.js
  };
  const word = (f, label, attrs) => btn(f, f, `<span class="unseen">${label}</span>${TT.letters(label)}`, { attrs });
  const qrCode = () => { const n = TT.net.nets || [], x = n[Math.min(L.net, n.length - 1)]; return x ? `<div class="code">${x.qr}</div>` : ''; };
  ACT.party = () => { dropPhones(); go('join'); }; ACT.season = () => go('season'); ACT.settings = () => go('settings');

  const MENU = '<svg viewBox="0 0 24 24" class="gl"><path d="M5 7h14M5 12h14M5 17h14" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>'; // the controller's Menu button

  // Join
  SCR.join = {
    enter() { L.type = null; L.slots.forEach((s, i) => { if (s) { s.ready = false; s.type = null; } if (s && s.off) L.slots[i] = null; }); L.total = Math.max(L.total, players()); },
    back: () => go('title'),
    html() {
      const nets = TT.net.nets || [], n = nets[Math.min(L.net, nets.length - 1)];
      const p = players(), bots = Math.max(0, Math.min(8, L.total) - p);
      let botLeft = bots, hintShown = false; const plan = {}; partySeats().forEach(x => { plan[x.slot] = x; });
      const cards = L.slots.map((s, i) => {
        const c = seatCol(i), st = `style="--s:${c};--si:${inkOn(c)}"`;
        if (!s) {
          const bot = botLeft-- > 0, hint = !bot && !hintShown; if (hint) hintShown = true;
          return `<div class="seat empty ${bot ? 'bot' : ''}" ${st}><header><b class="num">${i + 1}</b><span class="nm">${bot ? esc(plan[i] ? plan[i].name : 'Bot') : ''}</span>${bot ? GLYPH.b : ''}</header>
            ${bot ? `${plan[i] ? pv('seat' + i, plan[i].driver, plan[i].tub).replace('class="prev', 'class="prev ghost') : ''}<div class="skill">${SKILL[L.skill]}</div>` : hint ? `<div class="keys"><kbd class="pad y">Y</kbd><kbd>Shift</kbd><kbd>Enter</kbd></div>` : ''}</div>`;
        }
        const rows = s.kind === 'p' ? '' : `<ul class="rows">${ROWS.map((r, k) => {
          const v = r === 'driver' ? esc(DR[s.driver].name) : r === 'a' || r === 'b' ? `<i class="sw" style="background:${COLORS[s.tub[r]]}"></i>` : esc(r === 'p' ? PATTERNS[s.tub.p] : FLAGS[s.tub.f]);
          return `<li class="${k === s.row ? 'on' : ''}" data-lr="seat" data-slot="${i}" data-row="${k}"><button type="button" tabindex="-1" data-dir="-1" aria-label="previous">${ARW(-1)}</button><span>${v}</span><button type="button" tabindex="-1" data-dir="1" aria-label="next">${ARW(1)}</button></li>`;
        }).join('')}</ul>`;
        const head = `<header><b class="num">${i + 1}</b>${s === captain() ? CROWN : ''}<span class="nm">${s.type && !s.type.list ? esc(s.own) + '<i class="caret"></i>' : esc(s.name)}</span>${GLYPH[s.kind]}<button type="button" tabindex="-1" class="out" data-act="kick" data-slot="${i}" aria-label="Remove ${esc(s.name)}"><svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button></header>`;
        if (s.type && s.type.list) return `<div class="seat typing" ${st}>${head}<div class="who">${[...s.type.list, null].map((n, k) => `<button type="button" tabindex="-1" class="${k === s.type.at ? 'on' : ''}" data-act="who" data-slot="${i}" data-k="${k}">${n == null ? 'New name' : esc(n)}</button>`).join('')}</div></div>`;
        if (s.type) return `<div class="seat typing" ${st}>${head}<div class="abc">${ABC.map((c, k) => `<button type="button" tabindex="-1" class="${k === s.type.at ? 'on' : ''}" data-act="letter" data-slot="${i}" data-k="${k}" ${c === ' ' ? 'aria-label="space"' : c === '<' ? 'aria-label="delete"' : ''}>${c === ' ' ? '<svg viewBox="0 0 24 24" class="gl"><path d="M4 10v5h16v-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' : c === '<' ? '<svg viewBox="0 0 24 24" class="gl"><path d="M9 5h11v14H9L3 12zM12 9.5l5 5M17 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' : c === '!' ? 'Done' : c}</button>`).join('')}</div></div>`;
        return `<div class="seat ${s.kind} ${s.off ? 'off' : ''}" ${st}>${head}
          ${pv('seat' + i, s.driver, s.tub)}${rows}${`<div class="two ${s.kind}">${s.kind === 'p' ? '' : `<button type="button" tabindex="-1" class="${s.row === NAMED ? 'on' : ''}" data-act="type" data-slot="${i}">${s.kind === 'g' ? '<kbd class="pad x">X</kbd>' : ''}Name</button>`}<button type="button" tabindex="-1" class="rdy ${s.row === READY ? 'on' : ''} ${s.ready ? 'yes' : ''}" data-act="ready" data-slot="${i}">${s.kind === 'g' && !s.ready ? '<kbd class="pad y">Y</kbd><kbd class="pad b">B</kbd>' : ''}${s.ready ? 'Ready' : 'Ready up'}</button></div>`}</div>`;
      }).join('');
      const wait = L.slots.filter(s => s && !s.ready), sp = spare();
      return `<section class="qr">${n ? `<div class="code">${n.qr}</div><div class="addr">${esc(n.url.replace(/^https?:\/\//, ''))}</div>` : '<div class="code wait"></div>'}
          ${nets.length > 1 ? `<div class="nets">${nets.map((x, i) => btn('net' + i, 'net', esc(x.name), { cls: 'small' + (i === L.net ? ' sel' : ''), attrs: `data-i="${i}"` })).join('')}</div>` : ''}${far()}<p class="press">${GLYPH.g}<kbd class="pad y">Y</kbd></p></section>
        <section class="seats">${cards}</section>
        <footer class="bar">${btn('back', 'back', ARW(-1), { cls: 'small icon', attrs: 'aria-label="back"' })}
          ${allReady() && sp ? btn('next', 'next', `<kbd class="pad y">Y</kbd>Go`, { cls: 'go', attrs: 'data-first data-primary' }) : wait.length ? `<div class="wait"><span>Waiting for</span>${wait.map(s => chip(L.slots.indexOf(s), s.name)).join('')}</div>` : ''}</footer>`;
    },
    nav(src, act) {
      if (src === 'kb') return false;
      const i = slotOf(src);
      if (i < 0) { if (act === 'ok' && src[0] !== 'p') { join(src); return true; } return false; }
      const s = L.slots[i], low = s.row >= NAMED, to = r => { s.row = r; s.ready = false; au('sfx', 'move'); render(); };
      if (s.type) { typeNav(s, act); return true; }
      if (act === 'up') to(low ? NAMED - 1 : s.row ? s.row - 1 : lastRow(s)); else if (act === 'down') to(low ? 0 : s.row === NAMED - 1 ? lastRow(s) : s.row + 1);
      else if (act === 'left' || act === 'right') { if (low) { if (s.kind !== 'g') to(s.row === NAMED ? READY : NAMED); } else changeRow(s, s.row, act === 'left' ? -1 : 1); }
      else if (act === 'ok') { if (s.row === READY) setReady(s); else if (s.row === NAMED) { if (src[0] === 'k') L.type = i; typeOn(i); } else to(lastRow(s)); }
      else if (act === 'b') { if (s.ready && !(isCap(s.src) && allReady() && spare())) { s.ready = false; au('sfx', 'back'); render(); } else setReady(s); } // B readies up too, and takes it back; the left trigger leaves
      else if (act === 'back') { if (s.ready) { s.ready = false; au('sfx', 'back'); render(); } else leave(i); }
      else if (act === 'x' && s.kind === 'g') { to(NAMED); typeOn(i); }
      else if (act === 'y' || act === 'start' && s.kind !== 'g') setReady(s);
      return true;
    }
  };
  ACT.back = () => back();
  ACT.kick = el => leave(+el.dataset.slot);
  ACT.type = el => { const i = +el.dataset.slot; if (L.type != null && L.type !== i && L.slots[L.type] && L.slots[L.type].type) typeOff(L.slots[L.type]); L.type = i; typeOn(i); };
  ACT.who = el => { const i = +el.dataset.slot, s = L.slots[i]; if (s && s.type && s.type.list) { s.type.at = +el.dataset.k; if (s.type.at === s.type.list.length) L.type = i; pickName(s); } };
  ACT.letter = el => { const s = L.slots[+el.dataset.slot]; if (s && s.type) { s.type.at = +el.dataset.k; letter(s, ABC[s.type.at]); } };
  ACT.ready = el => { const s = L.slots[+el.dataset.slot]; if (s) setReady(s); };
  // The link for friends who are not in the room. It is off until asked for, here or from a phone.
  const far = () => { const s = TT.net.share, nets = TT.net.nets || [], here = nets[Math.min(L.net, nets.length - 1)]; return s.url && !(here && here.name === 'Online') ? '' : `${s.err ? `<p class="err">${esc(s.err)}</p>` : ''}${btn('online', 'online', s.busy ? 'Making a link' : s.url ? 'Stop online play' : 'Play online', { cls: 'small' })}`; };
  ACT.online = () => { if (!TT.net.share.busy) TT.net.online(!TT.net.share.url); };
  let hadLink = false; TT.net.on('room', () => { const url = !!TT.net.share.url && TT.net.nets.some(n => n.name === 'Online'); if (url && !hadLink) L.net = TT.net.nets.length - 1; if (!url && hadLink) L.net = 0; hadLink = url; if (cur === 'join') render(); });
  TT.net.on('share', () => { if (cur === 'join') render(); });
  ACT.net = el => { L.net = +el.dataset.i; render(); };
  ACT.next = () => { if (!allReady()) { au('sfx', 'back'); return; } go('pick'); };
  LR.total = (el, d) => { const min = Math.max(2, players()); L.total = Math.max(min, Math.min(8, (L.total > 8 ? 8 : L.total) + d)); store.set('tt.total', L.total); render(); if (cur === 'pick') preview(); };
  LR.skill = (el, d) => { L.skill = (L.skill + d + SKILL.length) % SKILL.length; store.set('tt.skill', L.skill); render(); };
  LR.seat = (el, d) => { const s = L.slots[+el.dataset.slot]; if (!s || s.kind === 'p') return; s.row = +el.dataset.row; changeRow(s, s.row, d); };

  // Mode and arena
  let previewT = 0;
  function preview() { clearTimeout(previewT); previewT = setTimeout(() => { if (cur === 'pick' && stage !== 'map' && (!M || M.kind === 'bg') && G.w && !pick.mix && (G.w.mode.id !== pick.mode || G.w.arena.id !== pick.arena || !!G.w.catch !== (pick.mode === 'hockey' && !!pick.catch) || G.w.ride !== pick.ride || !!M.opts.teams !== sides(pick.mode))) startBg(pick.mode, pick.arena); }, 350); }
  const ANY = { id: 'any', name: 'Any map' };
  // Three lists in a row: the game, the map, the options. What has been chosen stays on top as one thin row, and the next list opens under it, a step to the right.
  // While maps are being looked at, each one fills the screen behind the lists. Looking picks nothing; a click does.
  let stage = 'game', shotT = 0; const STAGES = ['game', 'map', 'opts'];
  const at = s => { stage = s === 'map' && pick.mix ? 'opts' : s; focusEl = null; mouseMoved = false; render(); show(); }; // a row that opens under a resting pointer does not take the focus from Play
  function show() { // the picture behind the lists, and the room the camera leaves for them
    clearInterval(shotT); const on = cur === 'pick'; TT.game.view.leave(on ? (stage === 'game' ? .5 : .33) : 0, on ? .03 : null); if (on && stage === 'map') look(focusEl); else shot(null); if (on) preview();
  }
  function look(el) {
    if (cur !== 'pick' || stage !== 'map' || !el || el.dataset.act !== 'arena') return; clearInterval(shotT); if (el.dataset.id !== 'any') return shot(el.dataset.id);
    const l = arenasFor(TT.modes[pick.mode]), next = () => shot(l[Math.random() * l.length | 0].id); next(); shotT = setInterval(next, 900); // Any map leafs through them
  }
  let shown = null;
  function shot(id) { // one picture over the last: the old one goes only once the new one is there
    if (shown === id) return; shown = id; const old = [...shotEl.children]; if (!id) { old.forEach(o => { o.classList.add('out'); setTimeout(() => o.remove(), 260); }); return; }
    const im = new Image(); im.alt = ''; im.src = `maps/big/${id}.webp`; const put = () => { if (shown !== id) return; shotEl.append(im); setTimeout(() => old.forEach(o => o.remove()), 170); }; im.decode().then(put, () => {});
  }
  const MIX = { id: 'mix', name: 'Mix', what: 'A different game every time' };
  const crumb = (s, x) => btn('to-' + s, 'stage', `${ARW(-1)}<span>${esc(x.name)}</span>`, { cls: 'crumb', attrs: `data-to="${s}"` });
  SCR.pick = {
    enter(arg, was) { fixPick(); stage = was === 'sides' ? 'opts' : 'game'; listAt = {}; setTimeout(show); },
    leave() { clearInterval(shotT); shot(null); TT.game.view.leave(0, null); },
    back() { if (stage === 'game') return go('join'); at(stage === 'opts' && !pick.mix ? 'map' : 'game'); },
    look,
    html() {
      if (pick.mix && stage === 'map') stage = 'opts'; const mix = pick.mix, m = mix ? MIX : TT.modes[pick.mode], on = mix ? 'mix' : pick.mode, a = pick.any ? ANY : TT.arenas[pick.arena], sel = (y, cls) => ({ cls: `${cls}${y ? ' sel' : ''}`, first: y ? ' data-first data-primary' : '' });
      const row = (f, act, id, y, label) => { const q = sel(y, 'thin'); return btn(f, act, label, { cls: q.cls, attrs: `data-id="${id}"${q.first}` }); };
      return `<section class="pick at-${stage}">
        ${stage === 'game' ? btn('back', 'back', `${ARW(-1)}<span>Players</span>`, { cls: 'crumb' }) : crumb('game', m)}${stage === 'opts' && !mix ? crumb('map', a) : ''}${party() && P.i ? `<b class="big count">${P.i + 1}/${P.of}</b>` : ''}
        ${stage === 'game' ? `<div class="pane modes">${[MIX, ...modeList()].map(x => row('m-' + x.id, 'mode', x.id, x.id === on, `<b>${esc(x.name)}</b><span>${esc(x.what || x.goal || '')}</span>`)).join('')}</div>`
        : stage === 'map' ? `<div class="pane arenas">${[ANY, ...arenasFor(m)].map(x => row('a-' + x.id, 'arena', x.id, x.id === mapPicked(), `<b>${esc(x.name)}</b>`)).join('')}</div>`
        : `<div class="pane opts end">${party() && P.i ? '' : step('ride', 'ride', 'Ride', pick.ride === 'bumper' ? 'Bumper' : 'Cars')}${party() && P.i ? '' : step('games', 'games', 'Games', L.games)}${!mix && m.id === 'hockey' ? step('puck', 'puck', 'Puck', pick.catch ? 'Catch' : 'Hit') : ''}${m.time ? step('time', 'time', 'Time', mins(timeOf(m.id))) : ''}${!mix && scored(m.id) ? step('wins', 'wins', 'Goals to win', goalsText(m.id)) : ''}${!mix && m.lives > 1 ? step('lives', 'lives', 'Lives', livesOf(m.id)) : ''}${step('total', 'total', 'Cars', Math.max(players(), Math.min(8, L.total)))}${step('skill', 'skill', 'Bots', SKILL[L.skill], Math.min(8, L.total) > players() ? '' : 'dim')}${m.either ? step('sides', 'sides', 'Sides', pick.teams ? 'Teams' : 'Solo') : ''}${btn('play', 'play', (pads().length ? MENU : '') + 'Play', { cls: 'go', attrs: 'data-first data-primary' })}</div>`}
      </section>`;
    }
  };
  ACT.mode = el => { pickMode(el.dataset.id); at('map'); };
  ACT.arena = el => { pickArena(el.dataset.id); at('opts'); };
  ACT.stage = el => at(el.dataset.to);
  LR.puck = () => { pick.catch = !pick.catch; store.set('tt.pick', pick); render(); if (cur === 'pick') preview(); }; // Hit: knock it about. Catch: it sticks to your nose and the boost button throws it
  LR.sides = () => { pick.teams = !pick.teams; store.set('tt.pick', pick); render(); if (cur === 'pick') preview(); };
  // The ride is one choice for the whole party, so it sits with the other options and switches the engine's set
  // in place. Only names that came from the old driver list have to be pulled after it — anything typed stays.
  LR.ride = () => {
    pick.ride = pick.ride === 'bumper' ? 'cars' : 'bumper'; store.set('tt.pick', pick);
    const old = DR.map(d => d.name); // the names this ride was drawn with, before the swap replaces the array
    TT.setRide(pick.ride);
    for (const s of L.slots) if (s && !s.own && (!s.src || s.src[0] !== 'p' || old.includes(s.name))) s.name = DR[s.driver].name;
    render(); if (cur === 'pick') preview();
  };
  LR.time = (el, d) => { const id = pick.mode, now = timeOf(id), t = now === Infinity ? (d < 0 ? 600 : OFF) : d > 0 && now === 600 && scored(id) ? OFF : Math.max(30, Math.min(600, now + d * 30)); pick.times = Object.assign({}, pick.times); if (t === TT.modes[id].time) delete pick.times[id]; else pick.times[id] = t; store.set('tt.pick', pick); render(); };
  LR.wins = (el, d) => { const id = pick.mode, g = timeOf(id) === Infinity ? GOALS.slice(1) : GOALS, at = g.indexOf(winOf(id)); pick.wins = Object.assign({}, pick.wins, { [id]: g[Math.max(0, Math.min(g.length - 1, at + d))] }); store.set('tt.pick', pick); render(); };
  LR.games = (el, d) => { L.games = Math.max(1, Math.min(10, L.games + d)); store.set('tt.games', L.games); render(); };
  LR.lives = (el, d) => { const id = pick.mode, v = Math.max(1, Math.min(5, livesOf(id) + d)); pick.lives = Object.assign({}, pick.lives); if (v === TT.modes[id].lives) delete pick.lives[id]; else pick.lives[id] = v; store.set('tt.pick', pick); render(); };
  ACT.play = () => { fixPick(); if (!party() || !P.i) P = { of: L.games, i: 0, rows: {}, seen: [] }; P.mix = !!pick.mix; P.seen = P.seen || []; const g = P.mix ? mixNext() : { mode: pick.mode, arena: pick.any ? anyArena(TT.modes[pick.mode]) : pick.arena, teams: sides(pick.mode) }; played(g.arena); launch(g); };

  // Team games first ask who is on which side: everybody slides their own bar left or right, then readies up. Bots even it out.
  let T = null; const SIDE = 4; // T: the game about to start; at most four cars a side
  function launch(g) {
    g.time = timeOf(g.mode) === TT.modes[g.mode].time ? 0 : timeOf(g.mode);
    if (!P.mix && scored(g.mode)) g.win = winOf(g.mode); else if (g.time === Infinity) g.time = 0; // Mix keeps the usual rules
    if (!P.mix && g.mode === 'hockey') g.catch = !!pick.catch;
    if (!P.mix && TT.modes[g.mode].lives > 1) g.lives = livesOf(g.mode); // in Mix the deck keeps its own number, so only a picked game passes one
    keep(); if (TT.modes[g.mode].teams || g.teams && TT.modes[g.mode].either) { T = g; return go('sides'); }
    if (run('party', Object.assign(g, { seats: partySeats() }))) go('play');
  }
  const seated = () => L.slots.filter(s => s && !s.off), onSide = t => seated().filter(s => s.side === t).length;
  function lineup() {
    const h = seated(), n = [onSide(0), onSide(1)]; let cars = Math.min(8, L.total);
    if (h.length && n[0] + n[1] === h.length && h.length >= cars && (!n[0] || !n[1])) cars = h.length * 2; // everybody together: as many bots against them
    const seats = partySeats(cars); for (const s of seats) if (s.src) { const q = L.slots[s.slot]; s.team = q.side == null ? null : q.side; }
    for (const s of seats) if (!s.src) { s.team = n[1] < n[0] ? 1 : 0; n[s.team]++; }
    return seats;
  }
  function startSides() { const g = T; T = null; if (g && run('party', Object.assign({}, g, { seats: lineup() }))) go('play'); }
  function redrawSides() { // the bars glide to where they went
    const at = () => new Map([...ui.querySelectorAll('.slider')].map(e => [e.dataset.slot, e])), was = new Map([...at()].map(([k, e]) => [k, e.getBoundingClientRect()])); render();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (const [k, e] of at()) { const o = was.get(k), b = e.getBoundingClientRect(); if (o && (Math.abs(o.left - b.left) > 1 || Math.abs(o.top - b.top) > 1)) e.animate([{ transform: `translate(${o.left - b.left}px,${o.top - b.top}px)` }, { transform: 'none' }], { duration: 170, easing: 'cubic-bezier(.2,.8,.3,1)' }); }
  }
  function slide(s, to) {
    if (to === (s.side == null ? null : s.side)) return; if (to != null && onSide(to) >= SIDE) { au('sfx', 'back'); return; }
    s.side = to; au('sfx', 'move'); redrawSides();
  }
  // Nobody readies up here: once everyone has a side, the captain starts.
  const unsided = () => seated().filter(s => s.side == null), sidesSet = () => seated().length > 0 && !unsided().length;
  function sideGo(s) {
    if (s && s.side == null) return slide(s, onSide(1) < onSide(0) ? 1 : 0); // still in the middle: the side with fewer people
    if (s && !isCap(s.src)) return notYou(); if (!sidesSet() || layer || V) { au('sfx', 'back'); return; } au('sfx', 'ok'); startSides();
  }
  const nudge = (s, d) => slide(s, s.side == null ? (d < 0 ? 0 : 1) : (s.side === 0) === (d > 0) ? null : s.side);
  SCR.sides = {
    enter() { L.slots.forEach(s => { if (s) { s.ready = false; s.type = null; } }); this.tip = T ? hint(TT.modes[T.mode]) : ''; if (T) startBg(T.mode, T.arena); },
    back() { T = null; if (P && !P.i) P = null; bgPick(); go('pick'); },
    html() {
      const col = TEAM(), wait = unsided(), cap = captain(), rows = lineup().sort((a, b) => !a.src - !b.src || a.slot - b.slot);
      return `${this.tip || ''}<section class="sides">${TEAMN.map((n, t) => `<div class="half" style="--t:${col[t]};--ti:${inkOn(col[t])}"><h2 class="big">${n}</h2></div>`).join('')}
        <div class="lanes">${rows.map(x => { const s = x.src ? L.slots[x.slot] : null, at = x.team == null ? 'mid' : x.team ? 'right' : 'left';
          return `<div class="slider ${at}${s ? '' : ' bot'}" data-slot="${x.slot}">${s ? `<button type="button" tabindex="-1" data-act="slide" data-slot="${x.slot}" data-dir="-1" aria-label="left" ${at === 'left' ? 'disabled' : ''}>${ARW(-1)}</button>` : ''}${chip(x.slot, x.name)}${s ? `<button type="button" tabindex="-1" data-act="slide" data-slot="${x.slot}" data-dir="1" aria-label="right" ${at === 'right' ? 'disabled' : ''}>${ARW(1)}</button>` : GLYPH.b}</div>`; }).join('')}</div></section>
        <footer class="bar">${btn('back', 'back', ARW(-1), { cls: 'small icon', attrs: 'aria-label="back"' })}${wait.length ? `<div class="wait"><span>Waiting for</span>${wait.map(s => chip(L.slots.indexOf(s), s.name)).join('')}</div>` : `${btn('sidego', 'sidego', (cap && cap.kind === 'g' ? '<kbd class="pad y">Y</kbd>' : '') + 'Start', { cls: 'go', attrs: 'data-first data-primary' })}`}</footer>`;
    },
    nav(src, act) {
      const i = slotOf(src); if (i < 0) { if (act === 'ok' && src[0] === 'g') { join(src); return true; } return false; }
      const s = L.slots[i];
      if (act === 'left' || act === 'right') nudge(s, act === 'left' ? -1 : 1);
      else if (act === 'b' || act === 'y' || act === 'start' || act === 'ok') sideGo(s);
      else if (act === 'back') { if (mayRun(src)) back(); else notYou(); }
      return true;
    }
  };
  ACT.slide = el => { const s = L.slots[+el.dataset.slot]; if (s) nudge(s, +el.dataset.dir); };
  ACT.sidego = () => sideGo(null);

  // Match
  SCR.play = { html: () => '', back() {} };
  let pausedBy = ''; const mayResume = src => isCap(src) || pausedBy === src || !!(layer && layer.id === 'unplug');
  function pause(src) {
    pausedBy = src || '';
    G.paused = true; TT.talk.stop(); au('sfx', 'back');
    const tip = hint(G.w.mode); openLayer({ id: 'pause', cls: 'pause', back: resume, html: () => { const add = M.kind === 'party' && M.opts.seats.some(s => !s.src); return `<div class="halves">${add ? `<div class="in">${qrCode()}<p>${GLYPH.g}<kbd class="pad y">Y</kbd></p></div>` : ''}<div><h2 class="big">Paused</h2><div class="col">${btn('resume', 'resume', 'Resume', { attrs: 'data-first data-primary' })}${btn('restart', 'restart', 'Restart')}${btn('quit', 'quit', 'Quit')}</div>${tip}</div></div>`; } }); // a phone that scans, or a controller that presses A, takes over a bot's car
  }
  function resume() { closeLayer(); G.paused = false; }
  function unplugged(s) {
    G.paused = true; TT.talk.stop(); au('sfx', 'back'); const n = +s.src.slice(1);
    openLayer({ id: 'unplug', cls: 'pause', pad: n, back: resume, html: () => `<h2 class="big">${chip(s.slot, s.name)}</h2><p class="lost">${GLYPH.g}<span>Controller unplugged</span></p><div class="col">${btn('resume', 'resume', 'Bot drives', { attrs: 'data-first data-primary' })}${btn('quit', 'quit', 'Quit')}</div>` });
    s.lost = s.src; s.src = null;
  }
  TT.input.onPad(e => { // back again: the same seat, and if two dropped out the other one is asked for next
    if (lobby()) return render(); const s = e.on && M && M.opts.seats.find(q => q.lost === e.src && !q.src); if (!s) return;
    s.src = s.lost; s.lost = null; if (layer && layer.id === 'unplug' && 'g' + layer.pad === e.src) resume();
  });
  TT.input.owns(src => slotOf(src) >= 0 || !!(M && M.opts.seats.some(s => s.src === src || s.lost === src)));
  ACT.resume = () => resume();
  ACT.restart = () => { closeLayer(); if (M) { const o = M.opts, k = M.kind; if (k === 'season' && SEASON.run()) run('season', SEASON.match()); else run(k, Object.assign({}, o, { seats: o.seats.map(s => Object.assign({}, s)) })); } };
  ACT.quit = () => { closeLayer(); G.paused = false; const k = M && M.kind; if (k === 'party' && party() && P.i) return ACT.finish(); M = null; P = null; keep(); startBg(); go(k === 'season' ? 'season' : 'title'); };

  // Results
  const outs = (w, t) => { if (!w.tubs.some(q => q.outs)) return ''; const [a, b] = w.mode.hp ? ['', ' repair'] : w.mode.id === 'fuse' ? ['', ' blast'] : w.mode.id === 'bays' ? ['', ' tow'] : ['', ' dip']; return `<i></i>${a}<em>${t.outs}</em>${b}${b && t.outs !== 1 ? 's' : ''}`; };
  SCR.results = {
    enter() { this.tip = hint(G.w.mode); au('music', 'results'); settle(); },
    back() { ACT.change(); },
    html() {
      const w = G.w, rank = M.rank, pl = M.places, S = M.opts.seats, sea = M.kind === 'season' ? M.season : null, set = sea || M.set;
      const rows = rank.map(r => { const s = S[r.id], t = w.tubs[r.id];
        return `<li class="${pl[r.id] === 0 ? 'top' : ''}${w.mode.teams ? ' team' : ''}" style="--s:${seatCol(s.slot)}${w.mode.teams ? ';--t:' + (TEAM()[t.team] || 'transparent') : ''}"><b class="pl">${pl[r.id] + 1}</b>${chip(s.slot, s.name)}<span class="v">${esc(hudVal(w, t))}</span><span class="st"><em>${t.hits}</em> ${t.hits === 1 ? 'hit' : 'hits'}${outs(w, t)}</span>${set ? `<span class="gain">+${set.gained[r.id]}</span>` : ''}</li>`; }).join('');
      const table = set ? `<ol class="table">${set.table.map(e => `<li>${sea ? chip(S[e.id].slot, S[e.id].name) : chip(e.slot, e.name)}<b>${e.pts}</b></li>`).join('')}</ol>` : '';
      const acts = sea ? (sea.done ? btn('cupend', 'cupend', 'Cup result', { cls: 'go', attrs: 'data-first data-primary' }) : btn('nextmatch', 'nextmatch', 'Next match', { cls: 'go', attrs: 'data-first data-primary' }) + btn('quit', 'quit', 'Season'))
        : P.i >= P.of ? btn('finish', 'finish', 'Leaderboard', { cls: 'go', attrs: 'data-first data-primary' }) : btn('nextgame', 'nextgame', 'Next game', { cls: 'go', attrs: 'data-first data-primary' }) + btn('change', 'change', 'Change') + btn('finish', 'finish', 'Finish');
      const gl = teamGoals(w), tline = gl ? `<p class="tline"><b class="tg" style="--t:${TEAM()[0]}">${gl[0]}</b><b class="tg" style="--t:${TEAM()[1]}">${gl[1]}</b></p>` : '';
      const head = sea ? `${esc(SEASON.cups[SEASON.run() ? SEASON.run().cup : sea.result.cup].name)} <span>${(SEASON.run() ? SEASON.run().i : SEASON.cups[sea.result.cup].m.length)}/${SEASON.cups[SEASON.run() ? SEASON.run().cup : sea.result.cup].m.length}</span>` : `${esc(w.mode.name)} <span>${P.i}/${P.of}</span>`;
      return `<section class="results"><h2 class="big">${head}</h2>${tline}<div class="cols"><ol class="rank${w.tubs.some(t => String(hudVal(w, t)).length > 3) ? ' long' : ''}">${rows}</ol>${table}</div>${this.tip || ''}<nav class="menu">${acts}</nav></section>`;
    }
  };
  // The end of a party: the top three on the podium, everyone else beside it.
  let calm = 0; const settle = () => { calm = performance.now() + 600; setTimeout(tellPhones, 650); };
  SCR.board = {
    enter() { P.done = true; keep(); au('music', 'results'); settle(); },
    back() { ACT.title(); },
    html() {
      const t = standings(), top = [t[1], t[0], t[2]].filter(Boolean), rest = t.slice(3);
      return `<section class="podium">${top.map(e => `<div class="stand s${t.indexOf(e)}" style="--s:${seatCol(e.slot)};--si:${inkOn(seatCol(e.slot))}">${pv('top' + e.slot, e.driver, e.tub)}<div class="block"><b class="num">${e.place + 1}</b><span class="nm">${esc(e.name)}</span><span class="pts">${e.pts}</span></div></div>`).join('')}</section>
        ${rest.length ? `<ol class="rest">${rest.map(e => `<li><b class="pl">${e.place + 1}</b>${chip(e.slot, e.name)}<b class="v">${e.pts}</b></li>`).join('')}</ol>` : ''}
        <footer class="bar">${btn('again', 'again', 'Play again', { cls: 'go', attrs: 'data-first data-primary' })}${btn('change', 'change', 'Change')}${btn('title', 'title', 'Title', { cls: 'small' })}</footer>`;
    }
  };
  ACT.finish = () => { M = null; bgPick(); go('board'); };
  ACT.again = () => { P = null; ACT.play(); };
  ACT.nextgame = () => { const o = P.mix ? mixNext() : M.opts; launch({ mode: o.mode, arena: o.arena, teams: o.teams }); };
  ACT.change = () => { bgPick(); go('pick'); };
  ACT.players = () => { startBg(); go('join'); };
  ACT.title = () => { P = null; keep(); startBg(); go('title'); };
  ACT.nextmatch = () => { P = null; const m = SEASON.match(); if (m && run('season', m)) go('play'); };
  ACT.cupend = () => go('cup', M.season.result);

  // Season
  const me = () => { const s = store.get('tt.me', null) || { driver: 0, tub: { a: 0, b: 3, p: 1, f: 1 } }; s.tub = fixLook(s.tub); s.driver %= DR.length; return s; };
  SCR.season = {
    back: () => go('title'),
    html() {
      const p = me(), st = SEASON.state(), r = SEASON.run();
      const rows = ROWS.map((k, i) => step('me' + i, 'me', '', k === 'driver' ? esc(DR[p.driver].name) : k === 'a' || k === 'b' ? `<i class="sw" style="background:${COLORS[p.tub[k]]}"></i>` : esc(k === 'p' ? PATTERNS[p.tub.p] : FLAGS[p.tub.f]), '" data-row="' + i)).join('');
      const cups = SEASON.cups.map((c, i) => {
        const open = SEASON.isOpen(i), best = st.best[i], live = r && r.cup === i;
        return `<button type="button" tabindex="-1" class="cup ${open ? '' : 'locked'} ${best === 0 ? 'gold' : ''}" data-f="cup${i}" data-act="cup" data-i="${i}" ${open ? '' : 'disabled'} ${live || (!r && open && (i === 0 || best == null)) ? 'data-first' : ''}>
          <b class="cn">${esc(c.name)}</b><span class="ms">${c.m.map((x, k) => { const q = SEASON._resolve(x, k + i), mm = q && TT.modes[q.mode], aa = q && TT.arenas[q.arena]; return mm ? `<span>${esc(mm.name)}</span>` : ''; }).join('')}</span>
          <span class="medal">${!open ? '<svg viewBox="0 0 24 24" class="lock"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" stroke="currentColor" stroke-width="2.4" fill="none"/></svg>' : ''}${live ? `<em>${r.i + 1}/${c.m.length}</em>` : best != null ? `<em class="p${best}">${ORD[best]}</em>` : ''}</span></button>`;
      }).join('');
      return `<h2 class="big seasonh">Season</h2><section class="me" style="--s:${seatCol(0)}">${pv('me', p.driver, p.tub)}<div class="col">${rows}</div></section>
        <section class="cups">${cups}</section><footer class="bar">${btn('back', 'back', ARW(-1), { cls: 'small icon', attrs: 'aria-label="back"' })}</footer>`;
    }
  };
  LR.me = (el, d) => {
    const p = me(), k = ROWS[+el.dataset.row], cyc = (list, v) => { const i = list.indexOf(v); return list[((i < 0 ? 0 : i) + d + list.length) % list.length]; };
    if (k === 'driver') p.driver = (p.driver + d + DR.length) % DR.length; else p.tub[k] = cyc(unlocked(k === 'a' || k === 'b' ? 'c' : k), p.tub[k]);
    store.set('tt.me', p); render();
  };
  ACT.cup = (el, src) => {
    const i = +el.dataset.i; if (!SEASON.isOpen(i)) return;
    let s = src && src !== 'mouse' && src !== 'kb' ? src : null;
    if (!s) { const g = pads().find(p => p && p.connected); s = g ? g.src : 'k1'; }
    if (s[0] === 'p') s = 'k1';
    const p = me(); if (SEASON.run() && SEASON.run().cup !== i) SEASON.quit();
    SEASON.start(i, { name: DR[p.driver].name, driver: p.driver, tub: p.tub, src: s });
    if (SEASON.run().player.src !== s) SEASON.run().player.src = s;
    ACT.nextmatch();
  };
  SCR.cup = {
    enter(res) { this.res = res; if (res && res.unlocked.length) au('sfx', 'unlock'); },
    back: () => go('season'),
    html() {
      const r = this.res, c = SEASON.cups[r.cup];
      const un = r.unlocked.map(u => `<li>${pv('unl' + u.kind + u.i, me().driver, Object.assign({}, me().tub, { [u.kind === 'c' ? 'a' : u.kind]: u.i }))}${u.kind === 'c' ? `<i class="sw" style="background:${COLORS[u.i]}"></i>` : `<span>${esc(u.kind === 'p' ? PATTERNS[u.i] : FLAGS[u.i])}</span>`}</li>`).join('');
      return `<section class="cupend"><h2 class="big">${esc(c.name)}</h2><b class="place p${r.place}">${ORD[r.place]}</b>${un ? `<ul class="unl">${un}</ul>` : ''}<nav class="menu">${btn('season', 'season', 'Season', { cls: 'go', attrs: 'data-first data-primary' })}</nav></section>`;
    }
  };

  // Settings
  SCR.settings = {
    back: () => go('title'),
    html() {
      const v = Math.round((au('getVol') == null ? .8 : au('getVol')) * 10), mu = !!au('muted');
      return `<section class="settings"><h2 class="big">Settings</h2><div class="col">
        ${step('vol', 'vol', 'Volume', `<span class="meter">${Array.from({ length: 10 }, (_, i) => `<i class="${i < v ? 'on' : ''}"></i>`).join('')}</span>`, '" data-first="')}
        ${btn('mute', 'mute', mu ? 'Sound off' : 'Sound on')}${btn('talk', 'talk', TT.talk.off ? 'Announcers off' : 'Announcers on')}${btn('full', 'full', document.fullscreenElement ? 'Window' : 'Full screen')}
        ${btn('reset', 'reset', this.sure ? 'Reset season?' : 'Reset season', { cls: this.sure ? 'warn' : '' })}${btn('back', 'back', 'Back', { cls: 'small' })}</div></section>`;
    },
    leave() { this.sure = false; }
  };
  LR.vol = (el, d) => { const v = Math.max(0, Math.min(10, Math.round((au('getVol') == null ? .8 : au('getVol')) * 10) + d)); au('vol', v / 10); if (v > 0 && au('muted')) au('mute', false); render(); };
  ACT.mute = () => { au('mute', !au('muted')); render(); };
  ACT.talk = () => { TT.talk.toggle(); render(); };
  ACT.full = () => { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); if (p && p.then) p.then(render, () => {}); };
  ACT.reset = () => { if (!SCR.settings.sure) { SCR.settings.sure = true; render(); return; } SEASON.reset(); SCR.settings.sure = false; render(); };
  addEventListener('fullscreenchange', () => { if (cur === 'settings') render(); });

  // ---------- phones ----------
  TT.net.on('room', () => { if (cur === 'join' || cur === 'title') render(); });
  // Phones are in only while somebody wants them: a new party starts with none, and each one joins from its own screen after the QR code.
  function dropPhones() { L.slots.forEach((s, i) => { if (s && s.kind === 'p') L.slots[i] = null; }); TT.net.release(-1); }
  let first = true;
  TT.net.on('seats', () => { if (first) { first = false; if (!party()) { dropPhones(); return; } } L.slots.forEach(s => { if (s && s.kind === 'p' && !TT.net.seats[+s.src.slice(1)]) s.off = true; }); for (const k in TT.net.seats) seatPhone(Object.assign({ seat: +k }, TT.net.seats[k])); if (cur === 'join') render(); else if (cur === 'title' && L.slots.some(s => s && s.kind === 'p' && !s.off)) go('join'); });
  for (const t of ['joined', 'look', 'back']) TT.net.on(t, m => { seatPhone(m); if (lobby()) render(); else if (cur === 'title') go('join'); });
  TT.net.on('drop', m => { const i = slotOf('p' + m.seat); if (i < 0) return; const s = L.slots[i]; s.off = true; if (lobby()) render(); tellPhones();
    setTimeout(() => { if (L.slots[i] === s && s.off && !party()) { L.slots[i] = null; TT.net.release(m.seat); if (cur === 'join') { render(); goOn(); } } }, 8000); }); // gone for good before a party starts: the seat is free again
  TT.net.on('left', m => { const i = slotOf('p' + m.seat); if (i >= 0) { L.slots[i] = null; au('sfx', 'leave'); if (lobby()) { render(); goOn(); } tellPhones(); } });
  // Phones steer cars with the stick and buttons, and steer the menus only through plain named buttons on their own menu
  // screen, and only the captain's phone has them; anyone may pause, and whoever paused may resume.
  const sent = {}; let tellT = 0;
  const lead = () => L.slots.indexOf(captain());
  const inSetup = () => !layer && ['title', 'join', 'pick'].includes(cur);
  function menuFor(i) {
    const s = L.slots[i], boss = i === lead(), by = lead() >= 0 ? L.slots[lead()].name : '', seated = M && M.opts.seats.some(x => x.src === s.src), base = { t: 'menu', boss, by, vote: canVote() };
    if (V && !V.won) return Object.assign(base, { at: 'vote', names: humans().map(x => [x.src, x.name]), mine: V.in[s.src] || '' });
    if (cur === 'play') return Object.assign(base, { go: mayResume(s.src), at: layer ? 'paused' : seated ? 'play' : 'next' });
    if (cur === 'results' && M && M.kind === 'party') return Object.assign(base, performance.now() < calm ? { at: 'hold' } : { at: 'results', last: P.i >= P.of, tip: tipNow });
    if (cur === 'board') { const e = standings().find(x => x.slot === i); return Object.assign(base, performance.now() < calm ? { at: 'hold' } : { at: 'board', place: e ? e.place + 1 : 0, pts: e ? e.pts : 0 }); }
    if (cur === 'sides' && !layer) return Object.assign(base, { at: 'sides', tip: tipNow, go: sidesSet(), wait: unsided().map(x => x.name), side: s.side == null ? -1 : s.side, teams: TEAMN.map((n, t) => [n, TEAM()[t], inkOn(TEAM()[t])]) });
    if (!inSetup()) return Object.assign(base, { at: 'away' });
    if (cur === 'join') return Object.assign(base, { at: 'lobby', ready: !!s.ready, crew: humans().map(x => [x.name, !!x.ready]) });
    const names = l => l.map(x => [x.id, x.name]);
    return Object.assign(base, { at: 'setup', ride: pick.ride === 'bumper' ? 'Bumper' : 'Cars', mode: pick.mix ? 'mix' : pick.mode, arena: mapPicked(), modes: [['mix', 'Mix'], ...names(modeList())], arenas: pick.mix ? [] : names([ANY, ...arenasFor(TT.modes[pick.mode])]), total: Math.max(Math.min(8, L.total), players()), skill: SKILL[L.skill], games: L.games, puck: !pick.mix && pick.mode === 'hockey' ? (pick.catch ? 'Catch' : 'Hit') : '', time: !pick.mix && TT.modes[pick.mode].time ? mins(timeOf(pick.mode)) : '', wins: !pick.mix && scored(pick.mode) ? goalsText(pick.mode) : '', lives: !pick.mix && TT.modes[pick.mode].lives > 1 ? String(livesOf(pick.mode)) : '', sides: !pick.mix && TT.modes[pick.mode].either ? (pick.teams ? 'Teams' : 'Solo') : '', game: party() && P.i ? P.i + 1 : 0, of: party() ? P.of : 0 });
  }
  function tellPhones() {
    paintCap(); clearTimeout(tellT); tellT = setTimeout(() => {
      keep(); L.slots.forEach((s, i) => { if (!s || s.kind !== 'p' || s.off) return; const n = +s.src.slice(1), m = menuFor(i), k = JSON.stringify(m); if (sent[n] !== k && TT.net.toPad(n, m)) sent[n] = k; });
    }, 30);
  }
  TT.net.on('down', () => { for (const k in sent) delete sent[k]; });
  TT.net.on('menu', m => {
    const i = slotOf('p' + m.seat); if (i < 0) return; const [a, v] = String(m.v).split(':'); au('start');
    if (a === 'pause') { if (cur === 'play' && !layer && inMatch() && M.opts.seats.some(x => x.src === 'p' + m.seat)) pause('p' + m.seat); return; }
    if (a === 'callvote') return callVote(); if (a === 'vote') { if (V) castVote('p' + m.seat, v); return; } if (V) return;
    if (a === 'resume') { if (cur === 'play' && layer && layer.back && mayResume('p' + m.seat)) layer.back(); return; }
    if (cur === 'sides' && !layer) { const s = L.slots[i]; if (a === 'side') slide(s, v === '1' ? 1 : 0); else if (a === 'start') { if (i === lead()) sideGo(s); } else if (a === 'change' && i === lead()) back(); return; }
    if (a === 'ready') { const s = L.slots[i]; if (cur === 'join' && !layer) { if (s.ready) { s.ready = false; au('sfx', 'back'); render(); } else setReady(s); } return; }
    if (i !== lead()) return;
    if (a === 'quit') { if (cur === 'play' && layer) ACT.quit(); return; }
    if (inSetup()) {
      if (a === 'play') return ACT.play();
      if (a === 'sides') { if (!pick.mix && TT.modes[pick.mode].either) { LR.sides(); au('sfx', 'move'); if (cur !== 'pick') go('pick'); } return; }
      if (a === 'puck') { if (!pick.mix && pick.mode === 'hockey') { LR.puck(); au('sfx', 'move'); } return; }
      if (a === 'time') { if (!pick.mix && TT.modes[pick.mode].time) { LR.time(null, v === '-1' ? -1 : 1); au('sfx', 'move'); } return; }
      if (a === 'wins') { if (!pick.mix && scored(pick.mode)) { LR.wins(null, v === '-1' ? -1 : 1); au('sfx', 'move'); } return; }
      if (a === 'lives') { if (!pick.mix && TT.modes[pick.mode].lives > 1) { LR.lives(null, v === '-1' ? -1 : 1); au('sfx', 'move'); } return; }
      if (a === 'ride') { if (!(party() && P.i)) LR.ride(); return; } // a party stays on the ride it began with
      if (a === 'total' || a === 'skill' || a === 'games') return LR[a](null, v === '-1' ? -1 : 1);
      if (a === 'mode' && (v === 'mix' || modeList().some(x => x.id === v))) pickMode(v); else if (a === 'arena' && !pick.mix && (v === 'any' || arenasFor(TT.modes[pick.mode]).some(x => x.id === v))) pickArena(v); else return;
      au('sfx', 'move'); if (cur === 'pick') { render(); preview(); } else go('pick');
      return;
    }
    if (performance.now() < calm) return;
    if (cur === 'results' && M.kind === 'party') { if (a === 'next') P.i >= P.of ? ACT.finish() : ACT.nextgame(); else if (a === 'change' && P.i < P.of) ACT.change(); else if (a === 'finish') ACT.finish(); }
    else if (cur === 'board') { if (a === 'again') ACT.again(); else if (a === 'change') ACT.change(); }
  });

  // ---------- frame loop for the shell ----------
  let last = performance.now();
  (function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (cur === 'play' && !G.paused) { tickHud(dt); if (M && M.kind !== 'bg') TT.talk.step(dt, G.w); }
    if (V) { V.left -= dt; if (V.left <= 0) V.won ? endVote() : countVote(); }
    if (lobby() && !V) { // a controller that vanished in the lobby gives its seat back
      L.slots.forEach((s, i) => { if (s && s.kind === 'g' && !padOn(+s.src.slice(1))) { L.slots[i] = null; render(); goOn(); } });
    }
  })(last);

  // ---------- boot ----------
  document.title = NAME; G.boot(document.getElementById('c')); TT.net.open();
  document.fonts && document.fonts.ready.then(() => { if (cur && cur !== 'play') { const f = focusEl && focusEl.dataset.f; render(); } });
  // The TV must not go to sleep while everyone is on phones: to the laptop, that looks like nobody is there.
  const awake = () => { if (!document.hidden && navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); };
  document.addEventListener('visibilitychange', awake); awake();
  // A refresh in the middle of a party comes back to the same players and points, ready to go on.
  let was = null; try { was = JSON.parse(sessionStorage.getItem('tt.party')); } catch (e) { /* nothing kept */ }
  if (was && Array.isArray(was.slots)) was.slots.forEach((s, i) => { if (s && i < 8) L.slots[i] = s; });
  if (was && was.P && !was.P.done && was.P.i < was.P.of) { P = was.P; bgPick(); go(P.i ? 'pick' : 'join'); }
  else { startBg(); go('title'); }
  TT.ui = { go, nav, state: () => ({ screen: cur, stage: cur === 'pick' ? stage : null, layer: layer && layer.id, focus: focusEl && focusEl.dataset.f, slots: L.slots.map(s => s && { src: s.src, name: s.name, driver: s.driver, tub: s.tub, row: s.row, side: s.side == null ? null : s.side, ready: !!s.ready }), total: L.total, skill: L.skill, games: L.games, party: P, pick: Object.assign({}, pick), match: M && { kind: M.kind, done: !!M.done } }) };
})();
