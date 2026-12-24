// Drifting: held with the stick across, a car slides round at speed, stores a burst and gets it on release. Never held, driving is exactly what it was. node test/drift.test.js
const fs=require('fs'),P=__dirname+'/../public/js/',pick=d=>fs.readdirSync(P+d).filter(f=>f.endsWith('.js')).map(f=>d+'/'+f.slice(0,-3));for(const f of['config','catalog','sim','items','bots','saws',...pick('arenas'),...pick('modes')])require(P+f+'.js');
let bad=0;const ck=(ok,m)=>{console.log(ok?'ok  ':'FAIL',m);if(!ok)bad++},dt=TT.CONFIG.step,H=TT.PHYS;
const car=o=>{const w=TT.createWorld(Object.assign({mode:'hill',arena:'slab',seed:4,items:false,seats:[{},{}]},o));while(w.phase!=='play')TT.step(w,dt);const[t,q]=w.tubs;q.x=-30;q.z=-15;Object.assign(t,{x:-20,z:8,vx:0,vz:0,a:0});return{w,t}};
// straight, then a half turn; returns the path
function lap(drift,out){const{w,t}=car();const ev=[];let min=99,slip=0,turned=0;for(let i=0;i<120*4.2;i++){const s=i/120,a=s<1.1?0:Math.min(Math.PI,(s-1.1)*2.6);t.input={x:Math.cos(a),z:-Math.sin(a),boost:false,item:false,drift:drift&&s>1.05&&s<2.6};TT.step(w,dt);for(const e of w.events)if(['drift','flare','turbo'].includes(e.t)&&e.id===0)ev.push([s.toFixed(2),e.t,e.k==null?e.on:e.k]);w.events.length=0;const v=Math.hypot(t.vx,t.vz);if(s>1.2&&s<2.6){min=Math.min(min,v);slip=Math.max(slip,Math.abs(TT.angDiff(Math.atan2(t.vz,t.vx),t.a)))}if(out&&i%24===0)console.log(s.toFixed(1),'x',t.x.toFixed(1),'z',t.z.toFixed(1),'v',v.toFixed(1),'a',t.a.toFixed(2),'charge',t.slid.toFixed(2),'turbo',t.turbo.toFixed(2));if(s>2.6)turned=Math.max(turned,v)}return{ev,min,slip,top:turned,t}}
const grip=lap(false),d=lap(true,process.argv[2]==='show');
ck(d.slip>.5&&grip.slip<d.slip*.75,'the tail hangs out: '+d.slip.toFixed(2)+' radians against '+grip.slip.toFixed(2)+' gripping');
ck(d.min>grip.min+1,'and keeps its speed through the turn: '+d.min.toFixed(1)+' against '+grip.min.toFixed(1));
ck(d.ev.some(e=>e[1]==='flare'&&e[2]===2)&&d.ev.some(e=>e[1]==='turbo'&&e[2]===2),'a long one stores the big burst '+JSON.stringify(d.ev));
ck(d.top>grip.top+4&&d.top>H.boostAccel/H.drag*.6,'which is quick: '+d.top.toFixed(1)+' against '+grip.top.toFixed(1));ck(!grip.ev.length,'no drift, no events');
{const{w,t}=car();t.input={x:1,z:0,drift:true};for(let i=0;i<240;i++)TT.step(w,dt);const c=t.slid;t.input={x:1,z:0};TT.step(w,dt);ck(c===0&&!t.turbo,'driving straight with it held stores nothing')}
{const{w,t}=car();for(let i=0;i<120;i++){t.input={x:1,z:0};TT.step(w,dt)}for(let i=0;i<100;i++){t.input={x:0,z:-1,drift:true};TT.step(w,dt)}const c=t.slid;t.fx.goo=2;TT.step(w,dt);ck(c>0&&!t.drift&&!t.slid&&!t.turbo,'wet paint loses it');}
{const{w,t}=car();for(let i=0;i<40;i++){t.input={x:0,z:0,drift:true};TT.step(w,dt)}ck(!t.drift&&Math.hypot(t.vx,t.vz)<.1,'nothing happens standing still')}
console.log(bad?bad+' failed':'all ok');process.exit(bad?1:0);
