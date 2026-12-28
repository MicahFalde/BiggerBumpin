// Hockey with a puck that can be caught and thrown. node test/catch.test.js
const J=__dirname+'/../public/js/',fs=require('fs');for(const f of['config','catalog','sim','items','bots','saws'])require(J+f+'.js');for(const d of['arenas','modes'])for(const f of fs.readdirSync(J+d))require(J+d+'/'+f);
const dt=TT.CONFIG.step;let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);bad+=!c};
const world=(o)=>{const w=TT.createWorld(Object.assign({arena:'centerice',mode:'hockey',catch:true,items:false,seed:3,seats:[{team:0},{team:1},{team:0},{team:1}]},o));while(w.phase!=='play')TT.step(w,dt);w.tubs.forEach((t,i)=>Object.assign(t,{x:-30+i*4,z:(i%2?-1:1)*22,vx:0,vz:0,a:0}));w.events.length=0;return w};
const run=(w,s,f)=>{for(let t=0;t<s;t+=dt){if(f)f(t);TT.step(w,dt)}};
const give=(w,t,x)=>{Object.assign(t,{x:x||0,z:0,a:0,vx:0,vz:0});const p=w.m.puck;Object.assign(p,{x:t.x+7,z:0,vx:-15,vz:0});run(w,.4);return p};
{const w=world(),a=w.tubs[0],p=give(w,a);ok(p.by===0&&a.carry,'touching it catches it');a.input={x:0,z:1};run(w,1.2);ok(p.by===0&&Math.abs(Math.hypot(p.x-a.x,p.z-a.z)-1.4*a.r)<3,'it stays on the nose through a turn');
 a.input={x:1,z:0,boost:true};run(w,.5);ok(!a.boosting&&a.wound>.4,'the boost button winds up instead');a.input.boost=false;run(w,.05);ok(p.by<0&&Math.hypot(p.vx,p.vz)>50,'letting go throws, '+Math.hypot(p.vx,p.vz).toFixed(0))}
{const v=s=>{const w=world(),a=w.tubs[0],p=give(w,a);a.input={x:0,z:0,boost:true};run(w,s);a.input.boost=false;run(w,.03);return Math.hypot(p.vx,p.vz)};const l=v(.05),h=v(1);ok(h>l*1.7,`held longer flies faster, ${l.toFixed(0)} to ${h.toFixed(0)}`)}
{const w=world(),a=w.tubs[0],c=w.tubs[2],p=give(w,a,-15);Object.assign(c,{x:15,z:3,vx:0,vz:0,a:Math.PI});a.input={x:0,z:0,boost:true};run(w,.1);a.input.boost=false;run(w,1.2);ok(p.by===2,'a pass bends to a teammate and is caught')}
for(const s of[0,9]){const w=world(),a=w.tubs[0],b=w.tubs[1],p=give(w,a);a.fx.shield=s;run(w,.6);Object.assign(b,{x:a.x-14,z:a.z,a:0,vx:48,vz:0});b.input={x:1,z:0};run(w,.35);ok((p.by===0)===!!s,s?'a shield keeps it':'a hard hit knocks it loose')}
{const w=world(),a=w.tubs[0],p=give(w,a,20);a.input={x:1,z:0};run(w,3);ok(w.m.goals[0]===1&&!a.carry,'it can be driven into the net')}
{const w=world(),a=w.tubs[0],p=give(w,a,-20);a.input={x:-1,z:0};run(w,4);ok(w.m.goals[1]===0,'but not into your own')}
{const w=world(),b=w.tubs[1],a=w.tubs[0],p=give(w,a);Object.assign(b,{x:14,z:9});b.fx.magnet=6;run(w,1.2);ok(p.by===1,'a magnet takes it from a rival')}
{const w=world({catch:false}),a=w.tubs[0],p=give(w,a);ok(!a.carry&&p.r===TT.PUCK,'ordinary hockey is unchanged')}
{let g=0,own=0,n=0,catches=0,tosses=0,steals=0,off=0,most=0;const arenas=Object.values(TT.arenas).filter(a=>TT.fits(TT.modes.hockey,a)).map(a=>a.id);
 for(const id of arenas)for(const bot of[n/2&1?0:2]){const w=TT.createWorld({arena:id,mode:'hockey',catch:true,seed:n+7,time:60,win:0,seats:Array.from({length:8},()=>({bot}))});let k=0;while(w.phase!=='over'&&w.t<110){TT.step(w,dt);const p=w.m.puck,R=w.arena.rink;if(p&&(!isFinite(p.x)||Math.abs(p.x)>R.L+4||Math.abs(p.z)>R.W+4))off++;for(const e of w.events){if(e.t==='goal'){k++;own+=!!e.own}catches+=e.t==='grab';tosses+=e.t==='toss';steals+=e.t==='steal'}w.events.length=0}g+=k;most=Math.max(most,k);n++}
 console.log(`${arenas.length} rinks, ${n} one-minute matches: goals ${(g/n).toFixed(1)} (most ${most}, own ${own}), catches ${(catches/n).toFixed(0)}, throws ${(tosses/n).toFixed(0)}, steals ${(steals/n).toFixed(0)} each; puck outside ${off} steps`);ok(off===0&&g/n>1,'bots play it on every rink')}
console.log(bad?bad+' failed':'all ok');process.exit(bad?1:0);
