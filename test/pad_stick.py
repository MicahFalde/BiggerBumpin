# The phone's stick: the pivot stays where the thumb landed, however far it slides. PORT=8961 python test/pad_stick.py
import subprocess,sys,os,time,json,urllib.request
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8961'); bad=0
def ck(ok,what):
  global bad; print(('ok   ' if ok else 'FAIL ')+what); bad+=not ok
srv=subprocess.Popen(['node','server.js'],cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__))),env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_page(); g.goto('http://localhost:'+PT+''); time.sleep(1); room=json.load(urllib.request.urlopen('http://localhost:'+PT+'/room.json'))['room']
    c=b.new_context(viewport={'width':844,'height':390},has_touch=True,is_mobile=True); h=c.new_page(); h.goto('http://localhost:'+PT+'/p?'+room); h.wait_for_selector('#go',state='visible'); h.fill('#name','A'); h.click('#go'); h.wait_for_function('TT.pad.seat>=0'); time.sleep(.5)
    h.evaluate("document.body.dataset.s='drive'"); d=c.new_cdp_session(h)
    t=lambda k,x=0,y=0:d.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[] if k=='touchEnd' else [{'x':x,'y':y}]})
    see=lambda:h.evaluate("[document.getElementById('ring').style.transform,document.getElementById('knob').style.transform]")
    t('touchStart',200,200); at=see()[0]
    t('touchMove',390,200); ck(see()[0]==at,'the ring stays put past its edge'); t('touchMove',520,260); ck(see()[0]==at,'and past the middle of the screen')
    t('touchMove',150,200); ck(see()[0]==at and see()[1].startswith('translate(-50'),'coming back across the pivot steers the other way at once'); t('touchEnd'); b.close()
finally: srv.kill()
sys.exit(1 if bad else 0)
