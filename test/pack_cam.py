# The camera that follows the players: everyone driven by a person stays in shot, it moves smoothly, and gets close when they are together. PORT=8895 python test/pack_cam.py
import os,sys,time,subprocess
HALF=int(sys.argv[1]) if len(sys.argv)>1 else -1
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8895'); srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2); bad=[]
def ck(c,m): print(('ok   ' if c else 'FAIL ')+m,flush=True); c or bad.append(m)
JS="""([mode,arena,n])=>{if(!window.V){const c=document.createElement('canvas');c.style.cssText='position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:9999';document.body.append(c);window.V=TT.createView(c)}
 const v=V,dt=1/60,w=TT.createWorld({arena,mode,seed:4,seats:Array.from({length:8},()=>({bot:1}))});for(let i=0;i<n;i++)w.tubs[i].human=1;v.load(w);const q={lost:0,frames:0,jump:0,min:9,sum:0,worst:''};let last=null;const real=TT.bot;
 for(let i=0;i<60*40&&w.phase!=='over';i++){TT.step(w,dt/2);TT.step(w,dt/2);w.events.length=0;w.tubs.forEach(t=>{if(t.human)t.bot=null});v.update(w,dt);w.tubs.forEach(t=>{if(t.human)t.bot=1});v.cam.updateMatrixWorld();if(w.phase!=='play'){last=null;continue}
  q.frames++;q.min=Math.min(q.min,v.close);q.sum+=v.close;for(const t of w.tubs)if(t.human&&t.state==='drive'&&Math.abs(t.y)<1){t.seen=(t.seen||0)+1;const p=v.project(t.x,1,t.z);if(t.seen>60&&(p.x<10||p.x>innerWidth-10||p.y<10||p.y>innerHeight-10)){q.lost++;q.worst=[t.x,t.z,p.x,p.y].map(Math.round).join()}}else if(t.human)t.seen=0;
  const p=v.cam.position;if(last)q.jump=Math.max(q.jump,p.distanceTo(last));last=p.clone()}q.avg=+(q.sum/q.frames).toFixed(2);q.min=+q.min.toFixed(2);q.jump=+q.jump.toFixed(2);return q}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']); g=b.new_page(viewport={'width':1600,'height':900}); g.on('pageerror',lambda e:ck(False,'page error '+str(e))); g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui')
    for k,(mode,arena,n) in enumerate((('pearls','slab',1),('pearls','snake',2),('hockey','slab',2),('scrap','cheese',4),('hill','circuit',3),('flag','lanes',2),('overboard','pretzel',2),('ducks','waffle',1),('pearls','burrow',2))):
      if HALF>=0 and k%2!=HALF: continue
      q=g.evaluate(JS,[mode,arena,n]); print('    ',mode,arena,n,q); ck(q['lost']<=q['frames']*.004,f'{mode} {arena}: players stay in shot'); ck(q['jump']<2.2*1.75,'and no jumps'); 
      if n==1 and mode=='pearls': ck(q['avg']<.7,'one player alone is seen close')
finally: srv.kill()
sys.exit(bool(bad))
