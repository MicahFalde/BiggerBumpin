# One phone in a 4v4 hockey match in real Chrome; screenshots in test/shots.
import subprocess, os, json, urllib.request, time
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8797'); R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S=os.path.join(R,'test','shots'); os.makedirs(S,exist_ok=True)
srv=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1); errs=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']); g=b.new_page(viewport={'width':1366,'height':768})
    g.on('console',lambda m:m.type=='error' and errs.append(m.text)); g.on('pageerror',lambda e:errs.append(str(e))); g.goto('http://localhost:'+PT); time.sleep(.5)
    g.evaluate("TT.game.start({arena:'barge',mode:'hockey',seats:Array.from({length:8},(_,i)=>({name:'B'+i,driver:i,bot:1}))})"); time.sleep(3.5); g.screenshot(path=S+'/h1.png'); time.sleep(6); g.screenshot(path=S+'/h2.png'); time.sleep(8); g.screenshot(path=S+'/h3.png')
    print('goals',g.evaluate('TT.game.w.m.goals'),'fps',g.evaluate('new Promise(r=>{let n=0,t=performance.now();(function f(){n++;performance.now()-t<2000?requestAnimationFrame(f):r(n/2)})()})'),'errors',errs); b.close()
finally: srv.kill()
