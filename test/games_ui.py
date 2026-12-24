# The newer modes in the real shell: the pick screen (18 modes, Solo or Teams) by keyboard alone, player cards, results, and the phone menu and badge.
# PORT=8841 python test/games_ui.py [part ...]   parts: menu hud hud:own,hill phone     Shots go to test/shots/games_*.png
import subprocess, os, sys, time
from playwright.sync_api import sync_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PT=os.environ.get('PORT','8841'); SH=R+'/test/shots/games_'; parts=sys.argv[1:] or ['menu','hud','phone']; bad=[]; errs=[]
def ck(ok,what): print('ok  ' if ok else 'FAIL',what,flush=True); ok or bad.append(what)
srv=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.PIPE,text=True); time.sleep(1.2)
OVER="""b=>{const q=b||document,out=[];for(const e of q.querySelectorAll('.sign,.step,.pc,.words button,.mstep,.tg,.clock')){if(!e.offsetParent||e.closest('.arenas'))continue;const r=e.getBoundingClientRect();if(r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1)out.push('off screen: '+e.textContent.trim().slice(0,30));if(e.scrollWidth>e.clientWidth+2&&!e.matches('.pc'))out.push('text cut: '+e.textContent.trim().slice(0,30))}return out}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio'])
    def page(w,h,**k):
      c=b.new_context(viewport={'width':w,'height':h},**k); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.on('console',lambda m:m.type=='error' and errs.append(m.text)); return g
    st=lambda g:g.evaluate('TT.ui.state()')
    def host(w=1366,h=768): g=page(w,h); g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui'); time.sleep(.5); return g
    if 'menu' in parts:
      for W,H in ((1366,768),(1920,1080)):
        g=host(W,H); K=lambda k,n=1:[(g.keyboard.press(k),time.sleep(.06)) for _ in range(n)]
        K('Enter',3); time.sleep(.9); ck(st(g)['screen']=='pick','keyboard reaches the pick screen'); n=g.evaluate('Object.keys(TT.modes).length'); ck(n==24,f"{n} modes")
        ids=g.evaluate('Object.keys(TT.modes)'); was=st(g)['pick']; K('ArrowLeft',5); K('ArrowUp',12); K('ArrowLeft'); seen=[]
        for r in range(9): # three across, the last one on a row of its own
          for c in range(3 if r<8 else 1): seen.append(st(g)['focus'][2:]); K('ArrowRight') if c<2 and r<8 else None
          K('ArrowLeft',2) if r<8 else None; K('ArrowDown')
        ck(st(g)['pick']==was,'moving about picks nothing'); ids=['mix']+ids; seen=[x for x in dict.fromkeys(seen) if x in ids]
        ck(sorted(seen)==sorted(ids),'arrows reach every mode: '+str(len(set(seen)))); 
        ids.remove('mix'); g.mouse.move(5,5); bx=g.locator('[data-f=m-gull]').bounding_box(); g.mouse.move(bx['x']+20,bx['y']+10,steps=4); mb=g.locator('.arenas .sign').nth(3).bounding_box(); g.mouse.move(mb['x']+30,mb['y']+30,steps=6); time.sleep(.5); ck(st(g)['pick']==was,'hovering picks nothing'); g.mouse.click(bx['x']+20,bx['y']+10); time.sleep(.1); ck(st(g)['pick']['mode']=='gull','a click picks'); g.mouse.move(5,5)
        for m in ids:
          g.evaluate("m=>{const b=document.querySelector(`[data-f=\"m-${m}\"]`);b.dispatchEvent(new MouseEvent('click',{bubbles:true}))}",m); bb=g.evaluate(OVER,None)
          if bb: ck(False,f'{W} {m} '+str(bb))
        ck(g.evaluate("document.querySelector('.board').getBoundingClientRect().top>document.querySelector('.pickhead').getBoundingClientRect().bottom"),'title and choices do not touch')
        ar=lambda:st(g)['pick']['arena']; tapm=lambda m:g.evaluate("m=>document.querySelector(`[data-f=\"m-${m}\"]`).dispatchEvent(new MouseEvent('click',{bubbles:true}))",m); g.evaluate("document.querySelector('[data-f=\"m-hill\"]').click()"); g.click('[data-f=a-pinball]'); tapm('scrap'); ck(ar()=='pinball','Scrap plays on the same maps'); tapm('wreck'); ck(ar()=='pinball','and Wreckers'); tapm('hill'); ck(ar()=='pinball','the map picked by hand comes back')
        # A pad has no Tab: with arrows alone, from the first, middle and last map, every control below must be reachable and nothing picked may change.
        for m in ('own','overboard'):
          tapm(m); maps=g.evaluate("[...document.querySelectorAll('.arenas .sign')].map(b=>b.dataset.f)")
          for f0 in (maps[0],maps[len(maps)//2],maps[-1]):
            want=['back']+(['sides'] if m=='own' else [])+['games','total','skill','play']+(['time'] if m=='own' else []); tapm(m); g.click(f'[data-f="{f0}"]'); g.evaluate("f=>document.querySelector(`[data-f=\"${f}\"]`).dispatchEvent(new PointerEvent('pointermove',{bubbles:true}))",f0); K('ArrowUp'); was=st(g)['pick']; at=st(g)['focus']; got=set(); [K('ArrowRight') for _ in range(8) if st(g)['focus'][:2]=='a-']; got.add(st(g)['focus'])
            for _ in range(len(want)+2): K('ArrowDown'); got.add(st(g)['focus'])
            now=st(g)['pick']; ck(got>=set(want),f'{m} from {at}: arrows alone reach {sorted(got)}'); ck(now==was and now['arena']==f0[2:],f'{m} from {f0}: the pick stays put'); [K('ArrowUp') for _ in range(9) if st(g)['focus'][:2]!='a-']; ck(st(g)['focus'][:2]=='a-','and up goes back to the maps')
        tapm('own')
        [K('ArrowRight') for _ in range(9) if st(g)['focus'][:2] in('m-','a-')]; foc=[]
        for _ in range(9):
          foc.append(st(g)['focus'])
          if foc[-1]=='sides': break
          K('ArrowDown')
        ck(foc[-1]=='sides','Sides can be reached: '+str(foc))
        was=st(g)['pick'].get('teams'); K('ArrowRight'); ck(bool(st(g)['pick'].get('teams'))!=bool(was),'left and right change Solo and Teams'); time.sleep(1); ck(g.evaluate('TT.game.w.mode.id+!!TT.game.w.mode.teams')=='own'+('false' if was else 'true'),'the picture behind follows')
        g.screenshot(path=f'{SH}pick_{W}.png'); g.context.close()
    hud=[x for x in parts if x.startswith('hud')]
    if hud:
      only=hud[0][4:].split(',') if ':' in hud[0] else None; g=host(); g.add_init_script('sessionStorage.clear()')
      SHOW="""([mode,arena,teams,cond])=>{const G=TT.game,S=TT.ui.state();localStorage.setItem('tt.pick',JSON.stringify({mode,arena,teams}));return 1}"""
      for mode,arena,teams,cond in (('own','slab',True,'w.clock>20'),('hill','pinball',False,'w.clock>14&&w.m.king>=0'),('flag','eye',False,"w.m.goals[0]+w.m.goals[1]>0"),('wreck','zigzag',True,'w.clock>25'),('scrap','lanes',False,'w.tubs.filter(t=>t.state=="out").length==3'),('fuse','peanut',False,'w.m.bombs.some(b=>b.t<1.6)'),('rust','pinball',False,'w.tubs.filter(t=>t.rust).length==4'),('wire','pits',True,'w.clock>20'),('buoy','zigzag',True,'w.clock>12&&w.m.buoys.filter(p=>Math.hypot(p.vx,p.vz)>14).length>1'),('pins','eye',False,'w.clock>15&&w.m.racks.some(r=>r.pins.some(p=>!p.up&&p.t<.3)&&r.pins.some(p=>p.up))'),('bays','pinball',False,'w.m.left<1.6&&w.m.stage>1'),('puffer','peanut',False,'w.clock>14&&w.m.air>6&&w.m.air<8.5')):
        if only and mode not in only: continue
        g.evaluate(SHOW,[mode,arena,teams,'']); g.reload(); g.wait_for_function('window.TT&&TT.ui'); time.sleep(.3); [(g.keyboard.press('Enter'),time.sleep(.08)) for _ in range(3)]; time.sleep(.8); g.keyboard.press('Space'); time.sleep(.4); [(g.evaluate("document.querySelector('.slider .rdy:not(.yes)')?.click()"),time.sleep(.1)) for _ in range(8) if st(g)['screen']=='sides']; time.sleep(.9)
        ck(g.evaluate('TT.game.w.mode.id')==mode and st(g)['screen']=='play',mode+' starts')
        ok=g.evaluate("""async cond=>{const G=TT.game,w=G.w,f=new Function('w','return '+cond);w.tubs.forEach(t=>t.bot=t.bot==null?1:t.bot);const go=n=>{for(let i=0;i<n&&!f(w)&&w.phase!=='over';i++)TT.step(w,1/120)};while(!f(w)&&w.phase!=='over'){go(240);await new Promise(r=>requestAnimationFrame(r))}return w.phase!=='over'}""",cond)
        time.sleep(1.1 if mode in ('rust','hill') else .35); g.screenshot(path=f'{SH}hud_{mode}.png'); o=g.evaluate(OVER,None); ck(ok and not o,f'{mode} cards fit '+str(o))
        g.evaluate("""async()=>{const w=TT.game.w;while(w.phase!=='over'){for(let i=0;i<1200&&w.phase!=='over';i++)TT.step(w,1/120);await new Promise(r=>requestAnimationFrame(r))}}"""); g.wait_for_function("TT.ui.state().screen=='results'",timeout=9000); time.sleep(.2); g.screenshot(path=f'{SH}end_{mode}.png'); v=g.evaluate("[...document.querySelectorAll('.rank .v')].map(e=>e.textContent)"); ck(all(x!='' for x in v),f'{mode} results have a number for everyone: '+' '.join(v))
      g.context.close()
    if 'phone' in parts:
      h=host(); h.wait_for_function('TT.net.room'); a=page(390,664,has_touch=True,is_mobile=True); a.goto('http://localhost:'+PT+'/p?'+h.evaluate('TT.net.room')); a.wait_for_selector('#go',state='visible'); a.fill('#name','Ana'); a.click('#go'); a.wait_for_function("document.body.dataset.s=='menu'",timeout=8000); time.sleep(.3); a.evaluate("document.getElementById('mgo').click()"); a.wait_for_selector('.pgame'); time.sleep(.2)
      fits=lambda:a.evaluate("(()=>{const b=document.getElementById('mbody');return b.scrollHeight<=b.clientHeight+1&&![...b.querySelectorAll('button,.mstep,.mstep b,.mstep span')].some(e=>e.scrollWidth>e.clientWidth+1)})()"); tap=lambda t:(a.evaluate("t=>[...document.querySelectorAll('#menu button')].find(b=>b.textContent==t).click()",t),time.sleep(.35))
      a.evaluate("document.querySelector('.pgame').click()"); time.sleep(.2); [(a.set_viewport_size({'width':w,'height':hh}),time.sleep(.25),ck(fits() or name=='small',f'game list fits {w}x{hh}'),a.screenshot(path=f'{SH}phone_games_{name}.png')) for name,w,hh in (('upright',390,664),('small',360,600),('wide',844,340),('smallwide',667,320))]; tap('Own the Puck'); a.evaluate("document.querySelector('.pmap').click()"); time.sleep(.5); [(a.set_viewport_size({'width':w,'height':hh}),time.sleep(.3),a.screenshot(path=f'{SH}phone_maps_{name}.png')) for name,w,hh in (('upright',390,664),('wide',844,340))]; mp=a.evaluate("document.querySelectorAll('.mapgrid button')[2].innerText"); a.evaluate("document.querySelectorAll('.mapgrid button')[2].click()"); time.sleep(.4); ck(h.evaluate('TT.arenas[TT.ui.state().pick.arena].name')==mp,'phone picks a map'); ck(st(h)['pick']['mode']=='own','phone picks a mode'); was=bool(st(h)['pick'].get('teams')); a.evaluate("document.querySelector('[aria-label=\"more Sides\"]').click()"); time.sleep(.4); ck(bool(st(h)['pick'].get('teams'))!=was,'phone changes Solo and Teams'); 
      if not st(h)['pick'].get('teams'): a.evaluate("document.querySelector('[aria-label=\"more Sides\"]').click()"); time.sleep(.4)
      for name,w,hh in (('upright',390,664),('small',360,600),('wide',844,340),('smallwide',667,320)): a.set_viewport_size({'width':w,'height':hh}); time.sleep(.25); ck(fits(),f'phone menu fits {w}x{hh}'); a.screenshot(path=f'{SH}phone_{name}.png')
      a.set_viewport_size({'width':390,'height':664}); a.evaluate("document.getElementById('mgo').click()"); h.wait_for_function("TT.ui.state().screen=='sides'"); time.sleep(.4); [ (h.evaluate("document.querySelector('.slider .rdy:not(.yes)')?.click()"), time.sleep(.1)) for _ in range(8)]; h.wait_for_function("TT.ui.state().screen=='play'"); ck(h.evaluate("TT.game.w.mode.teams&&TT.game.w.mode.id=='own'"),'phone starts Own the Puck in teams')
      h.evaluate("()=>{const w=TT.game.w;w.phaseT=.01}"); time.sleep(.4); h.evaluate("()=>{const w=TT.game.w,t=w.tubs[0];t.fx.magnet=7;w.emit('power',{id:0,gives:'magnet',x:t.x,z:t.z})}"); time.sleep(.5); ck(a.evaluate("document.getElementById('power').className")=='on','phone shows the magnet'); a.screenshot(path=SH+'pad_upright.png'); a.set_viewport_size({'width':844,'height':340}); time.sleep(.2); a.screenshot(path=SH+'pad_wide.png'); h.screenshot(path=SH+'magnet.png')
    b.close()
finally: srv.kill()
print('errors',errs); print(len(bad),'failed'); sys.exit(1 if bad or errs else 0)
