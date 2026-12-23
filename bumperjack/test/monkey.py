# A restless family: random keys, clicks, phone taps, refreshes and hang-ups all over the menus and matches. SEED=1 PORT=8854 SECS=70 python test/monkey.py
import os, random, subprocess, time
from playwright.sync_api import sync_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PT=os.environ.get('PORT','8854'); U='http://localhost:'+PT; seed=int(os.environ.get('SEED','1')); secs=float(os.environ.get('SECS','70')); rnd=random.Random(seed)
srv=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1); errs=[]; bad=[]; log=[]; seen={}
KEYS=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','Escape','Space','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','KeyM','KeyF','Backspace','Tab']
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']); g=b.new_page(viewport={'width':1366,'height':768}); g.set_default_timeout(4000)
    g.on('pageerror',lambda e:errs.append('tv '+str(e)+' after '+' '.join(log[-6:]))); g.on('dialog',lambda d:d.dismiss()); g.goto(U); g.wait_for_function('window.TT&&TT.ui&&TT.net.room'); room=g.evaluate('TT.net.room'); ph=[]
    def phone():
      w,h=rnd.choice([(390,664),(844,340),(360,560)]); f=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True).new_page(); f.set_default_timeout(3000); f.on('pageerror',lambda e:errs.append('phone '+str(e)+' after '+' '.join(log[-6:])))
      f.goto(U+'/p?'+room); f.wait_for_selector('#go',state='visible'); f.fill('#name',rnd.choice(['Al','Bo','Cy','Di','Wilhelmina Q'])); f.click('#go'); ph.append(f)
    def do(name,fn):
      log.append(name)
      try: fn()
      except Exception as e:
        m=str(e).split('\n')[0]
        if 'Timeout' not in m and 'detached' not in m and 'not visible' not in m: bad.append(name+': '+m[:160])
    def tap_phone():
      f=rnd.choice(ph); w=f.viewport_size; q=f.evaluate("()=>[...document.querySelectorAll('button')].filter(b=>b.offsetParent&&!b.disabled).map(b=>{const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,b.textContent]}).filter(r=>r[0]>0&&r[1]>0&&r[0]<innerWidth&&r[1]<innerHeight)")
      if q: x=rnd.choice(q); log.append('['+x[2][:14]+']'); f.touchscreen.tap(x[0],x[1])
      else: f.touchscreen.tap(rnd.random()*w['width'],rnd.random()*w['height'])
    def click_tv():
      q=g.evaluate("()=>[...document.querySelectorAll('[data-f],button,.sign')].filter(b=>b.offsetParent).map(b=>{const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,b.textContent.trim()]}).filter(r=>r[0]>0&&r[1]>0&&r[0]<innerWidth&&r[1]<innerHeight)")
      if q: x=rnd.choice(q); log.append('['+x[2][:14]+']'); g.mouse.click(x[0],x[1])
    end="()=>{const w=TT.game&&TT.game.w;if(w&&w.phase==='play')TT.endMatch(w,TT.rank(w,t=>t.score))}"
    t0=time.time(); n=0; lastwarm=0
    while time.time()-t0<secs and len(errs)<5:
      n+=1; r=rnd.random()
      if len(ph)<3 and r<.05: do('join',phone)
      elif r<.45: k=rnd.choice(KEYS); do(k,lambda:g.keyboard.press(k))
      elif r<.68: do('tv',click_tv)
      elif r<.9 and ph: do('tap',tap_phone)
      elif r<.91 and ph: f=rnd.choice(ph); do('phone-reload',lambda:f.reload())
      elif r<.915: do('tv-reload',lambda:(g.reload(),g.wait_for_function('window.TT&&TT.ui')))
      elif r<.925 and len(ph)>1: f=ph.pop(); do('phone-gone',lambda:f.context.close())
      elif r<.94: do('end',lambda:g.evaluate(end))
      else: time.sleep(rnd.random()*.4)
      s=g.evaluate("()=>{const s=TT.ui.state(),w=TT.game&&TT.game.w,v=document.documentElement;return [s.screen,s.layer,v.scrollWidth>innerWidth+1||v.scrollHeight>innerHeight+1,s.screen==='play'&&!(w&&w.phase)]}"); seen[s[0]]=seen.get(s[0],0)+1
      if s[2]: bad.append(f'page scrolls on {s[0]} after '+' '.join(log[-4:]))
      if s[3]: bad.append('play screen without a match after '+' '.join(log[-4:]))
      names=g.evaluate("()=>TT.ui.state().slots.filter(Boolean).map(s=>s.src).filter(Boolean)")
      if len(names)!=len(set(names)): bad.append('one controller in two seats after '+' '.join(log[-5:]))
    # whatever happened, a person can still get back into a match
    def alive():
      for _ in range(12):
        if g.evaluate("TT.ui.state().screen")=='title': return True
        g.keyboard.press('Escape'); time.sleep(.35)
        g.evaluate("()=>{const q=[...document.querySelectorAll('.sign,button')].find(b=>b.offsetParent&&/^(End game|Quit|Leave|Title|Finish|Home|Done)/.test(b.textContent.trim()));q&&q.click()}"); time.sleep(.3)
      return False
    ok=alive(); print('back to the title:',ok,'' if ok else g.evaluate('JSON.stringify(TT.ui.state())')[:500])
    if not ok: bad.append('could not get back to the title'); g.screenshot(path=R+f'/test/shots/monkey_{seed}.png')
    print(n,'actions, screens',seen); b.close()
finally: srv.kill()
print('errors',errs[:5]); print('bad',sorted(set(bad))[:12]); raise SystemExit(1 if errs or bad else 0)
