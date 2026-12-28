// Cars can be destroyed in every game, and a goal ends the power-ups. node test/smash.test.js
const J=__dirname+'/../public/js/',fs=require('fs');for(const f of['config','catalog','sim','items','bots','saws'])require(J+f+'.js');for(const d of['arenas','modes'])for(const f of fs.readdirSync(J+d))require(J+d+'/'+f);
const dt=TT.CONFIG.step;let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);bad+=!c};
const world=(mode,teams)=>{const w=TT.createWorld({mode,arena:TT.fits(TT.modes[mode],TT.arenas.slab)?'slab':'pond',seed:3,items:false,seats:[{team:0},{team:teams?0:1},{team:1},{team:1}]});while(w.phase!=='play')TT.step(w,dt);for(let i=0;i<200;i++)TT.step(w,dt);return w};
// b drives into a's side again and again; returns how many hits it took, or 0 if a never broke
const beat=(w,a,b,v,n,keep)=>{for(let i=1;i<=n;i++){Object.assign(a,{x:0,z:0,a:0,vx:0,vz:0});a.safe=0;Object.assign(b,{x:0,z:-9,a:Math.PI/2,vx:0,vz:v});if(keep)keep(a);w.events.length=0;let boom=false;for(let k=0;k<120;k++){b.input={x:0,z:k<30?1:0,boost:false,item:false};TT.step(w,dt);if(w.events.some(e=>e.t==='wreck'&&e.id===a.id))boom=true;w.events.length=0;if(boom)return i}}return 0};
for(const mode of['hockey','hill','overboard','flag']){const w=world(mode),[a,,b]=w.tubs;Object.assign(w.tubs[1],{x:-40,z:20});Object.assign(w.tubs[3],{x:40,z:20});const lives=a.lives,n=beat(w,a,b,48,14);ok(n>=3&&n<=12,mode+': hard hits destroy a car, after '+n);ok(a.lives===lives,'and it costs no life');for(let t=0;t<4;t+=dt)TT.step(w,dt);ok(a.state==='drive'&&!(a.dmg>0),'it comes back whole')}
{const w=world('hockey',true),[a,b]=w.tubs;ok(!beat(w,a,b,48,14),'teammates cannot destroy each other')}
{const w=world('hockey'),[a,,b]=w.tubs;ok(!beat(w,a,b,48,14,t=>{t.fx.shield=9}),'nor can anyone hurt a shielded car')}
{const w=world('hockey'),[a,,b]=w.tubs;ok(!beat(w,a,b,14,20),'shoving does no damage')}
for(const mode of['hockey','ball']){const w=world(mode),p=w.m.puck||w.m.ball,[a,,b]=w.tubs;a.fx.magnet=9;b.fx.shield=9;const g=w.arena.rink;Object.assign(a,{x:-20,z:20});Object.assign(b,{x:-20,z:-20});Object.assign(p,{x:g.GX-1,z:0,y:0,vx:30,vz:0});let goal=false;for(let i=0;i<120&&!goal;i++){TT.step(w,dt);goal=w.events.some(e=>e.t==='goal');w.events.length=0}ok(goal&&!(a.fx.magnet>0)&&!(b.fx.shield>0),mode+': a goal ends the magnet and the shield')}
console.log(bad?bad+' failed':'all ok');process.exit(bad?1:0);
