# The two-car zoom, in a real browser: closer when they are close, wider as they part, both always in shot, no jumps, and off when it should be.
import os, sys, time, subprocess
from playwright.sync_api import sync_playwright
PORT = os.environ.get('PORT', '8890'); srv = subprocess.Popen(['node', 'server.js'], env={**os.environ, 'PORT': PORT}, stdout=subprocess.DEVNULL); time.sleep(1.2); bad = 0
def ck(ok, m):
    global bad; print('ok  ' if ok else 'FAIL', m); bad += not ok
JS = """([mode,arena,dists])=>{const c=document.createElement('canvas');c.style.cssText='position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:9999';document.body.append(c);const v=TT.createView(c),dt=1/60,out=[];
 const w=TT.createWorld({arena,mode,seed:3,items:false,seats:Array.from({length:6},()=>mode==='hill'?{bot:1}:{})});while(w.phase!=='play')TT.step(w,1/120);v.load(w);
 const seen=()=>w.tubs.filter(t=>t.state==='drive').every(t=>{const p=v.project(t.x,1,t.z);return p.x>20&&p.x<innerWidth-20&&p.y>40&&p.y<innerHeight*.9});
 const run=(name,n,f)=>{let ok=true,jump=0,last=null;for(let i=0;i<n;i++){f&&f(i*dt);v.update(w,dt);v.cam.updateMatrixWorld();ok=ok&&seen();const p=v.cam.position;if(last)jump=Math.max(jump,p.distanceTo(last));last=p.clone()}v.render();const y=v.cam.position.y;out.push({name,ok,jump:+jump.toFixed(2),y:+y.toFixed(1)})};
 const put=(d)=>{const[a,b]=w.tubs;a.x=-d/2;b.x=d/2;a.z=b.z=0};
 run('six cars',90);w.tubs.forEach((t,i)=>{if(i>1)t.state='out'});
 for(const d of dists){put(d);run('apart '+d,150)}
 run('racing',360,t=>{const[a,b]=w.tubs,s=Math.sin(t*3);a.x=-1.5-7*Math.abs(s);b.x=1.5+7*Math.abs(s);a.z=b.z=4*Math.sin(t*4)});
 put(3);run('together',150);window.V=v;window.W=w;return out}"""
LIVE = """([mode,arena])=>{const v=V,dt=1/60,q={lost:0,duel:0,jump:0,at:'',near:99,far:0,swings:0};let last=null,was=1;
 for(const seed of [1,2,3]){const w=TT.createWorld({arena,mode,seed,seats:Array.from({length:4},()=>({bot:2}))});v.load(w);last=null;for(let i=0;i<60*200&&w.phase!=='over';i++){TT.step(w,dt/2);TT.step(w,dt/2);w.events.length=0;if(w.phase==='count'){last=null;}
  v.update(w,dt);v.cam.updateMatrixWorld();if(v.close<1){q.duel++;q.near=Math.min(q.near,v.now.D);q.far=Math.max(q.far,v.now.D);for(const t of w.tubs)if(t.state==='drive'&&t.y>-.5&&t.y<2){const p=v.project(t.x,1,t.z);if(p.x<5||p.x>innerWidth-5||p.y<5||p.y>innerHeight*.93)q.lost++}}
  if((v.close<1)!==(was<1))q.swings++;was=v.close;const p=v.cam.position;if(last){const d=p.distanceTo(last);if(d>q.jump){q.jump=+d.toFixed(2);q.at=[seed,w.t.toFixed(1),w.phase,w.tubs.map(t=>t.state).join()].join(' ')}}last=p.clone()}}
 return q}"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'])
        for mode, arena in (('scrap', 'cogs'), ('overboard', 'slab'), ('fuse', 'peanut'), ('hill', 'snail')):
            g = b.new_page(viewport={'width': 1600, 'height': 900}); g.on('pageerror', lambda e: ck(False, 'page error ' + str(e))); g.goto('http://localhost:' + PORT); g.wait_for_function('window.TT&&TT.ui')
            r = {q['name']: q for q in g.evaluate(JS, [mode, arena, [3, 10, 18]])}; print(mode, arena, {k: q['y'] for k, q in r.items()}, 'fastest move a frame', max(q['jump'] for q in r.values())); g.screenshot(path=f'test/shots/duel_{mode}.png')
            ck(all(q['ok'] for k, q in r.items()), mode + ': both cars always in shot')
            if mode == 'hill': ck(abs(r['apart 3']['y'] - r['six cars']['y']) < .5, 'hill: not a knockout game, so no zoom')
            else: ck(r['apart 3']['y'] < .75 * r['six cars']['y'], mode + ': moves in on two close cars'); ck(r['apart 3']['y'] + 1.5 < r['apart 10']['y'] and r['apart 10']['y'] + 3 < r['apart 18']['y'], mode + ': backs out as they part')
            if mode != 'hill': # real matches between bots: falls, returns, hard hits
                q = g.evaluate(LIVE, [mode, arena]); print('   live', q); ck(q['lost'] == 0 and q['duel'] > 100, mode + ' live: nobody left out of shot'); ck(q['jump'] < 2.5 * 1.75, mode + ' live: the camera never jumps')
            g.close()
finally: srv.kill()
sys.exit(bad > 0)
