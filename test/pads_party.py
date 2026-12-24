# A whole evening on Xbox controllers alone, no mouse or keyboard: PORT=8861 python test/pads_party.py
# Three pretend controllers sit at browser numbers 1, 2 and 5 and are found in the order 2, 5, 1, the way Bluetooth ones turn up: nothing may confuse them.
import os,sys,time,json,subprocess,urllib.request
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8861'); srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2); bad=[]; errs=[]; SH='test/shots/pp_'
def ck(c,m): print('ok  ' if c else 'FAIL',m,flush=True); c or bad.append(m)
A,B,X,Y,MENU,UP,DOWN,LEFT,RIGHT=0,1,2,3,9,12,13,14,15
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='msedge',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--force_high_performance_gpu']); g=b.new_page(viewport={'width':1366,'height':768}); g.on('pageerror',lambda e:errs.append(str(e)))
    g.add_init_script("""window.P={};navigator.getGamepads=()=>{const a=[null,null,null,null,null,null];for(const i in P)a[i]=P[i];return a};
      window.mk=i=>{P[i]={index:i,id:'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02e0)',mapping:'standard',connected:true,timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),vibrationActuator:{playEffect(){return Promise.resolve()}}};dispatchEvent(new Event('gamepadconnected'))};""")
    g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui&&TT.net.room'); time.sleep(.6); st=lambda:g.evaluate('TT.ui.state()')
    def tap(i,k,n=1):
      for _ in range(n): g.evaluate('([i,k])=>P[i].buttons[k].pressed=true',[i,k]); time.sleep(.05); g.evaluate('([i,k])=>P[i].buttons[k].pressed=false',[i,k]); time.sleep(.05)
    def go_on(): # the same team game again: everybody readies up on the sides screen
      if st()['screen']=='sides': [(g.evaluate("document.querySelector('.slider .rdy:not(.yes)')?.click()"),time.sleep(.08)) for _ in range(8)]; time.sleep(.9)
    who=lambda:[(s['src'],s['name']) for s in st()['slots'] if s]
    for i in (2,5,1): g.evaluate('i=>mk(i)',i); time.sleep(.1)
    # a phone left over from last time must not walk in by itself
    c=b.new_context(viewport={'width':390,'height':664},has_touch=True,is_mobile=True); ph=c.new_page(); url='http://localhost:'+PT+'/p?'+g.evaluate('TT.net.room'); ph.goto(url); ph.wait_for_selector('#go',state='visible'); ph.fill('#name','Pia'); ph.click('#go'); time.sleep(.8); ck(any(n=='Pia' for _,n in who()),'a phone that joins gets a seat'); ck(st()['screen']=='join','and opens sign-up')
    g.evaluate("localStorage.removeItem('tt.names')"); g.reload(); g.wait_for_function('window.TT&&TT.ui&&TT.net.up'); time.sleep(1); ck(who()==[] and st()['screen']=='title','a fresh start has no phones in it'); ck(ph.evaluate("document.body.dataset.s")=='make','the phone waits at its Join screen'); 
    for i in (2,5,1): g.evaluate('i=>mk(i)',i); time.sleep(.1)
    # home -> sign-up
    tap(2,A); time.sleep(.3); ck(st()['screen']=='join' and len(who())==1,'A on Party opens sign-up and seats that controller '+str(who()))
    tap(5,A); tap(1,A); time.sleep(1.5); ck(len(who())==3 and len({s for s,_ in who()})==3,'three controllers, three seats, and they stay '+str(who())); g.screenshot(path=SH+'join.png')
    # names, two people at once
    def name(i,word):
      tap(i,A); at=0  # a controller without a name starts on Name
      for ch in word: k=ord(ch)-65; r0,c0,r1,c1=at//6,at%6,k//6,k%6; tap(i,DOWN if r1>r0 else UP,abs(r1-r0)); tap(i,RIGHT if c1>c0 else LEFT,abs(c1-c0)); tap(i,A); at=k
    name(5,'MAX'); name(1,'JO'); time.sleep(.2); g.screenshot(path=SH+'names.png'); tap(1,B); tap(1,A); tap(5,MENU); tap(1,MENU); time.sleep(.2); w=dict(who()); ck('Max' in w.values() and 'Jo' in w.values(),'names typed on two controllers at once '+str(w)); ck(st()['screen']=='join','Menu while typing only finishes the name')
    tap(2,RIGHT); tap(2,UP); d=[s['tub'] for s in st()['slots'] if s][0]['f']; tap(2,RIGHT); ck([s['tub'] for s in st()['slots'] if s][0]['f']!=d,'up from Ready changes the car'); tap(2,DOWN)
    rd=lambda:g.evaluate("document.querySelectorAll('.seat .rdy.yes').length"); tap(2,MENU); time.sleep(.1); ck(rd()==0,'Menu does not ready up'); tap(2,UP,3); tap(2,A,2); time.sleep(.1); ck(rd()==0,'nor does A'); tap(2,B); [tap(2,B) for _ in range(9) if g.evaluate("!!document.querySelector('.seat.typing')")]; tap(2,Y); time.sleep(.1); ck(rd()==1,'Y does'); tap(2,B); time.sleep(.1); ck(rd()==0 and len(who())==3,'B takes it back'); tap(2,UP,3); tap(2,Y); time.sleep(.1); ck(rd()==1,'Y works from any line of the card'); time.sleep(.6); tap(2,Y); g.keyboard.press('Space'); time.sleep(.7); ck(st()['screen']=='join','one person ready cannot move on, not even by pressing again'); tap(5,Y); time.sleep(.7); ck(st()['screen']=='join','two of three ready: still waiting'); g.screenshot(path=SH+'ready.png'); tap(1,Y); time.sleep(.9); ck(st()['screen']=='pick','all ready goes on to the games')
    # the captain sets everything with the stick: right to the options, down through them, left and right change them
    for _ in range(9):
      if st()['focus'] in ('games','time','total','skill','sides','back','play'): break
      tap(2,RIGHT)
    for _ in range(6):
      if st()['focus']=='games': break
      tap(2,UP)
    seen=[]
    for _ in range(5):
      f=st()['focus']; seen.append(f); s0=st()
      if f in('games','total','skill'): tap(2,LEFT); ck(st()[f]!=s0[f],f'stick changes {f} {s0[f]} to {st()[f]}'); tap(2,RIGHT)
      tap(2,DOWN)
    ck({'games','total','skill','play'}<=set(seen),'down goes through every option '+str(seen)); g.screenshot(path=SH+'options.png')
    [tap(2,UP) for _ in range(6)]; ck(st()['focus'][:2] in ('a-','m-'),'up goes back to the maps '+str(st()['focus'])); [tap(2,RIGHT) for _ in range(9) if st()['focus'][:2] in ('a-','m-')]; tap(2,B); ck(st()['focus'][:2]=='a-' and st()['screen']=='pick','B steps back to the maps'); [tap(2,UP) for _ in range(3)]; [tap(2,LEFT) for _ in range(9)]; ck(st()['focus'][:2]=='m-','left goes back to the games '+str(st()['focus']))
    # pick: only the captain (the first controller) steers
    f0=st()['focus']; tap(5,RIGHT,2); tap(1,A); ck(st()['focus']==f0,'other controllers do not move the menu'); tap(2,DOWN); ck(st()['focus']!=f0,"the captain's does"); tap(2,A); m=st()['pick']['mode']; ck('m-'+m==st()['focus'],'A picks a game '+m); tap(2,A); ck(st()['focus'].startswith('a-'),'A again goes to the maps '+st()['focus']); tap(2,RIGHT); mv=st()['focus']; tap(2,A); ck(mv=='a-'+st()['pick']['arena'],'A picks the highlighted map'); tap(2,A); ck(st()['focus']=='play','A again goes to Play'); g.screenshot(path=SH+'pick.png'); [g.click('[data-f=games] [data-dir="-1"]') for _ in range(2)]; time.sleep(.1); print('focus',st()['focus']); g.evaluate("TT.ui.focus&&TT.ui.focus('play')"); tap(2,A); time.sleep(1); [tap(int(q),Y) for q in g.evaluate('Object.keys(P)') if st()['screen']=='sides']; time.sleep(1); ck(st()['screen']=='play','A on Play starts it')
    g.evaluate('TT.game.w.phaseT=.01'); time.sleep(.3); seat=lambda s:g.evaluate('s=>TT.game.opts.seats.findIndex(x=>x.src===s)',s)
    srcs=[s for s,_ in who()]
    for n,i in enumerate((2,5,1)): g.evaluate('([i,x,z])=>{P[i].axes[0]=x;P[i].axes[1]=z}',[i,[1,-1,0][n],[0,0,1][n]])
    time.sleep(.3); inp=[g.evaluate('k=>{const q=TT.game.w.tubs[k].input;return [Math.round(q.x),Math.round(q.z)]}',seat(s)) for s in srcs]; ck(inp==[[1,0],[-1,0],[0,1]],'each controller drives its own car '+str(inp))
    for i in (1,2,5): g.evaluate('i=>{P[i].axes[0]=P[i].axes[1]=0}',i)
    # pause: a fourth controller and a phone take bots' cars
    g.evaluate('mk(3)'); time.sleep(.2); tap(5,MENU); time.sleep(.3); ck(st()['layer']=='pause' and g.evaluate("!!document.querySelector('#layer .code svg')"),'Menu pauses and shows the code'); g.screenshot(path=SH+'pause.png'); bots=lambda:g.evaluate('TT.game.opts.seats.filter(s=>!s.src).length'); n0=bots()
    tap(3,A); time.sleep(.3); ck(bots()==n0-1 and st()['layer']=='pause',"a new controller pressing A takes a bot's car, still paused"); ph.click('#go'); time.sleep(.7); ck(bots()==n0-2 and g.evaluate("TT.game.opts.seats.some(s=>s.name==='Pia')"),"a phone joining takes a bot's car"); g.screenshot(path=SH+'pause2.png')
    tap(5,MENU); time.sleep(.3); ck(st()['layer'] is None,'Menu resumes'); g.evaluate('P[3].axes[0]=-1'); time.sleep(.3); ck(g.evaluate("(()=>{const o=TT.game.opts.seats,k=o.findIndex(s=>s.src==='g3');return k>=0&&TT.game.w.tubs[k].input.x<-.5})()"),'and the new controller drives'); g.evaluate('P[3].axes[0]=0')
    # drop out and come back at another number
    g.evaluate('delete P[5]'); time.sleep(.4); ck(st()['layer']=='unplug','a controller dropping out pauses'); g.evaluate('mk(4)'); time.sleep(.4); ck(st()['layer'] is None,'back at another number, it carries on')
    # a wireless controller is plugged in: the wired one shows up first, the wireless one drops a moment later
    g.evaluate('mk(0)'); time.sleep(.5); mine=g.evaluate("TT.game.opts.seats.findIndex(s=>s.name==='Max')"); g.evaluate('delete P[4]'); time.sleep(.4); ck(st()['layer'] is None,'plugging in does not stop the game'); g.evaluate('P[0].axes[0]=1'); time.sleep(.3); ck(g.evaluate('k=>TT.game.w.tubs[k].input.x>.5',mine),'and the wired one drives the same car'); g.evaluate('P[0].axes[0]=0')
    # it drops while a spare has been lying there for a while: A on the spare picks the car up
    g.evaluate('mk(4)'); time.sleep(.2); g.evaluate('performance.__n=performance.now;performance.now=()=>performance.__n.call(performance)+30000'); time.sleep(.2); g.evaluate('delete P[0]'); time.sleep(.4); ck(st()['layer']=='unplug','a long-idle spare is not taken for it'); g.screenshot(path=SH+'lost.png'); tap(4,A); time.sleep(.3); ck(st()['layer'] is None,'A on the spare carries on'); g.evaluate('P[4].axes[0]=-1'); time.sleep(.3); ck(g.evaluate('k=>TT.game.w.tubs[k].input.x<-.5',mine),'with the same car'); g.evaluate('P[4].axes[0]=0'); mk5=4
    END="TT.endMatch(TT.game.w,TT.rank(TT.game.w,t=>-t.id))"
    g.evaluate(END); g.wait_for_function("TT.ui.state().screen=='results'",timeout=9000); time.sleep(2.7); g.screenshot(path=SH+'results.png'); tap(1,A); time.sleep(.3); ck(st()['screen']=='results','someone else cannot start the next game'); tap(2,A); time.sleep(.8); team=g.evaluate('!!TT.game.w.mode.teams||!!(TT.game.opts&&TT.game.opts.teams)'); ck((st()['screen']=='sides')==team,'Next game asks for sides only in a team game '+str(team)); go_on(); ck(st()['screen']=='play' and g.evaluate('TT.game.w.phase')!='over','A on Next game goes on'); ck({'Max','Jo','Pia'}<=set(g.evaluate('TT.game.opts.seats.map(s=>s.name)')),'everyone is still in, names kept')
    for _ in range(9):
      g.evaluate('TT.game.w.phaseT=.01'); time.sleep(.2); g.evaluate(END); g.wait_for_function("TT.ui.state().screen=='results'",timeout=9000); time.sleep(2.7); tap(2,A); time.sleep(.6); go_on()
      if st()['screen']=='board': break
    ck(st()['screen']=='board','the party ends on the leaderboard'); time.sleep(2.6); g.screenshot(path=SH+'board.png'); tap(2,A); time.sleep(.6); go_on(); ck(st()['screen']=='play','A plays again')
    tap(2,MENU); tap(2,DOWN,2); tap(2,A); time.sleep(.4); ck(st()['screen']=='title','Quit goes home'); tap(2,A); time.sleep(.3); ck(st()['screen']=='join' and len(who())==4 and not any(s[0]=='p' for s,_ in who()),'a new party has no phones until they join '+str(who()))
    tap(2,Y); time.sleep(.6); ck(st()['screen']=='join','the captain alone cannot skip the others'); [tap(int(i),Y) for i in g.evaluate('Object.keys(P)') if i!='2']; time.sleep(.8); ck(st()['screen']=='pick','all ready goes on')
    # next time: names are picked, not typed, on whichever controller
    g.evaluate('sessionStorage.clear()'); g.evaluate("onpagehide=null;Storage.prototype.setItem=()=>{}"); g.reload(); g.wait_for_function('window.TT&&TT.ui&&TT.net.up'); time.sleep(.6); g.evaluate('mk(3)'); g.evaluate('mk(1)'); time.sleep(.1); tap(3,A); time.sleep(.3); tap(1,A); time.sleep(.5); g.screenshot(path=SH+'pick_name.png'); names=lambda i:g.evaluate("i=>[...document.querySelectorAll('.who [data-slot=\"'+i+'\"]')].map(b=>b.textContent)",i); l0=names(0); ck('Max' in l0 and 'Jo' in l0 and l0[-1]=='New name','known names are offered '+str(l0))
    cur=g.evaluate("[...document.querySelectorAll('.who [data-slot=\"0\"]')].findIndex(b=>b.classList.contains('on'))"); [tap(3,DOWN) for _ in range((l0.index('Max')-cur)%len(l0))]; tap(3,A); time.sleep(.3); ck(who()[0][1]=='Max','picked Max '+str(who())); ck('Max' not in names(1),'and it is no longer offered to the next player '+str(names(1))); tap(1,B); time.sleep(.2); ck(who()[1][1]!='Max' and st()['screen']=='join','B keeps the name as it is')
    print('errors',errs); b.close()
finally: srv.kill()
print('FAILED '+'; '.join(bad) if bad else 'all passed'); sys.exit(bool(bad or errs))
