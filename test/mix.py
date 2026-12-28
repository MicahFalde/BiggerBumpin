# Mix: a phone picks it, and a whole party plays a different game every time. PORT=8857 python test/mix.py
import subprocess, os, sys, time
from playwright.sync_api import sync_playwright
from steps import pick
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PT=os.environ.get('PORT','8857'); SH=R+'/test/shots/mix_'; bad=[]; errs=[]
def ck(ok,what): print('ok  ' if ok else 'FAIL',what,flush=True); ok or bad.append(what)
srv=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2)
CUT="()=>[...document.querySelectorAll('.sign,.step,.words button,.mstep,.go,.aim')].filter(e=>!e.closest('.arenas,.modes')).filter(e=>e.offsetParent||getComputedStyle(e).position=='fixed').filter(e=>{const r=e.getBoundingClientRect();return r.width&&(e.scrollWidth>e.clientWidth+2||r.left<0||r.right>innerWidth||r.bottom>innerHeight+1||r.top<0)}).map(e=>e.textContent)"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio'])
    def page(w,h,**k):
      c=b.new_context(viewport={'width':w,'height':h},**k); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); return g
    g=page(1366,768); st=lambda:g.evaluate('TT.ui.state()'); g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui&&TT.net.room')
    a=page(390,664,has_touch=True,is_mobile=True); a.goto('http://localhost:'+PT+'/p?'+g.evaluate('TT.net.room')); a.wait_for_selector('#go',state='visible'); a.fill('#name','Ana'); a.click('#go'); a.wait_for_function("document.body.dataset.s=='menu'",timeout=8000)
    game=lambda n:(a.click('.pgame'),a.click(f'.modes button:text-is("{n}")'),a.wait_for_function("n=>{const e=document.querySelector('.pgame b');return e&&e.textContent==n}",arg=n,timeout=5000)); g.evaluate("TT.ui.go('pick')"); a.wait_for_selector('.pgame'); game('Mix'); time.sleep(.3); ck(st()['pick'].get('mix')==True and st()['screen']=='pick','phone picks Mix'); 
    for n,(w,h) in {'upright':(390,664),'small':(360,600),'wide':(844,340),'smallwide':(667,320)}.items():
      a.set_viewport_size({'width':w,'height':h}); time.sleep(.2)
      for name in ('Own the Puck','Mix'):
        game(name); ck(not a.evaluate(CUT) and a.evaluate("(()=>{const m=document.getElementById('mbody');return m.scrollHeight<=m.clientHeight+1})()"),f'phone {n} fits with {name} '+str(a.evaluate(CUT))); a.screenshot(path=f'{SH}phone_{n}_{name[:3]}.png')
    a.set_viewport_size({'width':390,'height':664})
    for w,h in ((1366,768),(1920,1080)):
      g.set_viewport_size({'width':w,'height':h}); time.sleep(.4); ck(not g.evaluate(CUT),f'TV {w} fits '+str(g.evaluate(CUT))); g.screenshot(path=f'{SH}pick_{w}.png')
    K=lambda k:(g.keyboard.press(k),time.sleep(.08)); g.set_viewport_size({'width':1366,'height':768})
    pick(g,'overboard'); g.click('[data-f=to-game]'); time.sleep(.1); [K('ArrowUp') for _ in range(26) if st()['focus']!='m-mix']; K('Enter'); time.sleep(.2); ck(st()['pick'].get('mix')==True and st()['stage']=='opts','Mix is first in the list, and goes straight to the options'); g.click('[data-f=to-game]'); time.sleep(.1); [K('ArrowDown') for _ in range(9)]; ck(st()['pick'].get('mix')==True,'walking down the games chooses nothing')
    g.evaluate("document.querySelector('[data-f=\"m-mix\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); time.sleep(.2); a.wait_for_function("(document.querySelector('.pgame b')||{}).textContent=='Mix'"); a.click('#mgo'); seen=[]
    n=g.evaluate('TT.ui.state().games')
    for i in range(n):
      time.sleep(1); st()['screen']=='sides' and (a.click('.sidepick button'),time.sleep(.4),a.click('#mgo')); g.wait_for_function("TT.ui.state().screen=='play'",timeout=6000); time.sleep(.5); m=g.evaluate("[TT.game.w.mode.id,TT.game.w.arena.id,!!TT.game.w.mode.teams]"); seen.append(m); ck(g.evaluate("(()=>{const a=document.querySelector('.aim'),t=[...document.querySelectorAll('.tg,.clock:not(:empty)')];if(!a)return false;const r=a.getBoundingClientRect();return t.every(e=>{const q=e.getBoundingClientRect();return q.left>r.right||q.top>r.bottom})})()") and not g.evaluate(CUT),'sign up for '+str(m)); g.screenshot(path=f'{SH}aim_{i}.png')
      if i==1: g.evaluate("TT.game.w.phaseT=.01"); time.sleep(.4); ck(not g.evaluate("!!document.querySelector('.aim')"),'sign gone on Go')
      g.evaluate("async()=>{const w=TT.game.w;w.tubs.forEach(t=>t.bot=t.bot==null?1:t.bot);while(w.phase!=='over'){for(let i=0;i<1200&&w.phase!=='over';i++)TT.step(w,1/120);await new Promise(r=>requestAnimationFrame(r))}}"); g.wait_for_function("TT.ui.state().screen=='results'",timeout=9000)
      if i==2: g.reload(); g.wait_for_function('window.TT&&TT.ui&&TT.ui.state().screen=="pick"'); ck(st()['pick'].get('mix')==True and st()['party']['i']==3,'a refresh keeps the mix'); a.wait_for_function("document.getElementById('mgo').textContent.startsWith('Play 4')",timeout=9000); a.click('#mgo'); continue
      a.wait_for_function("['Next game','Leaderboard'].includes(document.getElementById('mgo').textContent)",timeout=9000); a.click('#mgo')
    g.wait_for_function("TT.ui.state().screen=='board'"); ck(len({m[0] for m in seen})==n,'every game different'); ck(all(x[1]!=y[1] or y[0] in('hockey','scrap','wreck') for x,y in zip(seen,seen[1:])),'map changes every time'); print(seen)
    a.wait_for_function("document.getElementById('mgo').textContent=='Play again'",timeout=9000); a.click('#mgo'); g.wait_for_function("['play','sides'].includes(TT.ui.state().screen)"); ck(g.evaluate("TT.ui.state().party.mix")==True,'play again is another mix')
finally: srv.kill()
print('errors',errs,'bad',bad); sys.exit(bool(errs or bad))
