# Real Chrome: 8 phones join through the phone page, touch to tub-moves delay is measured, then simulated Xbox
# controllers are plugged, unplugged and swapped. PORT=8815 python test/pad_play.py   (about a minute)
import subprocess, os, json, urllib.request, time, statistics
from playwright.sync_api import sync_playwright
from steps import pick
PT = os.environ.get('PORT', '8815'); R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); U = 'http://localhost:' + PT
srv = subprocess.Popen(['node', 'server.js'], cwd=R, env={**os.environ, 'PORT': PT}, stdout=subprocess.DEVNULL); time.sleep(1); errs = []; fails = []
def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)
try:
  with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    g = b.new_page(viewport={'width': 1280, 'height': 720}); g.on('pageerror', lambda e: errs.append('game ' + str(e))); g.goto(U); time.sleep(1.5)
    room = json.load(urllib.request.urlopen(U + '/room.json'))['room']
    phones = []
    for i in range(8):
      c = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True); h = c.new_page()
      h.on('pageerror', lambda e, i=i: errs.append(f'pad{i} ' + str(e)))
      h.goto(U + '/p?' + room); h.wait_for_selector('#go', state='visible'); h.fill('#name', f'P{i}'); h.click(f'#drivers button:nth-child({i + 1})'); h.click('#go')
      h.wait_for_function('TT.pad.seat >= 0'); phones.append((h, c.new_cdp_session(h)))
    check(sorted(h.evaluate('TT.pad.seat') for h, _ in phones) == list(range(8)), '8 phones seated through the page')
    # timestamp every touch on the phone with the shared wall clock
    for h, _ in phones: h.evaluate("addEventListener('touchmove', () => { window.t0 = performance.timeOrigin + performance.now(); }, {capture: true})")
    g.wait_for_function("TT.ui.state().screen==='join'"); time.sleep(.4); [h.evaluate("document.getElementById('mgo').click()") for h, _ in phones]; g.wait_for_function("TT.ui.state().screen==='pick'"); time.sleep(.3); pick(g, 'overboard'); g.click('[data-f=play]')  # through the real menus
    time.sleep(4.5)
    ok = g.evaluate("TT.ui.state().screen === 'play' && TT.game.opts.seats.filter(s => /^p/.test(s.src || '')).length === 8")
    check(ok, 'match started on the laptop')
    lat = {'arrive': [], 'applied': [], 'moves': []}
    if ok:
      # watcher on the laptop: when did the message land, when did the tub take it, when did the tub turn or speed change
      g.evaluate("""() => { window.watch = (k, dir) => new Promise(done => {
          const T = () => performance.timeOrigin + performance.now(), i = TT.game.opts.seats.findIndex(s => s.src === 'p' + k), t = TT.game.w.tubs[i], s = TT.net.seats[k];
          const a0 = t.a, v0 = Math.hypot(t.vx, t.vz), at0 = s.at || 0, r = { state: t.state }; const until = T() + 1500;
          (function f() { const now = T();
            if (!r.arrive && s.at !== at0 && Math.sign(s.input.x) === dir) r.arrive = performance.timeOrigin + s.at;
            if (!r.applied && Math.sign(t.input.x) === dir && Math.abs(t.input.x) > .5) { r.applied = now; r.a = t.a; r.st = t.state + (t.y > .02 ? ':air' : ''); }
            else if (r.applied && !r.moves && Math.abs(TT.angDiff(r.a, t.a)) > .005) r.moves = now; // the tub turns toward the new direction
            if ((r.moves && r.applied) || now > until) return done(r); requestAnimationFrame(f); })(); }); }""")
      for trial in range(4):
        for k, (h, cdp) in enumerate(phones):
          dir = 1 if trial % 2 == 0 else -1
          cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 180, 'y': 240, 'id': 1}]}); time.sleep(.05)
          g.evaluate(f'window.wp = watch({k}, {dir}), 0'); time.sleep(.03)
          cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': 180 + dir * 90, 'y': 240, 'id': 1}]})
          r = g.evaluate('wp'); t0 = h.evaluate('window.t0')
          for key in lat:
            if r.get(key) and (key != 'moves' or r.get('st') == 'drive'): lat[key].append(r[key] - t0)  # a falling or airborne tub cannot turn
          cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); time.sleep(.05)
      for key, v in lat.items():
        if v: v.sort(); print(f'     touch -> {key:8s} n={len(v):2d} median {statistics.median(v):6.1f} ms  p90 {v[int(len(v) * .9)]:6.1f} ms  max {max(v):6.1f} ms')
      check(len(lat['applied']) >= 28, 'tubs took phone input in at least 28 of 32 tries')
      # three fingers at once: steer, boost and item; then everything lets go
      h, cdp = phones[0]
      cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 180, 'y': 240, 'id': 1}, {'x': 760, 'y': 300, 'id': 2}, {'x': 560, 'y': 150, 'id': 3}]})
      cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': 180, 'y': 160, 'id': 1}, {'x': 760, 'y': 300, 'id': 2}, {'x': 560, 'y': 150, 'id': 3}]}); time.sleep(.15)
      s = g.evaluate('TT.net.seats[0].input'); check(s['z'] < -.5 and s['boost'] and s['item'], f'steer + boost + item together reach the laptop {s}')
      cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': [{'x': 180, 'y': 160, 'id': 1}]}); time.sleep(.1)
      s = g.evaluate('TT.net.seats[0].input'); check(s['z'] == 0 and s['boost'] and s['item'], 'lifting the steering thumb keeps the buttons held')
      cdp.send('Input.dispatchTouchEvent', {'type': 'touchCancel', 'touchPoints': []}); time.sleep(.1)
      s = g.evaluate('TT.net.seats[0].input'); check(not s['boost'] and not s['item'], 'touchcancel (a call coming in) lets go of everything')
      cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 760, 'y': 300, 'id': 4}]}); time.sleep(.1)
      h.evaluate("Object.defineProperty(document, 'hidden', {value: true, configurable: true}); document.dispatchEvent(new Event('visibilitychange'))"); time.sleep(.1)
      s = g.evaluate('TT.net.seats[0].input'); check(not s['boost'], 'page hidden while holding boost lets go')
      h.evaluate("Object.defineProperty(document, 'hidden', {value: false, configurable: true}); document.dispatchEvent(new Event('visibilitychange'))")
      # a phone's page reloads mid-match: same seat
      h1, _ = phones[1]; seat = h1.evaluate('TT.pad.seat'); h1.reload(); h1.wait_for_function('TT.pad.seat >= 0', timeout=5000)
      check(h1.evaluate('TT.pad.seat') == seat and h1.evaluate("document.body.dataset.s") == 'drive', 'reloaded phone takes the same seat straight back')
      # fx and state from the laptop
      h2, _ = phones[2]; h2.evaluate("navigator.vibrate = p => (window.buzzed = (window.buzzed || []).concat([p]), true)")
      k2 = h2.evaluate('TT.pad.seat'); g.evaluate(f"TT.net.toPad({k2}, {{t:'fx',k:'item',item:'anchor',p:0}}); TT.net.toPad({k2}, {{t:'fx',k:'hit',p:12}}); TT.net.toPad({k2}, {{t:'state',s:'over',place:2,score:7}})"); time.sleep(.2)
      check(h2.evaluate("document.getElementById('item').classList.contains('has') && !!document.querySelector('#held svg') && document.getElementById('place').textContent === '2nd'") and len(h2.evaluate('window.buzzed || []')) >= 2, 'item icon shown, place shown, phone buzzed')
      h2.screenshot(path=os.path.join(R, 'test', 'shots', 'pad_item.png'))
      g.screenshot(path=os.path.join(R, 'test', 'shots', 'pad_play_game.png')); phones[0][0].screenshot(path=os.path.join(R, 'test', 'shots', 'pad_play_phone.png'))

    # ---- Xbox controllers, simulated
    g.evaluate("""() => { window.mk = (index, id) => ({ index, id, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], timestamp: 0,
        buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: { n: 0, playEffect() { this.n++; return Promise.resolve(); } } });
      window.gp = [mk(0, 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)'), mk(1, 'Xbox 360 Controller (XInput STANDARD GAMEPAD)'), null, null];
      navigator.getGamepads = () => gp; window.navs = []; TT.input.nav(n => navs.push(n.src + ':' + n.act)); window.pads = []; TT.input.onPad(e => pads.push(e.src + (e.on ? '+' : '-'))); }""")
    time.sleep(.2); r = g.evaluate("TT.input.pads().map(p => p.src)"); check(r == ['g0', 'g1'], f'two controllers take slots g0, g1 {r}')
    g.evaluate("gp[0].axes[0] = .15; gp[0].axes[1] = .1"); check(g.evaluate("(r => r.x === 0 && r.z === 0)(TT.input.read('g0'))"), 'small stick drift is ignored (radial dead zone)')
    g.evaluate("gp[0].axes[0] = .6; gp[0].axes[1] = 0"); x = g.evaluate("TT.input.read('g0').x"); check(.4 < x < .65, f'half stick is half steering, analog ({x:.2f})')
    g.evaluate("gp[0].axes[0] = .7; gp[0].axes[1] = .7"); m = g.evaluate("(r => Math.hypot(r.x, r.z))(TT.input.read('g0'))"); check(.99 <= m <= 1.0001, f'full diagonal is full speed ({m:.3f})')
    g.evaluate("gp[1].buttons[7].value = .6"); check(g.evaluate("TT.input.read('g1').drift && !TT.input.read('g1').boost"), 'right trigger drifts')
    g.evaluate("gp[1].buttons[7].value = 0; gp[1].buttons[0].pressed = true"); check(g.evaluate("TT.input.read('g1').boost"), 'A boosts')
    g.evaluate("gp[1].buttons[0].pressed = false; gp[1].buttons[1].pressed = true"); check(g.evaluate("TT.input.read('g1').boost && !TT.input.read('g1').item"), 'B boosts')
    g.evaluate("gp[1].buttons[1].pressed = false; gp[1].buttons[2].pressed = true"); check(g.evaluate("TT.input.read('g1').item"), 'X uses the item')
    g.evaluate("gp[1].buttons[2].pressed = false; gp[0].axes[0] = 0; gp[0].axes[1] = 0; gp[0].buttons[9].pressed = true"); time.sleep(.1); g.evaluate("gp[0].buttons[9].pressed = false")
    check('g0:start' in g.evaluate('navs'), 'Start reaches the menus as start')
    # unplug the first controller mid-match, plug the second one back in at a new browser index: nobody swaps
    g.evaluate("gp[0] = null"); time.sleep(.15); check(g.evaluate("TT.input.read('g0') === null && TT.input.read('g1') !== null"), 'unplugged g0 reads as gone, g1 untouched')
    g.evaluate("gp[2] = mk(2, 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)'); gp[2].axes[0] = 1"); time.sleep(.15)
    check(g.evaluate("TT.input.read('g0') && TT.input.read('g0').x > .9 && TT.input.read('g1').x === 0"), 'replugged controller at browser index 2 gets slot g0 back')
    g.evaluate("gp[3] = mk(3, 'Xbox 360 Controller (XInput STANDARD GAMEPAD)')"); time.sleep(.15); check(g.evaluate("TT.input.pads().map(p => p.src).join()") == 'g0,g1,g2', 'a third controller takes the next free slot')
    g.evaluate("gp[1] = null"); time.sleep(.15); g.evaluate("gp[3] = null"); time.sleep(.15); g.evaluate("gp[1] = mk(1, 'Xbox 360 Controller (XInput STANDARD GAMEPAD)'); gp[1].buttons[0].pressed = true"); time.sleep(.15)
    check(g.evaluate("TT.input.read('g2') && TT.input.read('g2').boost && !TT.input.read('g1')"), 'two out, one back: it takes the slot left most recently')
    g.evaluate("gp[1].buttons[0].pressed = false"); g.evaluate("TT.input.rumble('g0', .8); TT.input.rumble('g0', .8); TT.input.rumble('g2', 2)"); time.sleep(.1)
    check(g.evaluate("gp[2].vibrationActuator.n === 1 && gp[1].vibrationActuator.n === 1"), 'rumble reaches the right controller, a burst of hits is one buzz')
    check(not any('pad' in e for e in errs), 'no errors on the phone pages')
    print('     pads events', g.evaluate('pads'), 'errors', errs)
    b.close()
finally:
  srv.kill()
print('FAILED: ' + '; '.join(fails) if fails else 'all passed'); raise SystemExit(1 if fails or errs else 0)
