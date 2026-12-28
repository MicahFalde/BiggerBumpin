# Picking teams: two controllers with only B, the triggers and the stick, and a phone. PORT=8870 python test/sides.py
import os,sys,time,json,subprocess,urllib.request
from playwright.sync_api import sync_playwright
from steps import pick
PT=os.environ.get('PORT','8870'); srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2); bad=[]; errs=[]; SH='test/shots/sd_'
def ck(c,m): print('ok  ' if c else 'FAIL',m,flush=True); c or bad.append(m)
B,LT,RT=1,6,7; UP,DOWN,LEFT,RIGHT=(1,-1),(1,1),(0,-1),(0,1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='msedge',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--force_high_performance_gpu']); g=b.new_page(viewport={'width':1366,'height':768}); g.on('pageerror',lambda e:errs.append(str(e)))
    g.add_init_script("""window.P={};navigator.getGamepads=()=>{const a=[null,null,null,null,null,null];for(const i in P)a[i]=P[i];return a};
      window.mk=i=>{P[i]={index:i,id:'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02e0)',mapping:'standard',connected:true,timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),vibrationActuator:{playEffect(){return Promise.resolve()}}};dispatchEvent(new Event('gamepadconnected'))};""")
    g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui&&TT.net.room'); time.sleep(.6); st=lambda:g.evaluate('TT.ui.state()')
    def tap(i,k,n=1):
      for _ in range(n): g.evaluate('([i,k])=>P[i].buttons[k].pressed=true',[i,k]); time.sleep(.05); g.evaluate('([i,k])=>P[i].buttons[k].pressed=false',[i,k]); time.sleep(.05)
    who=lambda:[(s['src'],s['name']) for s in st()['slots'] if s]
    def push(i,d,n=1):
      for _ in range(n): g.evaluate('([i,a,v])=>P[i].axes[a]=v',[i,*d]); time.sleep(.05); g.evaluate('([i,a])=>P[i].axes[a]=0',[i,d[0]]); time.sleep(.05)
    rd=lambda:g.evaluate("document.querySelectorAll('.seat .rdy.yes').length"); typing=lambda:g.evaluate("document.querySelectorAll('.seat.typing').length"); goto=lambda t:g.evaluate("t=>TT.ui.go(t)",t)
    sl=lambda:{x['src']:(x.get('side'),bool(x.get('ready'))) for x in st()['slots'] if x}; scr=lambda:st()['screen']
    for i in (0,1): g.evaluate('i=>mk(i)',i); time.sleep(.1); tap(i,B); time.sleep(.1); [tap(i,LT) for _ in range(2) if typing()]
    c=b.new_context(viewport={'width':390,'height':664},has_touch=True,is_mobile=True); ph=c.new_page(); ph.on('pageerror',lambda e:errs.append('phone '+str(e))); ph.goto('http://localhost:'+PT+'/p?'+g.evaluate('TT.net.room')); ph.wait_for_selector('#go',state='visible'); ph.fill('#name','Pia'); ph.click('#go'); time.sleep(.8); ck(len(who())==3,'three people '+str(who()))
    tap(0,B); tap(1,B); ph.click('#mgo'); time.sleep(.9); ck(scr()=='pick','all ready'); pk=lambda m:pick(g,m)
    pk('overboard'); g.click('[data-f=play]'); time.sleep(.5); ck(scr()=='play','a solo game starts straight away'); g.evaluate("TT.ui.go('pick')"); time.sleep(.2)
    pk('hockey'); g.click('[data-f=play]'); time.sleep(.5); ck(scr()=='sides','a team game asks for sides'); g.screenshot(path=SH+'mid.png')
    push(0,LEFT); ck(sl()['g0'][0]==0,'stick left goes left'); push(0,RIGHT); ck(sl()['g0'][0] is None,'one right is the middle'); push(0,RIGHT); ck(sl()['g0'][0]==1,'one more is the right'); push(0,RIGHT); ck(sl()['g0'][0]==1,'and it stops there'); ck(sl()['g1'][0] is None,'nobody else moved')
    push(1,RIGHT); time.sleep(.2); go=lambda:g.evaluate("!!document.querySelector('[data-f=sidego]')"); ck(not go() and not g.evaluate("!!document.querySelector('.sides .rdy')"),'nobody readies up, and no Start while someone has no side'); tap(0,B); time.sleep(.5); ck(scr()=='sides','the captain waits for the phone'); g.screenshot(path=SH+'wait.png'); ph.screenshot(path=SH+'phone_wait.png')
    ph.click('.sidepick button:nth-child(2)'); time.sleep(.6); ph.screenshot(path=SH+'phone.png'); ck(sl()['p0'][0]==1,'the phone picks a side '+str(sl())); ck(scr()=='sides' and go(),'everyone has a side: Start is there, and nothing starts by itself'); ck(ph.evaluate("document.getElementById('mgo').textContent")=='' and 'starts the game' in ph.inner_text('#mbody'),'the phone says who starts'); g.screenshot(path=SH+'set.png')
    tap(1,B); time.sleep(.5); ck(scr()=='sides','only the captain starts'); push(0,LEFT); ck(not go(),'back to the middle takes Start away'); push(0,RIGHT)
    tap(0,B); time.sleep(1); ck(scr()=='play','the captain starts'); tm=g.evaluate("TT.game.w.tubs.map((t,i)=>[TT.game.opts.seats[i].src||'',t.team])"); ck(all(t==1 for s,t in tm if s) and sum(t for _,t in tm)==4 and len(tm)==8,'all three on Blue with one bot, four bots on Coral '+str(tm)); g.screenshot(path=SH+'play.png')
    tint=g.evaluate("[...document.querySelectorAll('#tags .tag')].map(e=>e.style.getPropertyValue('--s'))"); T=['#e4572e','#2a7de1']; me=[c for c,(q,_) in zip(tint,tm) if q]; ck(all(c==T[t] for c,(q,t) in zip(tint,tm) if not q) and len(set(me))==len(me) and not set(me)&set(T),'bots wear their side, each person a color of their own: '+str(tint))
    # next game: sides are kept, so the captain can start at once; the captain can back out
    g.evaluate("TT.game.w.phaseT=.01"); time.sleep(.4); g.wait_for_function("(()=>{const w=TT.game.w;if(w.phase==='play'&&w.m.left>.1){w.m.goals[1]=3;w.m.left=.05}return TT.ui.state().screen==='results'})()",timeout=25000); time.sleep(3.4); tap(0,RT); time.sleep(.5); print('after results',scr(),sl())
    ck(scr()=='sides' and sl()['g0']==(1,False) and sl()['p0']==(1,False) and go(),'sides are remembered and Start is ready'); tap(1,LT); ck(scr()=='sides','only the captain goes back'); tap(0,LT); time.sleep(.3); ck(scr()=='pick','the captain goes back with the left trigger')
    # alone, with one car: a bot to play against; B from the middle picks a side
    g.evaluate("TT.ui.go('title')"); c.close(); g.evaluate('sessionStorage.clear()'); g.reload(); g.wait_for_function('window.TT&&TT.ui&&TT.net.up'); time.sleep(.5); g.evaluate('mk(0)'); time.sleep(.1); tap(0,B); [tap(0,LT) for _ in range(2) if typing()]; tap(0,B); time.sleep(.8); ck(scr()=='pick' and len(who())==1,'alone '+str(who())); pk('flag'); [g.click('[data-f=total] [data-dir="-1"]') for _ in range(7)]; tap(0,RT) if st()['focus']=='play' else g.click('[data-f=play]'); time.sleep(.5); ck(scr()=='sides','sides again'); tap(0,B); time.sleep(.3); tap(0,B); time.sleep(.8); ck(scr()=='play' and g.evaluate("TT.game.w.tubs.map(t=>t.team).sort().join('')")=='01','B from the middle picks a side, and one bot plays the other')
    print('errors',errs); b.close()
finally: srv.kill()
print('FAILED '+'; '.join(bad) if bad else 'all passed'); sys.exit(bool(bad or errs))
