# Every mode through the real menus with the HUD on: PORT=8814 python test/shell_modes.py [1366x768] [mode name ...]
# Party, two keyboard players and six bots, mode button, arena button, Play. Shots: test/shots/hud_<size>_<mode>_{play,over}.png
import subprocess, os, sys, time
from playwright.sync_api import sync_playwright
from steps import pick
PT = os.environ.get('PORT', '8814'); R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S = os.path.join(R, 'test', 'shots'); os.makedirs(S, exist_ok=True)
args = sys.argv[1:]; size = args.pop(0) if args and 'x' in args[0] and args[0][0].isdigit() else '1366x768'; W, H = map(int, size.split('x'))
RUNS = [('Overboard', 'Zigzag'), ('Hockey', 'Slab'), ('Pearl Rush', 'Pinball'), ('Beach Ball', 'Eye'), ('Fresh Paint', 'Peanut'), ('Gull Trouble', 'Pits'),
        ('Own the Puck', 'Slab'), ('King of the Hill', 'Pits'), ('Capture the Flag', 'Eye'), ('Wreckers', 'Zigzag'), ('Scrap', 'Pinball'), ('Short Fuse', 'Peanut'), ('Rust', 'Eye')]
if args: RUNS = [r for r in RUNS if r[0] in args]
srv = subprocess.Popen(['node', 'server.js'], cwd=R, env={**os.environ, 'PORT': PT}, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT); time.sleep(1.2); errs, bad = [], []
CUT = '''() => [...document.querySelectorAll('#hud .nt, .rank span, .sign')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === 'hidden').map(e => e.textContent)'''
try:
  with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    g = b.new_page(viewport={'width': W, 'height': H}); g.on('console', lambda m: m.type == 'error' and errs.append(m.text)); g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto('http://localhost:' + PT); g.wait_for_function('window.TT && TT.ui'); time.sleep(.8)
    g.click('[data-f=party]'); time.sleep(.3); g.keyboard.press('ShiftLeft'); g.keyboard.press('Enter'); g.keyboard.press('ShiftLeft'); g.keyboard.press('Enter'); g.wait_for_function("TT.ui.state().screen=='pick'"); time.sleep(.2)
    for mode, arena in RUNS:
      pick(g,*g.evaluate('([m,a])=>[Object.values(TT.modes).find(x=>x.name===m).id,Object.values(TT.arenas).find(x=>x.name===a).id]',[mode,arena])); g.click('[data-f=play]'); time.sleep(.8); [(g.evaluate("(document.querySelector('.slider.mid [data-dir=\"1\"]')||document.querySelector('[data-f=sidego]'))?.click()"), time.sleep(.1)) for _ in range(8) if g.evaluate('TT.ui.state().screen') == 'sides']; time.sleep(7.7)
      st = g.evaluate('({s: TT.ui.state().screen, m: TT.game.w.mode.name, a: TT.game.w.arena.name, p: TT.game.w.phase, sc: TT.game.w.tubs.map(t => TT.game.w.mode.hud(TT.game.w, t))})'); print(st)
      if st['s'] != 'play' or st['m'] != mode or st['a'] != arena: bad.append(f'{mode}: wrong match {st}')
      cut = g.evaluate(CUT); cut and bad.append(f'{mode}: cut text {cut}')
      n = mode.replace(' ', '').lower(); g.screenshot(path=f'{S}/hud_{size}_{n}_play.png')
      g.evaluate("(() => { const w = TT.game.w; TT.endMatch(w, TT.rank(w, t => w.mode.hud(w, t))); })()"); g.wait_for_selector('.results', timeout=9000); time.sleep(3)
      cut = g.evaluate(CUT); cut and bad.append(f'{mode} results: cut text {cut}'); g.screenshot(path=f'{S}/hud_{size}_{n}_over.png'); g.locator('.results [data-act=finish]').count() and not g.locator('.results [data-act=change]').count() and (g.click('[data-act=finish]'), time.sleep(3)); g.click('[data-act=change]'); time.sleep(.4)
    b.close()
finally: srv.kill()
print('errors', errs); print('bad', bad); sys.exit(1 if errs or bad else 0)
