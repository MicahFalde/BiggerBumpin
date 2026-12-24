# Hockey and Beach Ball on the ice, as drawn: one shot each, with a car inside one goal and behind the other.
import os, subprocess, time
from playwright.sync_api import sync_playwright
from steps import pick
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PT=os.environ.get('PORT','8814'); srv=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2); errs=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']); g=b.new_page(viewport={'width':1366,'height':768}); g.set_default_timeout(8000)
    g.on('pageerror',lambda e:errs.append(str(e))); g.on('console',lambda m:m.type=='error' and errs.append(m.text)); g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui'); time.sleep(1)
    g.click('[data-f=party]'); time.sleep(.3); g.keyboard.press('ShiftLeft'); g.keyboard.press('Enter'); g.keyboard.press('ShiftLeft'); g.keyboard.press('Enter'); g.wait_for_function("TT.ui.state().screen=='pick'"); time.sleep(.2); print(g.evaluate('TT.ui.state().screen'))
    for name,mode in (('Hockey','hockey'),('Beach Ball','ball')):
      pick(g,mode,'slab'); g.click('[data-f=play]'); time.sleep(.5); g.keyboard.press('ShiftLeft'); g.keyboard.press('Enter'); g.wait_for_function("TT.game&&TT.game.w&&TT.game.w.phase==='play'"); time.sleep(1.5)
      g.evaluate("(()=>{const t=TT.game.w.tubs;Object.assign(t[0],{x:-21,z:0,vx:0,vz:0});Object.assign(t[1],{x:25.5,z:0,vx:0,vz:0})})()"); time.sleep(.12); g.screenshot(path=os.path.join(R,'test','shots',f'rink_{mode}.png'))
      g.evaluate('TT.endMatch(TT.game.w, TT.rank(TT.game.w,t=>-t.id))'); g.wait_for_function("TT.ui.state().screen==='results'"); time.sleep(3); g.click('.results .sign >> text=Change')
      time.sleep(.6)
    b.close()
finally: srv.kill()
print('errors',errs)
