# Shell check in real Chrome: PORT=8814 python test/shell_ui.py [1366x768|1920x1080] [party|season]
# Walks every screen by mouse, keyboard and a simulated Xbox controller, joins a phone, plays a party match and a season match.
# Screenshots land in test/shots/shell_<size>_*.png. Prints problems and exits 1 on any console error.
import subprocess, os, sys, json, urllib.request, time
from playwright.sync_api import sync_playwright
PT = os.environ.get('PORT', '8814'); R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S = os.path.join(R, 'test', 'shots'); os.makedirs(S, exist_ok=True)
PART = next((a for a in sys.argv[1:] if a in ('party', 'season')), ''); W, H = map(int, next((a for a in sys.argv[1:] if a[0].isdigit()), '1366x768').split('x')); tag = f'{W}x{H}'
PADS = '''window.__pads=[];navigator.getGamepads=()=>{const a=[];for(const p of window.__pads)if(p&&p.connected)a[p.index]=p;return a};
window.mkpad=i=>{const p={index:i,id:'Xbox',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),vibrationActuator:{n:0,playEffect(){this.n++;return Promise.resolve()}}};window.__pads[i]=p;dispatchEvent(Object.assign(new Event('gamepadconnected'),{gamepad:p}));return p};'''
srv = subprocess.Popen(['node', 'server.js'], cwd=R, env={**os.environ, 'PORT': PT}, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT); time.sleep(1.2)
errs, bad = [], []
def check(c, msg):
  if not c: bad.append(msg); print('FAIL', msg)
try:
  with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    g = b.new_page(viewport={'width': W, 'height': H}); g.add_init_script(PADS)
    g.on('console', lambda m: (m.type == 'error' or 'WebGL' in m.text or 'context' in m.text.lower()) and errs.append(m.type + ': ' + m.text)); g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto('http://localhost:' + PT); g.wait_for_function('window.TT && TT.ui'); time.sleep(1.5)
    g.set_default_timeout(8000); st = lambda: g.evaluate('TT.ui.state()')
    shot = lambda n: g.screenshot(path=f'{S}/shell_{tag}_{n}.png')
    def tap(btn, i=0):
      g.evaluate(f'__pads[{i}].buttons[{btn}].pressed=true'); time.sleep(.07); g.evaluate(f'__pads[{i}].buttons[{btn}].pressed=false'); time.sleep(.07)
    A, B, X, Y, START, UP, DOWN, LEFT, RIGHT = 0, 1, 2, 3, 9, 12, 13, 14, 15
    if PART != 'season':
      shot('1_title'); check(st()['screen'] == 'title', 'boots to title')
      # mouse: Settings, volume, back
      g.click('[data-f=settings]'); time.sleep(.3); check(st()['screen'] == 'settings', 'mouse opens settings')
      g.click('[data-f=vol] [data-dir="-1"]'); g.click('[data-f=mute]'); time.sleep(.2); shot('2_settings')
      v = g.evaluate('[TT.audio.getVol(), TT.audio.muted()]'); check(abs(v[0] - .7) < .01 and v[1] is True, f'volume/mute by mouse {v}')
      g.click('[data-f=mute]'); g.click('[data-f=vol] [data-dir="1"]'); g.click('[data-f=back]'); time.sleep(.3); check(st()['screen'] == 'title', 'mouse back to title')
      # controller: go to party with A
      g.evaluate('mkpad(0)'); time.sleep(.2); tap(LEFT); tap(LEFT); tap(A); time.sleep(.3); check(st()['screen'] == 'join', 'pad A on Party opens join')
      # phone joins
      room = json.load(urllib.request.urlopen('http://localhost:' + PT + '/room.json'))['room']
      c = b.new_context(viewport={'width': 780, 'height': 360}, has_touch=True, is_mobile=True); c.add_init_script('window.__got=[];const W=window.WebSocket;window.WebSocket=function(u,p){const w=new W(u,p);w.addEventListener("message",e=>{try{__got.push(JSON.parse(e.data))}catch(x){}});return w};window.WebSocket.prototype=W.prototype;Object.assign(window.WebSocket,{OPEN:1,CLOSED:3,CONNECTING:0,CLOSING:2});'); ph = c.new_page(); ph.on('pageerror', lambda e: errs.append('pad ' + str(e)))
      ph.goto('http://localhost:' + PT + '/p?' + room); ph.wait_for_selector('#go', state='visible'); ph.fill('#name', 'Pia'); ph.click('#go'); time.sleep(1.2)
      s = st(); check(any(x and x['src'] == 'p0' for x in s['slots']), 'phone appears in a seat by itself')
      # controller joins with A, edits its card
      s = st(); i = next((k for k, x in enumerate(s['slots']) if x and x['src'] == 'g0'), -1); check(i >= 0, 'pad joins with A')
      tap(DOWN); d0 = s["slots"][i]["driver"]; tap(RIGHT); check(st()['slots'][i]['driver'] == (d0 + 1) % 8, 'pad changes driver')
      tap(DOWN); a0 = st()['slots'][i]['tub']['a']; tap(RIGHT); check(st()['slots'][i]['tub']['a'] != a0, 'pad changes paint')
      # keyboard players join: Shift (WASD) and Enter (arrows)
      g.keyboard.press('ShiftLeft'); g.keyboard.press('Enter'); time.sleep(.2); s = st()
      check(any(x and x['src'] == 'k1' for x in s['slots']) and any(x and x['src'] == 'k2' for x in s['slots']), 'keyboard players join')
      k2 = next(k for k, x in enumerate(s['slots']) if x and x['src'] == 'k2'); [g.keyboard.press(k) for k in ("ArrowDown","ArrowDown","ArrowDown","ArrowRight")]; time.sleep(.1)
      check(st()['slots'][k2]['row'] == 2, 'arrows move the k2 cursor')
      # mouse clicks a stepper arrow on a card and the tubs total
      g.click(f'.seats .seat:nth-child({k2 + 1}) .rows li:nth-child(4) [data-dir="1"]'); time.sleep(.1)
      time.sleep(.3); shot('3_join')
      # unplug in lobby, plug back, join again
      g.evaluate('__pads[0].connected=false'); time.sleep(.3); check(not any(x and x['src'] == 'g0' for x in st()['slots']), 'unplugged pad leaves lobby seat'); g.evaluate('mkpad(0)'); time.sleep(.2); tap(A)
      tap(Y); time.sleep(.6); check(st()['screen'] == 'join', 'the keyboard players are not ready yet'); [g.keyboard.press(k) for k in ('ShiftLeft', 'Enter', 'Enter')]; time.sleep(.7); check(st()['screen'] == 'join', 'the phone is not ready yet'); ph.click('#mgo'); time.sleep(.8); check(st()['screen'] == 'pick', 'all ready goes to mode pick')
      # keyboard on pick: Escape back, Space forward
      g.keyboard.press('Escape'); time.sleep(.2); check(st()['screen'] == 'join', 'Esc back to join'); g.keyboard.press('Space'); tap(Y); time.sleep(.7); check(st()['screen'] == 'join' and not g.evaluate("!!document.querySelector('[data-f=next]')"), 'nothing skips the ready up'); [g.keyboard.press(k) for k in ('ShiftLeft', 'Enter')]; ph.click('#mgo'); time.sleep(.9); check(st()['screen'] == 'pick', 'all ready again')
      t0 = st()['total']; g.click('[data-f=total] [data-dir="-1"]'); time.sleep(.2); check(st()['total'] == t0 - 1, 'mouse changes the cars'); g.click('[data-f=total] [data-dir="1"]')
      # mouse picks hockey if offered, else walk modes with pad
      modes = g.evaluate('Object.keys(TT.modes)'); print('modes', modes)
      g.hover('.modes .sign:nth-child(2)'); g.mouse.move(10, 10); g.hover('.modes .sign:nth-child(2)'); time.sleep(.6); shot('4_pick')
      for k in range(len(modes)): tap(RIGHT); time.sleep(.25)
      g.click('.modes .sign >> text=Overboard'); time.sleep(.2); check(st()['pick']['mode'] == 'overboard', 'mouse picks mode')
      g.click('[data-f=play]'); time.sleep(1.2); check(st()['screen'] == 'play', 'Play starts the match')
      time.sleep(2.5); shot('5_count'); time.sleep(3)
      g.evaluate('__pads[0].axes[0]=-1;__pads[0].buttons[0].pressed=true'); time.sleep(.4); seatpad = g.evaluate("TT.game.opts.seats.findIndex(s=>s.src==='g0')")
      inp = g.evaluate(f'TT.game.w.tubs[{seatpad}].input'); check(inp['x'] < -.5, f'pad steers its tub {inp}'); g.evaluate('__pads[0].axes[0]=0;__pads[0].buttons[0].pressed=false')
      shot('6_hud')
      fps = g.evaluate('new Promise(r=>{let n=0,t=performance.now();(function f(){n++;performance.now()-t<2000?requestAnimationFrame(f):r(n/2)})()})'); print('fps', fps)
      # pause with Start, resume by mouse
      tap(START); time.sleep(.2); check(st()['layer'] == 'pause' and g.evaluate('TT.game.paused'), 'Start pauses'); shot('7_pause'); g.click('[data-f=resume]'); time.sleep(.2); check(not g.evaluate('TT.game.paused'), 'mouse resumes')
      # unplug mid-match
      g.evaluate('__pads[0].connected=false'); time.sleep(.3); check(st()['layer'] == 'unplug', 'unplug pauses and names the seat'); shot('8_unplug')
      g.evaluate('mkpad(0)'); time.sleep(.3); check(st()['layer'] is None and not g.evaluate('TT.game.paused'), 'replug resumes')
      # finish quickly: let the mode end it
      g.evaluate('TT.endMatch(TT.game.w, TT.rank(TT.game.w, t=>(t.id===0?99:0)-t.id))'); g.wait_for_function("TT.ui.state().screen=='results'"); time.sleep(.2); tap(A); check(st()['screen'] == 'results', 'a boost press right after the match does not skip the results'); time.sleep(2.6)
      check(st()['screen'] == 'results', 'results after match'); shot('9_results')
      msgs = ph.evaluate('__got.filter(m=>m.t==="state"||m.t==="fx")'); kinds = set((m['t'], m.get('s') or m.get('k')) for m in msgs); print('phone got', sorted(kinds))
      over = [m for m in msgs if m.get('s') == 'over']; print('phone over msg', over[-1:])
      check(('state', 'lobby') in kinds and ('state', 'play') in kinds and ('state', 'over') in kinds, 'phone gets lobby/play/over states')
      check(over and over[-1].get('place') == 2 and over[-1].get('color', '').startswith('#'), 'over message has place and colour')
      tap(RIGHT); tap(A); time.sleep(.5); check(st()['screen'] == 'pick', 'results Change by pad: ' + st()['screen'])
      if 'hockey' in modes:
        g.click('.modes .sign >> text=Hockey'); time.sleep(.3); g.click('[data-f=play]'); time.sleep(.5); check(st()['screen'] == 'sides', 'hockey asks for sides'); [(g.evaluate("document.querySelector('.slider .rdy:not(.yes)')?.click()"), time.sleep(.1)) for _ in range(8)]; time.sleep(6.5); shot('9b_hockey')
        g.evaluate('(()=>{const w=TT.game.w;w.m.goals=[5,3];TT.endMatch(w, TT.rank(w, t=>w.m.goals[t.team]*100+t.score))})()'); time.sleep(5); shot('9c_hockey_results')
        check(st()['screen'] == 'results', 'hockey results'); g.keyboard.press('Escape'); time.sleep(.3)
      g.keyboard.press('Escape'); time.sleep(.3); g.keyboard.press('Escape'); time.sleep(.3)
      check(st()['screen'] == 'title', 'Esc walks back to title: ' + st()['screen'])
      c.close()
    if PART != 'party':
      if PART == 'season': g.evaluate('mkpad(0)'); time.sleep(.2); tap(A); time.sleep(.3); g.keyboard.press('ShiftLeft'); time.sleep(.2); g.keyboard.press('Escape'); time.sleep(.3); check(st()['screen'] == 'title', 'back at the home screen')
      # season by keyboard
      g.keyboard.press('KeyD'); g.keyboard.press('ShiftLeft'); time.sleep(.3); check(st()['screen'] == 'title', 'someone who is not captain cannot use the home screen'); tap(RIGHT) if st()['focus'] == 'party' else None; tap(A); time.sleep(.4); check(st()['screen'] == 'season', 'the captain opens season: ' + st()['screen']); shot('10_season')
      g.keyboard.press('KeyD'); g.keyboard.press('KeyW'); time.sleep(.1); f = st()['focus']; print('season focus', f)
      g.click('[data-f=cup0]'); time.sleep(4.5); check(st()['screen'] == 'play' and st()['match']['kind'] == 'season', 'season cup starts'); shot('11_season_play')
      g.evaluate('TT.endMatch(TT.game.w, TT.rank(TT.game.w, t=>(t.id===0?99:0)-t.id))'); time.sleep(5); check(st()['screen'] == 'results', 'season results'); shot('12_season_results')
      g.click('[data-f=nextmatch]'); time.sleep(4.5); check(st()['screen'] == 'play', 'next season match')
      g.evaluate('TT.season.run().i = TT.season.cups[0].m.length - 1'); g.evaluate('TT.endMatch(TT.game.w, TT.rank(TT.game.w, t=>(t.id===0?99:0)-t.id))'); time.sleep(5)
      g.click('[data-f=cupend]'); time.sleep(1.2); check(st()['screen'] == 'cup', 'cup result screen'); shot('13_cup')
      check(g.evaluate('TT.season.isOpen(1) && TT.season.unlocked("c", 5)'), 'podium opens next cup and unlocks a paint')
      g.click('[data-f=season]'); time.sleep(.6); check(st()['screen'] == 'season', 'back to season'); shot('14_season_after')
      g.evaluate("document.querySelector('.cups') && 0"); g.keyboard.press('Escape'); time.sleep(.4)
      g.evaluate("(()=>{const h=document.querySelector('.word');h.textContent='Splashboards';h.style.setProperty('--n',12)})()"); time.sleep(.2); shot('15_title_12')
      bx = g.evaluate("(()=>{const r=document.querySelector('.word').getBoundingClientRect(),q=document.createRange();q.selectNodeContents(document.querySelector('.word'));const t=q.getBoundingClientRect();return [t.left,t.right,innerWidth]})()"); check(bx[0] >= 0 and bx[1] <= bx[2], f'12-letter name fits {bx}')
      g.evaluate('TT.season.reset()')
      print('rumbles', g.evaluate('__pads[0].vibrationActuator.n'))
    b.close()
finally:
  srv.kill()
print('errors', errs); print('bad', bad)
sys.exit(1 if errs or bad else 0)
