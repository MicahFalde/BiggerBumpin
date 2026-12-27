# The game and map picker with sixty-odd maps: on the laptop by keys, and on a phone. PORT=8856 python test/picker.py
import subprocess, os, sys, time
from playwright.sync_api import sync_playwright
from steps import pick
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PT=os.environ.get('PORT','8856'); SH=R+'/test/shots/pk_'; bad=[]; errs=[]
def ck(ok,what): print('ok  ' if ok else 'FAIL',what,flush=True); ok or bad.append(what)
srv=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2)
WHOLE="()=>{const l=document.querySelector('.arenas'),a=l.getBoundingClientRect();return [...l.children].every(e=>{const b=e.getBoundingClientRect();return b.bottom<=a.top+3||b.top>=a.bottom-3||b.top>=a.top-3&&b.bottom<=a.bottom+3})}"
FIT="()=>[...document.querySelectorAll('.pick .pane,.pick .crumb,.pick .opts>*')].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight+1})&&[...document.querySelectorAll('.arenas b,.modes b,.modes span')].every(e=>e.scrollWidth<=e.clientWidth+1)"
SEEN="()=>{const f=document.querySelector('.f'),l=f.closest('.arenas');if(!l)return true;const a=l.getBoundingClientRect(),b=f.getBoundingClientRect();return b.top>=a.top-4&&b.bottom<=a.bottom+4}"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio'])
    def page(w,h,**k): c=b.new_context(viewport={'width':w,'height':h},**k); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); return g
    g=page(1366,768); st=lambda:g.evaluate('TT.ui.state()'); g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui&&TT.net.room')
    a=page(360,600,has_touch=True,is_mobile=True); a.goto('http://localhost:'+PT+'/p?'+g.evaluate('TT.net.room')); a.wait_for_selector('#go',state='visible'); a.fill('#name','Ana'); a.click('#go'); a.wait_for_function("document.body.dataset.s=='menu'",timeout=8000)
    g.evaluate("TT.ui.go('pick')"); time.sleep(.6); pick(g,'hill'); g.click('[data-f=to-map]'); time.sleep(.6)
    for w,h in ((1366,768),(1280,720),(1920,1080),(1536,864)):
      g.set_viewport_size({'width':w,'height':h}); time.sleep(.5); ck(g.evaluate(FIT),f'{w}x{h} everything fits'); ck(g.evaluate(WHOLE),f'{w}x{h} whole rows only'); g.screenshot(path=f'{SH}{w}.png')
    g.set_viewport_size({'width':1366,'height':768}); time.sleep(.3); K=lambda k,n=1:[(g.keyboard.press(k),time.sleep(.03)) for _ in range(n)]
    K('ArrowUp',70); seen=set(); see=True
    for _ in range(14): K('ArrowDown'); f=st()['focus']; seen.add(f); see=see and g.evaluate(SEEN)
    ck(len([f for f in seen if f[:2]=='a-'])>11,'down walks through the whole list'); ck(see,'and the map in hand is always in view'); ck(g.evaluate(WHOLE),'still whole rows'); g.screenshot(path=SH+'end.png')
    K('Enter'); time.sleep(.3); s=st(); ck(not s['pick'].get('any') and s['stage']=='opts','choosing one near the bottom opens the options: '+str(s['pick']['arena'])); g.click('[data-f=to-map]'); time.sleep(.3); ck(g.evaluate(SEEN) and st()['focus']=='a-'+s['pick']['arena'],'and going back finds it again')
    n=g.evaluate("document.querySelectorAll('.arenas .thin').length"); ck(n>55,f'{n} maps on the laptop'); pick(g,'hill','any'); ck(st()['pick'].get('any'),'Any map can be chosen')
    a.wait_for_function("document.querySelector('.pmap')",timeout=6000); a.screenshot(path=SH+'phone.png'); a.click('.pmap'); time.sleep(.6); n=a.evaluate("document.querySelectorAll('.mapgrid button').length"); ck(n>55,f'{n} maps on the phone'); a.screenshot(path=SH+'phone_maps.png'); ck(a.evaluate("[...document.querySelectorAll('.mapgrid span')].every(e=>e.scrollWidth<=e.clientWidth+1)&&[...document.querySelectorAll('.mapgrid img')].slice(0,6).every(i=>i.naturalWidth>0)"),'names and pictures fit')
    a.click('.mapgrid button:has-text("Snail")'); time.sleep(.6); ck(st()['pick']['arena']=='snail','the phone picks a far one'); g.screenshot(path=SH+'snail.png'); a.click('.pmap'); time.sleep(.2); a.click('.mapgrid button:has-text("Any map")'); time.sleep(.6); ck(st()['pick']['any'],'and Any map'); a.click('.pgame'); time.sleep(.3); a.screenshot(path=SH+'phone_games.png'); a.click('#mgo'); time.sleep(.2)
    on=[]
    for _ in range(4): g.evaluate("TT.ui.go('pick')"); time.sleep(.2); pick(g); g.evaluate("document.querySelector('[data-f=play]').click()"); time.sleep(.7); on.append(g.evaluate('TT.game.w.arena.id'))
    ck(len(set(on))==4,'a different map every time '+str(on))
finally: srv.kill()
print('errors',errs,'bad',bad); sys.exit(bool(errs or bad))
