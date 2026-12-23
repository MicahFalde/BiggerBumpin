# Line-up of all eight drivers at game distance, close-ups, a menu preview, item effects, and a live match with fps.
#   PORT=8813 python test/tubs_lineup.py   -> test/shots/tubs_*.png
import subprocess, os, time
from playwright.sync_api import sync_playwright
PT = os.environ.get('PORT', '8813'); R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S = os.path.join(R, 'test', 'shots'); os.makedirs(S, exist_ok=True)
srv = subprocess.Popen(['node', 'server.js'], cwd=R, env={**os.environ, 'PORT': PT}, stdout=subprocess.DEVNULL); time.sleep(1); errs = []
SETUP = '''(o)=>{const G=TT.game;G.start({arena:'carousel',mode:'overboard',items:o.items,seats:Array.from({length:8},(_,i)=>({name:'D'+i,driver:i,tub:o.paint?{a:i,b:(i+3)%10,p:i%6,f:(i%5)+1}:null,bot:1}))});G.paused=true;
 const w=G.w;w.phase='play';w.walls=[];w.tubs.forEach((t,i)=>Object.assign(t,{x:(i-3.5)*o.gap,z:o.z==null?9:o.z,a:o.a==null?Math.PI/2:o.a,vx:0,vz:0,state:'drive'}));
 for(let k=0;k<200;k++)G.view.update(w,1/60);G.view.render();}'''
try:
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
        g = b.new_page(viewport={'width': 1366, 'height': 768}); g.on('console', lambda m: m.type == 'error' and errs.append(m.text)); g.on('pageerror', lambda e: errs.append(str(e)))
        g.goto('http://localhost:' + PT); time.sleep(1)
        g.evaluate(SETUP, {'gap': 3, 'paint': False, 'items': False}); g.screenshot(path=S + '/tubs_lineup.png')
        g.evaluate(SETUP, {'gap': 3, 'paint': True, 'items': False, 'a': 0.6}); g.screenshot(path=S + '/tubs_lineup_paint.png')
        # close-up: same scene, camera pulled in
        for half, name in [(0, 'a'), (1, 'b')]:
            g.evaluate('''(h)=>{const G=TT.game,v=G.view,w=G.w;w.tubs.forEach((t,i)=>Object.assign(t,{x:(i%4-1.5)*2.6,z:(Math.floor(i/4)===h?9:-40),a:Math.PI/2-0.5}));for(let k=0;k<30;k++)v.update(w,1/60);v.cam.position.set(1.2,5.6,16.8);v.cam.lookAt(0,1,9);v.render();}''', half)
            g.screenshot(path=S + '/tubs_close_' + name + '.png')
        g.evaluate('''()=>{const G=TT.game,v=G.view,w=G.w;w.tubs.forEach((t,i)=>Object.assign(t,{x:(i%4-1.5)*2.6,z:i<4?9:-40,a:-Math.PI/2-0.5}));for(let k=0;k<30;k++)v.update(w,1/60);v.cam.position.set(1.2,5.6,16.8);v.cam.lookAt(0,1,9);v.render();}'''); g.screenshot(path=S + '/tubs_back.png')
        # reactions: hit (even), boost (odd), one falling
        g.evaluate('''()=>{const G=TT.game,v=G.view,w=G.w;w.tubs.forEach((t,i)=>Object.assign(t,{x:(i%4-1.5)*2.6,z:(i<4?9:-40),a:Math.PI/2-0.5,boosting:false,vx:0,vz:0}));for(let k=0;k<5;k++)v.update(w,1/60);
          w.t+=1;w.tubs.forEach((t,i)=>{if(i%2===0){t.lastHitT=w.t;}else{t.boosting=true;t.vx=12;}});w.tubs[3].state='fall';for(let k=0;k<14;k++)v.update(w,1/60);v.cam.position.set(1.2,5.6,16.8);v.cam.lookAt(0,1,9);v.render();w.tubs[3].state='drive';}''')
        g.screenshot(path=S + '/tubs_react.png')
        # item effects on tubs and props
        g.evaluate('''()=>{const G=TT.game,v=G.view,w=G.w;w.tubs.forEach((t,i)=>Object.assign(t,{x:(i%4-1.5)*4,z:(i<4?6:12),a:0,vx:0,vz:0}));
          const T=w.tubs;T[0].fx.anchor=4;T[1].fx.float=3;T[2].fx.spring=5;T[3].fx.tangle=2;w.tubs.forEach(t=>TT.itemMods(t));
          w.addProp({kind:'pickup',x:-4,z:15,step(){}});w.addProp({kind:'pickup',x:4,z:15,step(){}});
          for(let k=0;k<10;k++)w.addProp({kind:'soap',owner:4,x:-9+k*.8,z:2+k*.3,r:1.3,life:6,spin:k,step(){}});
          w.addProp({kind:'kelp',owner:5,x:9,z:3,fly:0,life:5,step(){}});w.addProp({kind:'kelp',owner:5,x:7,z:1,fly:.5,life:5,step(){}});
          w.props.forEach(p=>p.age=1);v.event(w,{t:'horn',id:7,x:T[7].x,z:T[7].z});
          for(let k=0;k<20;k++)v.update(w,1/60);v.render();}''')
        g.screenshot(path=S + '/tubs_items_fx.png')
        g.evaluate('''()=>{const v=TT.game.view;v.cam.position.set(0,13,24);v.cam.lookAt(0,0,8);v.render();}'''); g.screenshot(path=S + '/tubs_items_close.png')
        # preview turntable
        g.evaluate('''()=>{const c=document.createElement('canvas');c.id='pv';c.style.cssText='position:fixed;right:20px;top:20px;width:300px;height:300px;background:#8fd3e8;z-index:9';document.body.appendChild(c);window.pv=TT.tubPreview(c,3,{a:2,b:7,p:4,f:3});}''')
        time.sleep(1.2); g.locator('#pv').screenshot(path=S + '/tubs_preview.png')
        g.evaluate('pv.set(7,{a:1,b:6,p:2,f:4})'); time.sleep(.8); g.locator('#pv').screenshot(path=S + '/tubs_preview2.png'); g.evaluate('pv.stop();document.getElementById("pv").remove()')
        # live bot match with items: fps and a mid-match frame
        g.evaluate('''()=>{TT.game.start({arena:'carousel',mode:'overboard',seats:Array.from({length:8},(_,i)=>({name:'B'+i,driver:i,bot:2}))});}''')
        time.sleep(12); g.screenshot(path=S + '/tubs_match.png')
        fps = g.evaluate('new Promise(r=>{let n=0,t=performance.now();(function f(){n++;performance.now()-t<3000?requestAnimationFrame(f):r(n/3)})()})')
        info = g.evaluate('({calls:TT.game.view.renderer.info.render.calls,tris:TT.game.view.renderer.info.render.triangles,geos:TT.game.view.renderer.info.memory.geometries,uses:TT.game.w.props.length})')
        time.sleep(8); g.screenshot(path=S + '/tubs_match2.png')
        print('fps', fps, info, 'errors', errs); b.close()
finally:
    srv.kill()
