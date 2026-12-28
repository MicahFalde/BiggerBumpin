# A friend's phone through the real online link: opens it from a phone in the room, joins by the public address, gets the picture and drives. Needs cloudflared and the internet. python test/far_play.py [stills]
import subprocess, os, sys, time, socket, urllib.request
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); from steps import pick
PT = os.environ.get('PORT', '8957'); stills = 'stills' in sys.argv; bad = 0
def ck(ok, m):
    global bad; bad += not ok; print('ok  ' if ok else 'FAIL', m, flush=True)
srv = subprocess.Popen(['node', 'server.js'], cwd=here + '/..', env={**os.environ, 'PORT': PT}, stdout=subprocess.DEVNULL); time.sleep(1)
PH = dict(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True, device_scale_factor=2)
try:
  with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge', args=['--use-angle=d3d11', '--mute-audio', '--autoplay-policy=no-user-gesture-required']); g = b.new_page(viewport={'width': 1366, 'height': 768}); errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto('http://localhost:' + PT); g.wait_for_function('window.TT&&TT.ui&&TT.net.room'); g.mouse.click(5, 5); room = g.evaluate('TT.net.room')
    def join(url, name):
        h = b.new_context(**PH).new_page(); h.on('pageerror', lambda e: errs.append(name + ' ' + str(e)))
        if name == 'Far' and stills: h.add_init_script('delete window.RTCPeerConnection')
        for _ in range(12):
            try: h.goto(url, timeout=15000); break
            except Exception as e: err = str(e)[:90]; time.sleep(2)
        else: raise SystemExit('cannot open the link: ' + err)
        h.wait_for_selector('#go', state='visible'); h.fill('#name', name); h.click('#go'); h.wait_for_function('TT.pad.seat>=0'); return h
    h = join(f'http://localhost:{PT}/p?{room}', 'Near'); time.sleep(.5); h.screenshot(path='test/shots/far_menu.png'); t = time.time(); h.click('#mshare'); h.wait_for_function("document.getElementById('slink').textContent.includes('trycloudflare')", timeout=75000); print('link in %.1fs' % (time.time() - t))
    h.screenshot(path='test/shots/far_share.png'); h.click('#scopy'); ck(h.inner_text('#scopy') == 'Copied', 'the link can be copied'); url = 'https://' + h.inner_text('#slink'); h.click('#sshut'); time.sleep(.6); g.screenshot(path='test/shots/far_lobby.png')
    f = join(url, 'Far'); ck(f.evaluate('isSecureContext'), 'the friend is on https'); time.sleep(.5)
    f.click('#mgo'); g.wait_for_function("TT.ui.state().slots.filter(s=>s&&s.ready).length==1"); h.click('#mgo'); time.sleep(1.5)
    if g.evaluate('TT.ui.state().screen') == 'join': h.click('#mgo')
    g.wait_for_function("TT.ui.state().screen==='pick'"); time.sleep(.4); pick(g, 'hockey', 'centerice'); g.click('[data-f=play]'); time.sleep(.8)
    h.click('.sidepick button:nth-child(1)'); f.click('.sidepick button:nth-child(2)'); time.sleep(.6); h.click('#mgo'); g.wait_for_function("TT.ui.state().screen==='play'"); time.sleep(5)
    a = f.evaluate('TT.watch.state'); time.sleep(4); c = f.evaluate('TT.watch.state'); print(a, c)
    ck(c['stills'] == stills, 'live video' if not stills else 'still pictures'); ck(h.evaluate("!document.body.classList.contains('watch')"), 'the phone in the room keeps its plain controller')
    fps = f.evaluate("""async()=>{const v=document.getElementById('tv');if(v.requestVideoFrameCallback&&v.srcObject){let n=0;const t=performance.now();return new Promise(r=>{const k=()=>{n++;performance.now()-t>3000?r(n/3):v.requestVideoFrameCallback(k)};v.requestVideoFrameCallback(k);setTimeout(()=>r(n/3),4000)})}const a=TT.watch.state.frames;await new Promise(r=>setTimeout(r,3000));return(TT.watch.state.frames-a)/3}"""); ck(fps > (24 if not stills else 6), 'pictures a second on the phone: %.0f' % fps)
    f.screenshot(path='test/shots/far_drive%s.png' % ('_stills' if stills else '')); f.set_viewport_size({'width': 390, 'height': 700}); time.sleep(.6); f.screenshot(path='test/shots/far_drive_tall.png'); f.set_viewport_size({'width': 844, 'height': 390}); g.screenshot(path='test/shots/far_game.png'); time.sleep(.3)
    ME = "TT.game.w.tubs[TT.game.opts.seats.findIndex(s=>s.src==='p%d')]" % f.evaluate('TT.pad.seat'); ck(g.evaluate(ME + '.bot==null'), 'the friend drives, not a bot')
    f.mouse.move(150, 240); f.mouse.down(); f.mouse.move(230, 240); t = time.time(); g.wait_for_function(ME + '.input.x>.9', polling=5, timeout=4000); print('stick reached the game in %.0f ms (phone round trip %.0f ms)' % ((time.time() - t) * 1000, f.evaluate('TT.pad.rtt'))); f.mouse.up()
    print('laptop fps %.0f' % g.evaluate("new Promise(r=>{let n=0;const t=performance.now(),k=()=>{n++;performance.now()-t>2000?r(n/2):requestAnimationFrame(k)};k()})")); ck(not errs, 'no page errors ' + str(errs[:3])); b.close()
finally: srv.terminate(); srv.wait(5)
sys.exit(bool(bad))
