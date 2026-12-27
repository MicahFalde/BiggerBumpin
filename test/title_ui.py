# The home screen: the QR code reads, the words stand clear of the scene, two controllers fit, nothing piles up going in and out, and the match behind comes back as it was.
#   PORT=9740 python test/title_ui.py [WxH]   -> test/shots/title_final_*.png
import os,sys,time,subprocess
import cv2, numpy as np
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','9740'); W,H=map(int,(sys.argv[1:] or ['1366x768'])[0].split('x')); SH='test/shots/title_final_'; srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2); bad=[]; er=[]
def ck(c,m): print(('ok   ' if c else 'FAIL ')+m,flush=True); c or bad.append(m)
def lum(p):
  f=lambda v:v/12.92 if v<=.03928 else ((v+.055)/1.055)**2.4
  return .2126*f(p[2]/255)+.7152*f(p[1]/255)+.0722*f(p[0]/255)
PADS="""window.P={};navigator.getGamepads=()=>{const a=[null,null,null,null];for(const i in P)a[i]=P[i];return a};window.mk=i=>{P[i]={index:i,id:'Xbox',mapping:'standard',connected:true,timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};dispatchEvent(new Event('gamepadconnected'))}"""
VIEW="()=>{const v=TT.game.view,c=v.cam;return JSON.stringify([v.room,v.foot,c.fov,c.near,c.far,c.aspect,v.scene.fog.near,v.scene.fog.far,v.scene.children.length,v.scene.children.filter(o=>o.isLight).map(l=>l.intensity),!!v.stage,TT.game.w&&TT.game.w.tubs.length])}"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--js-flags=--expose-gc','--enable-precise-memory-info'])
    g=b.new_page(viewport={'width':W,'height':H}); g.add_init_script(PADS); g.on('pageerror',lambda e:er.append(str(e))); g.on('console',lambda m:m.type in('error','warning') and er.append(m.text[:300])); g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui&&TT.net.room'); time.sleep(3)
    pic=f'{SH}{W}.png'; g.screenshot(path=pic); url=g.evaluate('TT.net.nets[0].url'); got=cv2.QRCodeDetector().detectAndDecode(cv2.imread(pic))[0]; ck(got==url,'the QR code reads from the screenshot '+got)
    i=cv2.imread(pic); q=np.float32([[0,0],[W,0],[W,H],[0,H]]); far=cv2.warpPerspective(i,cv2.getPerspectiveTransform(q,np.float32([[90,40],[W*1.5-20,0],[W*1.5-90,H*1.5-30],[0,H*1.5]])),(W*3//2,H*3//2)); far=cv2.GaussianBlur(far,(0,0),1.8); far=np.clip(far*.75+25+np.random.default_rng(1).normal(0,9,far.shape),0,255).astype('uint8'); ck(cv2.QRCodeDetector().detectAndDecode(far[H*5//6:,W:])[0]==url,'and from a slanted, soft, grainy photo of the screen')
    st=lambda:g.evaluate('TT.ui.state()'); K=lambda k:(g.keyboard.press(k),time.sleep(.35))
    boxes=g.evaluate("[...document.querySelectorAll('.menu svg')].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)})"); worst=99
    g.add_style_tag(content='.menu{visibility:hidden}')
    g.evaluate('TT.game.paused=true')
    for f in ('party','season','settings'): # every word in hand, all the way round the camera's drift
      for k in range(6):
        g.evaluate("f=>{TT.ui.state().focus!==f&&TT.ui.nav('kb','down');TT.game.view.stage.step(9.7)}",f); time.sleep(.15); g.screenshot(path=SH+f'bare{W}.png'); i=cv2.GaussianBlur(cv2.imread(SH+f'bare{W}.png'),(5,5),0)
        for (x0,y0,x1,y1),n in zip(boxes,('party','season','settings')): c=i[max(0,y0):y1,max(0,x0):x1].reshape(-1,3); l=sorted(map(lum,c[::7]))[int(len(c[::7])*.99)]; q=(lum((0x3d,0xb1,0xf5) if n==f else (0xe0,0xef,0xf6))+.05)/(l+.05); worst=min(worst,q); q<3 and print('     ',f'{n} {q:.1f} with {f} in hand, view {k}')
    g.evaluate("TT.game.paused=false;TT.ui.nav('kb','up');TT.ui.nav('kb','up')")
    os.remove(SH+f'bare{W}.png'); g.evaluate("document.head.lastElementChild.remove()"); ck(worst>=3,f'menu words stand clear of the scene, worst {worst:.1f}:1')
    for k,w in (('ArrowDown','season'),('ArrowDown','settings'),('ArrowUp','season'),('ArrowUp','party')): K(k); ck(st()['focus']==w,k+' to '+w)
    g.mouse.move(W/2,20); g.mouse.move(*[(boxes[1][0]+boxes[1][2])/2,(boxes[1][1]+boxes[1][3])/2]); time.sleep(.4); ck(st()['focus']=='season','the mouse moves it too')
    out=[]; g.evaluate("TT.ui.go('settings')"); time.sleep(.4); first=g.evaluate(VIEW)
    g.evaluate('TT.game.paused=true') # the match held still, so only the home screen can add anything
    for i in range(60):
      g.evaluate("TT.ui.go('title')"); g.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))'); g.evaluate("TT.ui.go('settings')"); g.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))'); out.append(g.evaluate('()=>{gc();const q=TT.game.view.renderer.info;return [q.memory.geometries,q.memory.textures,q.programs.length,Math.round(performance.memory.usedJSHeapSize/1e6)]}'))
    print('geometries, textures, programs, MB after 3, 30 and 60 times',out[2],out[29],out[59]); ck(all(out[59][k]<=out[29][k]+2 for k in range(3)) and out[59][3]<=out[29][3]+6,'in and out 60 times, nothing piles up'); g.evaluate('TT.game.paused=false'); ck(g.evaluate(VIEW)==first and 'true' not in first,'the match behind is framed as before '+first)
    n=g.evaluate('TT.game.w.t'); time.sleep(.5); ck(g.evaluate('TT.game.w.t')>n,'and it is running')
    g.evaluate("TT.ui.go('title')"); time.sleep(.3)
    for i in (0,1): g.evaluate('i=>mk(i)',i); time.sleep(.2); g.evaluate('i=>{P[i].buttons[1].pressed=true}',i); time.sleep(.1); g.evaluate('i=>{P[i].buttons[1].pressed=false}',i); time.sleep(.3)
    ck(st()['screen']=='join' and len([s for s in st()['slots'] if s])==2,'two controllers sign in with B'); g.evaluate("TT.ui.go('title')"); time.sleep(.3); [g.evaluate("TT.ui.nav('kb','up')") for _ in range(2)]; g.mouse.move(W/2,20); time.sleep(1); g.screenshot(path=f'{SH}two_{W}.png')
    ck(g.evaluate("(()=>{const r=document.getElementById('cap');return !r.hidden&&r.getBoundingClientRect().right<=innerWidth})()"),'the captain shows at the top')
    c=b.new_context(viewport={'width':W,'height':H},reduced_motion='reduce'); q=c.new_page(); q.goto('http://localhost:'+PT); q.wait_for_function('window.TT&&TT.ui&&TT.net.room'); q.evaluate('TT.game.quality.stop=true'); time.sleep(1); f=lambda:q.evaluate("[TT.game.view.stage.cam.position.x,TT.game.view.stage.cam.position.y]"); a=f(); s1=q.screenshot(); time.sleep(1.5); ck(f()==a and q.screenshot()==s1,'reduced motion: a still picture')
    ck(not er,'no errors '+str(er[:3])); b.close()
finally: srv.kill()
print('FAILED '+'; '.join(bad) if bad else 'all ok'); sys.exit(bool(bad))
