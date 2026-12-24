// The magnet's reach and the heavy puck, in all three puck games. node test/heavy.test.js
const J=__dirname+'/../public/js/',fs=require('fs');const pick=d=>fs.readdirSync(J+d).filter(f=>f.endsWith('.js')).map(f=>d+'/'+f.slice(0,-3));for(const f of['config','catalog','sim','items','bots','saws',...pick('arenas'),...pick('modes')])require(J+f+'.js');
const dt=1/120;let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);bad+=!c};
for(const mode of['hockey','own','ball']){
  const world=()=>{const w=TT.createWorld({mode,arena:'slab',seed:3,items:false,seats:[{team:0},{team:1}]});while(w.phase!=='play'||!(w.m.puck||w.m.ball))TT.step(w,dt);const p=w.m.puck||w.m.ball;Object.assign(p,{x:0,z:0,y:mode==='ball'?0:0,vx:0,vz:0,vy:0});Object.assign(w.tubs[1],{x:-20,z:-15});return[w,w.tubs[0],p]};
  const run=(w,s,f)=>{for(let i=0;i<s/dt;i++){TT.step(w,dt);f&&f()}};
  for(const d of[27,20]){const[w,a,p]=world();Object.assign(a,{x:-4,z:0,a:Math.PI,vx:0,vz:0});p.x=-4+d;a.fx.magnet=10;const x0=p.x;run(w,2);const m=x0-p.x;ok(m>3&&m<12,`${mode}: from ${d} away the magnet draws it in gently, ${m.toFixed(1)} in two seconds`);ok(a.link&&a.link.p===p,'and the lightning reaches it')}
  {const[w,a,p]=world();Object.assign(a,{x:-6,z:0,a:0,vx:0,vz:0});p.x=22;a.fx.magnet=10;let t=0;while(t<10&&Math.hypot(p.x-a.x,p.z-a.z)>6){run(w,.1);t+=.1}ok(t>2.5&&t<8,`${mode}: from 28 away it is home in ${t.toFixed(1)} s`)}
  const ram=heavy=>{const[w,a,p]=world();if(heavy)p.heavy=8;Object.assign(a,{x:-7,z:0,a:0,vx:22,vz:0});a.input={x:1,z:0};let v=0,back=9;run(w,.5,()=>{v=Math.max(v,Math.hypot(p.vx,p.vz));back=Math.min(back,a.vx)});return{v,x:p.x,back}};
  const l=ram(0),h=ram(1);ok(h.v<l.v*.2&&h.x<2.4,`${mode}: a ram barely shifts the heavy one: speed ${h.v.toFixed(1)} against ${l.v.toFixed(1)}, moved ${h.x.toFixed(1)}`);ok(h.back<2,'and the car is stopped by it');
  {const[w,a,p]=world();p.heavy=8;Object.assign(a,{x:-9,z:0,a:0,vx:0,vz:0});p.x=2;a.fx.magnet=10;run(w,1.2);ok(p.x<-2,`${mode}: a magnet still brings it, to ${p.x.toFixed(1)}`)}
  {const[w,a,p]=world(),k=w.addProp({kind:'pickup',x:0,z:0,gives:'heavy'});const st=w.props;p.dead=true;w.m.puck=w.m.ball=null;w.m.hold=w.m.wait=9;Object.assign(a,{x:0,z:0});run(w,.3);ok(!p.heavy,'no puck, nothing to weigh down')}
  {const[w,a,p]=world();p.heavy=8;run(w,8.2);ok(!p.dead&&!(p.heavy>0),'and it wears off')}
}
{const w=TT.createWorld({mode:'hockey',arena:'slab',seed:5,seats:Array.from({length:6},()=>({bot:1}))});const n={};for(let i=0;i<120*150&&w.phase!=='over';i++){TT.step(w,dt);for(const e of w.events)if(e.t==='power')n[e.gives]=(n[e.gives]||0)+1;w.events.length=0}ok(n.magnet&&n.shield&&n.heavy,'a match hands out all three '+JSON.stringify(n))}
process.exit(bad?1:0);
