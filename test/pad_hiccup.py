# A phone on bad Wi-Fi: its line goes silent without closing. PORT=8991 python test/pad_hiccup.py
import subprocess,os,sys,time
from playwright.sync_api import sync_playwright
from steps import pick
PT=os.environ.get('PORT','8991'); R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); U='http://localhost:'+PT; bad=0
def ck(ok,what):
  global bad; print(('ok   ' if ok else 'FAIL ')+what,flush=True); bad+=not ok
srv=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_page(); g.goto(U); g.wait_for_function('window.TT&&TT.ui&&TT.net.room')
    c=b.new_context(viewport={'width':390,'height':664},has_touch=True,is_mobile=True); h=c.new_page()
    # window.mute: this many of the newest lines are dead, in both directions
    h.add_init_script("""(()=>{const W=window.WebSocket;window.lines=[];window.WebSocket=function(u){const w=new W(u),s=w.send.bind(w);lines.push(w);w.send=d=>{if(!w.dead)s(d)};w.addEventListener('message',e=>{if(w.dead)e.stopImmediatePropagation()},true);return w};window.WebSocket.prototype=W.prototype})()""")
    h.goto(U+'/p?'+g.evaluate('TT.net.room')); h.wait_for_selector('#go',state='visible'); h.fill('#name','Micah'); h.click('#go'); h.wait_for_function('TT.pad.seat>=0'); time.sleep(.5)
    h.evaluate("document.getElementById('mgo').click()"); g.wait_for_function("TT.ui.state().screen==='pick'"); time.sleep(.4); pick(g,'hockey')
    g.click('[data-f=play]'); time.sleep(.6); h.click('.sidepick button:nth-child(1)'); time.sleep(.5); h.click('#mgo'); g.wait_for_function("TT.ui.state().screen==='play'"); time.sleep(4)
    bots=lambda:g.evaluate("TT.game.w.tubs[TT.game.opts.seats.findIndex(s=>s.src==='p0')].bot!=null")
    g.evaluate("window.took=0;setInterval(()=>{if(TT.game.w.tubs[TT.game.opts.seats.findIndex(s=>s.src==='p0')].bot!=null)took++},50)"); ck(not bots(),'the phone drives its car')
    h.evaluate("lines[lines.length-1].dead=true"); t=time.time(); h.wait_for_function("lines.length>1&&TT.pad.seat>=0",timeout=9000); ck(time.time()-t<6,'a dead line is noticed and replaced in %.1f s'%(time.time()-t))
    time.sleep(1); ck(g.evaluate('took')<10 and not bots(),'the bot hardly gets a turn: %.1f s'%(g.evaluate('took')*.05)); ck(h.evaluate("document.body.dataset.s")=='drive','and the phone is still the controller')
    n=h.evaluate("lines.length"); time.sleep(8); ck(h.evaluate("lines.length")==n,'a healthy line is left alone')
    # the line dies and the first two new ones never answer at all
    h.evaluate("(()=>{const W=window.WebSocket;let n=0;window.tries=0;window.WebSocket=function(u){tries++;if(n++<2)return {readyState:0,close(){},send(){}};return new W(u)};window.WebSocket.prototype=W.prototype;lines[lines.length-1].dead=true})()"); t=time.time()
    try: h.wait_for_function("tries>2&&TT.pad.seat>=0&&!document.body.classList.contains('cut')",timeout=25000); ck(True,'new lines that never answer do not leave it reconnecting for ever: back in %.0f s'%(time.time()-t))
    except Exception: ck(False,'stuck on Reconnecting after %.0f s, %s tries'%(time.time()-t,h.evaluate('tries')))
    # a pull down that starts on the name at the top must not become the browser's refresh
    r=h.evaluate("""()=>{const el=document.getElementById('tag'),f=y=>new Touch({identifier:1,target:el,clientX:100,clientY:y});el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,cancelable:true,touches:[f(10)],changedTouches:[f(10)]}));const m=new TouchEvent('touchmove',{bubbles:true,cancelable:true,touches:[f(60)],changedTouches:[f(60)]});el.dispatchEvent(m);el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[f(60)]}));return m.defaultPrevented}"""); ck(r,'pulling down on the name does not refresh the page')
    b.close()
finally: srv.kill()
sys.exit(1 if bad else 0)
