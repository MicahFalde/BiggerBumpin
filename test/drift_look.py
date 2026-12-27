# Drives a real drift with a controller and photographs it: smoke, sparks, both bursts. PORT=8893 python test/drift_look.py
import os,sys,time,subprocess
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':os.environ.get('PORT','8893')},stdout=subprocess.DEVNULL); time.sleep(1.2); bad=[]
def ck(c,m): print(('ok   ' if c else 'FAIL ')+m); c or bad.append(m)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--autoplay-policy=no-user-gesture-required']); g=b.new_page(viewport={'width':1600,'height':900}); er=[]; g.on('pageerror',lambda e:er.append(str(e)))
    g.add_init_script("window.P=[];window.mk=i=>P[i]={index:i,id:'Pad '+i,mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),timestamp:1};navigator.getGamepads=()=>P")
    g.goto('http://localhost:'+os.environ.get('PORT','8893')); g.wait_for_function('window.TT&&TT.ui'); g.evaluate("mk(0)"); time.sleep(.3)
    g.evaluate("()=>{const s=Array.from({length:8},(_,i)=>i?{bot:0,driver:i,paint:{a:i,b:(i+5)%10,p:i%6,f:i%6}}:{src:'g0',driver:3,paint:{a:0,b:2,p:3,f:3}});TT.ui.go('title');TT.game.start({arena:'slab',mode:'pearls',seats:s});window.E=[];const w=TT.game.w,em=w.emit;w.emit=(t,e)=>{E.push([t,e&&e.id,e&&e.k]);return em.call(w,t,e)};document.querySelectorAll('#ui').forEach(e=>e.style.visibility='hidden')}"); g.wait_for_function("TT.game.w.phase==='play'")
    g.evaluate("()=>{const w=TT.game.w;w.tubs.forEach((t,i)=>{if(i){t.x=-24+i*2.6;t.z=17;t.bot=null}else{t.x=-9;t.z=6;t.a=0}});P[0].axes[0]=1}"); time.sleep(.7); g.evaluate("()=>{P[0].buttons[7]={pressed:true,value:1};P[0].axes[0]=.35;P[0].axes[1]=-.94}")
    g.evaluate("()=>{window.H=setInterval(()=>{const t=TT.game.w.tubs[0],a=Math.atan2(t.vz,t.vx)-1.15;P[0].axes[0]=Math.cos(a);P[0].axes[1]=Math.sin(a)},16)}")  # always steering into the turn: one long circle
    for i in range(3): time.sleep(.5); g.screenshot(path=f'test/shots/drift_{i}.png')
    g.evaluate("P[0].buttons[7]={pressed:false,value:0}"); time.sleep(.12); g.screenshot(path='test/shots/drift_3.png'); time.sleep(.5); ev=g.evaluate('E.filter(e=>e[1]===0&&/drift|flare|turbo/.test(e[0]))'); print(ev)
    ck(any(e[0]=='flare' for e in ev),'the drift stores a burst'); ck(any(e[0]=='turbo' for e in ev),'and lets it go'); ck(not er,'no errors '+str(er[:2]))
finally: srv.kill()
from PIL import Image
o=Image.new('RGB',(1600,900))
for i in range(4): o.paste(Image.open(f'test/shots/drift_{i}.png').resize((800,450)),(i%2*800,i//2*450))
o.save('test/shots/drift.png'); sys.exit(bool(bad))
