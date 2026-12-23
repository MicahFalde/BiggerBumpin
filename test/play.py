# Real browser check: python test/play.py  -> screenshots in test/shots, one phone steering a tub.
import subprocess, os, json, urllib.request, time
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8798'); R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S=os.path.join(R,'test','shots'); os.makedirs(S,exist_ok=True)
srv=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1); errs=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    g=b.new_page(viewport={'width':1366,'height':768}); g.on('console',lambda m:m.type=='error' and errs.append(m.text)); g.on('pageerror',lambda e:errs.append(str(e))); g.goto('http://localhost:'+PT+'')
    room=json.load(urllib.request.urlopen('http://localhost:'+PT+'/room.json'))['room']
    c=b.new_context(viewport={'width':780,'height':360},has_touch=True,is_mobile=True); h=c.new_page(); h.on('pageerror',lambda e:errs.append('pad '+str(e))); h.goto('http://localhost:'+PT+'/p?'+room); h.wait_for_selector('#go',state='visible'); h.click('#go'); h.wait_for_function('TT.pad.seat>=0')
    g.click('#go'); time.sleep(3.6); a=g.evaluate('({x:TT.game.w.tubs[0].x,z:TT.game.w.tubs[0].z,n:TT.game.w.tubs[0].name,bot:TT.game.w.tubs[0].bot})')
    h.mouse.move(200,180); h.mouse.down(); h.mouse.move(120,180); time.sleep(.5); d=g.evaluate('({x:TT.game.w.tubs[0].x,vx:TT.game.w.tubs[0].vx,in:TT.game.w.tubs[0].input})'); g.screenshot(path=S+'/a.png')
    time.sleep(14); g.screenshot(path=S+'/b.png')
    fps=g.evaluate('new Promise(r=>{let n=0,t=performance.now();(function f(){n++;performance.now()-t<2000?requestAnimationFrame(f):r(n/2)})()})')
    
    g.evaluate('''()=>{window.pad={index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false})),vibrationActuator:{n:0,playEffect(){this.n++;return Promise.resolve()}}};navigator.getGamepads=()=>[window.pad]}''')
    tap=lambda n:(g.evaluate(f'pad.buttons[{n}].pressed=true'),time.sleep(.1),g.evaluate(f'pad.buttons[{n}].pressed=false'),time.sleep(.1)); tap(0); tap(9); time.sleep(3.3)
    g.evaluate('pad.axes[0]=-1;pad.buttons[0].pressed=true'); time.sleep(.3)
    print('xbox pad', g.evaluate("(()=>{const i=TT.game.opts.seats.findIndex(s=>s.src==='g0'),t=TT.game.w.tubs[i];return {seat:i,input:t.input,boosting:t.boosting}})()")); time.sleep(4); print('rumbles', g.evaluate('pad.vibrationActuator.n'))
    print(a,d,'fps',fps,'errors',errs); b.close()
finally: srv.kill()
