# A whole party run from phones alone, with everyone hammering their buttons. PORT=8797 python test/party.py
# Three phones, a 2-game party: no touch of the laptop after it opens. Checks results stay up, seats survive, refreshes come back.
import subprocess, os, sys, time
from playwright.sync_api import sync_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PT=os.environ.get('PORT','8797'); U='http://localhost:'+PT; SH=R+'/test/shots/party_'; bad=[]; errs=[]
def serve(): p=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1); return p
def ck(c,m): print(('ok   ' if c else 'FAIL ')+m); c or bad.append(m)
srv=serve()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11'])
    h=b.new_page(viewport={'width':1366,'height':768}); h.set_default_timeout(6000); h.on('pageerror',lambda e:errs.append('tv '+str(e))); h.goto(U); h.wait_for_function('window.TT&&TT.ui&&TT.net.room'); time.sleep(.6); h.screenshot(path=SH+'1_title.png')
    room=h.evaluate('TT.net.room'); st=lambda: h.evaluate('TT.ui.state()'); ph=[]
    def wait(f,m,s=6):
      t=time.time()
      while time.time()-t<s:
        if f(): return ck(True,m)
        time.sleep(.1)
      ck(False,m+' '+str({k:v for k,v in st().items() if k in('screen','layer','match')}))
    def phone(name,w=390,ht=664):
      f=b.new_context(viewport={'width':w,'height':ht},has_touch=True,is_mobile=True,device_scale_factor=2).new_page(); f.set_default_timeout(6000); f.on('pageerror',lambda e:errs.append(name+' '+str(e)))
      f.goto(U+'/p?'+room); f.wait_for_selector('#go',state='visible'); f.fill('#name',name); f.click('#go'); ph.append(f); time.sleep(.5); return f
    A=phone('Ana'); B=phone('Ben',844,340); C=phone('Pia')
    see=lambda f: f.evaluate("[document.body.dataset.s, document.getElementById('mgo').textContent, document.getElementById('mbody').innerText.replace(/\\n+/g,' | ')]")
    wait(lambda: st()['screen']=='join','TV shows the lobby once a phone joins'); wait(lambda: see(A)[0]=='menu','lead phone gets the menu'); h.screenshot(path=SH+'2_lobby.png')
    fits=lambda f:f.evaluate("(()=>{const b=document.getElementById('mbody');return b.scrollHeight<=b.clientHeight+1})()")
    ck(see(A)[1]=='Ready up' and 'Ben' in see(A)[2],'phones show Ready up and who is in '+str(see(A))); B.click('#mgo'); A.click('#mgo'); wait(lambda: see(A)[1]=='Ready','a phone shows it is ready'); time.sleep(.7); ck(st()['screen']=='join','two of three ready: still waiting'); A.screenshot(path=SH+'2_ready_phone.png'); B.screenshot(path=SH+'2_ready_wide.png'); h.screenshot(path=SH+'2_ready.png'); B.click('#mgo'); wait(lambda: see(B)[1]=='Ready up','and can take it back'); C.click('#mgo'); time.sleep(.7); ck(st()['screen']=='join','so it still waits'); B.click('#mgo'); wait(lambda: st()['screen']=='pick','everyone ready: on to the games'); A.wait_for_selector('.pgame')
    ck(fits(A),'phone menu fits upright'); A.set_viewport_size({'width':844,'height':340}); time.sleep(.2); ck(fits(A),'phone menu fits sideways'); A.set_viewport_size({'width':390,'height':664})
    ck(see(B)[1]=='' and 'Ana' in see(B)[2],'other phones see who starts: '+str(see(B)))
    A.click('.pgame'); A.click('text=Pearl Rush'); wait(lambda: st()['pick']['mode']=='pearls' and st()['screen']=='pick','phone picks the mode')
    A.click('.pmap'); A.click('text=Pinball'); wait(lambda: st()['pick']['arena']=='pinball','phone picks the arena')
    g=st()['games']; 
    while st()['games']>2:
      n=st()['games']; A.click('[aria-label="less Games"]'); t0=time.time()
      while st()['games']==n and time.time()-t0<3: time.sleep(.05)
    ck(st()['games']==2,'phone sets the number of games'); time.sleep(.3); A.screenshot(path=SH+'3_phone_menu.png'); A.set_viewport_size({'width':844,'height':340}); time.sleep(.2); A.screenshot(path=SH+'3_phone_menu_wide.png'); A.set_viewport_size({'width':390,'height':664}); h.screenshot(path=SH+'3_pick.png')
    A.click('#mgo'); wait(lambda: st()['screen']=='play','phone starts the game'); wait(lambda: all(see(f)[0]=='drive' for f in ph),'every phone turns into a controller')
    time.sleep(4)
    # refresh mid-match
    t0=h.evaluate('TT.game.w.clock'); B.reload(); wait(lambda: see(B)[0]=='drive' and h.evaluate('TT.net.seats[1].on'),'refreshed phone is driving again'); ck(st()['screen']=='play' and h.evaluate('TT.game.w.clock')>t0,'the match never stopped')
    D=phone('Late'); wait(lambda: h.evaluate("TT.game.opts.seats.some(s=>s.src==='p3')") and see(D)[0]=='drive','someone joining mid-match takes over a bot')
    C.click('#tag'); wait(lambda: st()['layer']=='pause','tapping your number pauses'); wait(lambda: see(A)[1]=='Resume','phone shows Resume'); A.screenshot(path=SH+'4_paused.png'); ck(see(B)[1]=='' and 'Ana can resume' in see(B)[2],'a phone that did not pause has no Resume '+str(see(B))); B.screenshot(path=SH+'4_paused_b.png'); C.click('#mgo'); wait(lambda: st()['layer'] is None and not h.evaluate('TT.game.paused'),'whoever paused resumes')
    def mash(f,s):
      for sel in ('#item','#boost'):
        q=f.evaluate("s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width]}",sel)
        if q[2]: f.touchscreen.tap(q[0],q[1])
    end="TT.endMatch(TT.game.w,TT.rank(TT.game.w,t=>TT.game.w.mode.hud(TT.game.w,t)))"
    h.evaluate(end); t=time.time(); seen=[]
    while time.time()-t<5:
      for f in ph: mash(f,0)
      s=st()['screen']; seen[-1:]!=[s] and seen.append(s)
    ck(seen==['play','results'],'mashing at match end leaves the results up: '+str(seen)); ck(sum(1 for s in st()['slots'] if s and s['src'][0]=='p')==4,'nobody lost their seat')
    wait(lambda: see(A)[1]=='Next game','lead phone offers Next game'); ck(see(B)[1]=='','others cannot skip it'); h.screenshot(path=SH+'5_results.png'); A.screenshot(path=SH+'5_phone_results.png')
    # refresh the TV between games, then restart the server
    pts=h.evaluate('TT.ui.state().party'); h.reload(); h.wait_for_function('window.TT&&TT.ui'); wait(lambda: st()['screen']=='pick' and st()['party'] and st()['party']['i']==1,'TV refresh keeps the party'); ck(h.evaluate('TT.ui.state().party')['rows']==pts['rows'],'points survive a TV refresh')
    srv.kill(); time.sleep(.5); srv=serve(); wait(lambda: all(see(f)[0]=='make' for f in ph),'after the game restarts, phones wait at Join',12); [(f.click('#go'),time.sleep(.3)) for f in ph]; wait(lambda: h.evaluate('TT.net.up') and sum(1 for k in h.evaluate('Object.values(TT.net.seats).map(s=>s.on)') if k)==4,'and one tap each puts everyone back',12)
    ck([h.evaluate(f'TT.net.seats[{i}].name') for i in range(4)]==['Ana','Ben','Pia','Late'],'and gets their own seat back')
    wait(lambda: see(A)[1]=='Play 2/2','phone offers game 2 of 2'); A.click('#mgo'); wait(lambda: st()['screen']=='play','game 2 starts'); time.sleep(4); h.evaluate(end)
    wait(lambda: see(A)[1]=='Leaderboard','last game leads to the leaderboard',10); A.click('#mgo'); wait(lambda: st()['screen']=='board','the party ends on the leaderboard'); wait(lambda: see(A)[1]=='Play again','phone offers Play again'); time.sleep(.6); h.screenshot(path=SH+'6_board.png'); B.screenshot(path=SH+'6_phone_board.png')
    A.click('#mgo'); wait(lambda: st()['screen']=='play' and st()['party']['i']==0,'Play again starts a fresh party')
    h.evaluate("(()=>{const x=document.getElementById('c').getContext('webgl2').getExtension('WEBGL_lose_context');x.loseContext();setTimeout(()=>x.restoreContext(),400)})()"); time.sleep(1.5); h.screenshot(path=SH+'7_after_gpu_reset.png')
    b.close()
except Exception as e: bad.append('stopped: '+str(e)[:300])
finally: srv.kill()
print('errors',errs); print('bad',bad); sys.exit(1 if bad or errs else 0)
