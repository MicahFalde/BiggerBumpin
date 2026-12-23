# Stills of any match without the menus: PORT=8840 python test/look.py mode:arena[:teams] ... [@JS when to shoot] [size WxH]
# Bots play; the page is stepped until the @condition holds (w is the world), then one shot goes to test/shots/look_<mode>_<arena>[_teams].png
import subprocess, os, sys, time
from playwright.sync_api import sync_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PT=os.environ.get('PORT','8840'); args=sys.argv[1:]; W,H=1366,768; errs=[]
if args and args[-1][0].isdigit(): W,H=map(int,args.pop().split('x'))
srv=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']); g=b.new_page(viewport={'width':W,'height':H}); g.on('pageerror',lambda e:errs.append(str(e))); g.on('console',lambda m:m.type=='error' and errs.append(m.text))
    g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui'); time.sleep(.5); cond='w.clock>8'; n=0
    for a in args:
      if a[0]=='@': cond=a[1:]; continue
      m=a.split(':'); name='look_'+'_'.join(m[:3])+(f'_{n}' if len([x for x in args if x==a])>1 else ''); n+=1
      ok=g.evaluate("""async([mode,arena,teams,cond])=>{const f=new Function('w','e','return '+cond),seats=TT.DRIVERS.map((d,i)=>({slot:i,name:d.name,driver:i,bot:1,team:i%2,tub:{a:i,b:(i+3)%10,p:i%6,f:i%6}}));
        document.getElementById('ui').style.display='none';const G=TT.game;G.start({mode,arena,teams:!!teams,seats,seed:11});G.paused=true;const w=G.w;for(let i=0;i<120*200;i++){TT.step(w,1/120);const ev=w.events.slice();w.events.length=0;if(w.phase!=='count')for(const e of ev)G.view.event(w,e);if(i%4===0)G.view.update(w,1/30);if(w.phase==='play'&&f(w,ev)){for(let k=0;k<3;k++)G.view.update(w,1/60);G.view.render();return true}}return false}""",[m[0],m[1],m[2] if len(m)>2 else '',cond])
      g.wait_for_timeout(150); g.screenshot(path=f'{R}/test/shots/{name}.png'); print(name,ok,flush=True)
    b.close()
finally: srv.kill()
print('errors',errs); sys.exit(1 if errs else 0)
