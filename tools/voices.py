# Makes the two announcers' lines from tools/lines.txt.
# Usage: ELEVENLABS_API_KEY=... python3 tools/voices.py      (no arguments)
# Both voices are made-up people designed as ElevenLabs voice IDs: C is the Old Sailor, P is the Professor.
# tools/raw/<name>.mp3 keeps ElevenLabs' untouched reply, so re-mastering never costs a second credit.
import sys,os,re,json,hashlib,time,subprocess,urllib.request,urllib.error
from concurrent.futures import ThreadPoolExecutor,as_completed
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'..','public','voice'); RAW=os.path.join(HERE,'raw')
def parse():
    sets={}; key=None; ex=None
    for l in open(os.path.join(HERE,'lines.txt'),encoding='utf-8'):
        l=l.strip()
        if l.startswith('#'): continue
        if l.startswith('['): key=l[1:-1]; sets.setdefault(key,[]); ex=None
        elif not l: ex=None
        else:
            if ex is None: ex=[]; sets[key].append(ex)
            ex.append((l[0],l[2:].strip()))
    return sets
def name(w,t): return w.lower()+hashlib.md5((w+t+VER[w]).encode()).hexdigest()[:9]
VER={'C':'4','P':'4'}
VOICE={'C':'hXrrugBztqmW4VsBztjL','P':'177XYc4rpnSsj0riIY9y'}
MODEL='eleven_flash_v2_5'
API='https://api.elevenlabs.io/v1'
def _post(path,key,body):
    # Backoff on 429/5xx: those are the only replies that mean "try again", anything else is a real fault.
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(API+path,data=json.dumps(body).encode(),
                 headers={'xi-api-key':key,'content-type':'application/json'},method='POST'),timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (429,) or 500<=e.code<600:
                if attempt==4: raise
                time.sleep(2**attempt)
            else:
                raise RuntimeError('HTTP %s on %s: %s'%(e.code,path,e.read().decode('utf-8','replace')))
        except Exception:
            if attempt==4: raise
            time.sleep(2**attempt)
def _get(path,key):
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(API+path,headers={'xi-api-key':key}),timeout=60) as r:
                return json.loads(r.read().decode('utf-8'))
        except urllib.error.HTTPError as e:
            if e.code in (429,) or 500<=e.code<600:
                if attempt==4: raise
                time.sleep(2**attempt)
            else:
                raise RuntimeError('HTTP %s on %s: %s'%(e.code,path,e.read().decode('utf-8','replace')))
        except Exception:
            if attempt==4: raise
            time.sleep(2**attempt)
def fetch(w,t,key):
    # The raw reply is stored via .part so a half-written file is never mistaken for a cached one.
    dst=os.path.join(RAW,name(w,t)+'.mp3')
    if os.path.exists(dst): return
    data=_post('/text-to-speech/%s?output_format=mp3_44100_128'%VOICE[w],key,{'text':t,'model_id':MODEL})
    tmp=dst+'.part'
    with open(tmp,'wb') as f: f.write(data)
    os.replace(tmp,dst)
def ffmpeg(*args):
    r=subprocess.run(['ffmpeg','-hide_banner','-nostdin','-y',*args],capture_output=True,text=True)
    if r.returncode: raise RuntimeError('ffmpeg: '+r.stderr[-400:])
    return r.stderr
def finish(w,t):
    src=os.path.join(RAW,name(w,t)+'.mp3'); dst=os.path.join(OUT,name(w,t)+'.mp3')
    if os.path.exists(dst): return
    # Dead air on either end would stretch the gap talk.js leaves between two speakers.
    cut='silenceremove=start_periods=1:start_threshold=-45dB'; trim=cut+',areverse,'+cut+',areverse'
    mean=float(re.search(r'mean_volume: (-?[\d.]+) dB',ffmpeg('-i',src,'-af',trim+',volumedetect','-f','null','-')).group(1))
    # -19 dB is the level the game's music and effects were already balanced against.
    tmp=dst+'.part'
    ffmpeg('-i',src,'-af','%s,volume=%.2fdB,alimiter=limit=0.5:level=false'%(trim,-19-mean),'-ac','1','-ar','44100','-b:a','64k','-f','mp3',tmp)
    os.replace(tmp,dst)
def main():
    key=os.environ.get('ELEVENLABS_API_KEY')
    if not key:
        print('ELEVENLABS_API_KEY is not set. Export it, then rerun: ELEVENLABS_API_KEY=... python3 tools/voices.py'); return 1
    sets=parse(); all=[l for s in sets.values() for e in s for l in e]
    os.makedirs(OUT,exist_ok=True); os.makedirs(RAW,exist_ok=True)
    uniq=list(dict.fromkeys(all))
    pending=[l for l in uniq if not os.path.exists(os.path.join(RAW,name(*l)+'.mp3'))]
    if pending:
        # Flash was charged at about .4 credits a character; .5 leaves room.
        sub=_get('/user/subscription',key); left=sub['character_limit']-sub['character_count']
        need=sum(len(t) for _,t in pending)
        if left<need*0.5:
            print('Not enough credits: about %d needed, %d left.'%(need*.5,left)); return 1
    failures=[]
    with ThreadPoolExecutor(max_workers=3) as pool:
        futs={pool.submit(_one,l,key):l for l in uniq}
        for f in as_completed(futs):
            if f.cancelled() or not f.exception(): continue
            failures.append((futs[f],f.exception()))
            for g in futs: g.cancel()
    if failures:
        for l,e in failures: print('FAIL',l[0],l[1],'->',e)
        return 1
    keep={name(*l)+'.mp3' for l in all}
    missing=[l for l in uniq if not os.path.exists(os.path.join(OUT,name(*l)+'.mp3'))]
    if missing:
        for l in missing: print('MISSING',l[0],l[1])
        return 1
    print(len(all),'lines',len(set(all)),'different')
    open(os.path.join(HERE,'..','public','js','lines.js'),'w',encoding='utf-8',newline='\n').write('// Written by tools/voices.py: which recording belongs to which moment. C is the Commander, P the Professor.\nTT.LINES = '+json.dumps({a:[[name(*l) for l in e] for e in s] for a,s in sets.items()},separators=(',',':')).replace('],"','],\n  "')+';\n')
    for f in set(os.listdir(OUT))-keep: os.remove(os.path.join(OUT,f))
    return 0
def _one(l,key):
    fetch(l[0],l[1],key); finish(l[0],l[1])
if __name__=='__main__': sys.exit(main())
