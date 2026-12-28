// Going over the edge: a car hangs, leans, tips round the rim and only then drops. node test/edge.test.js
const fs=require('fs'),P=__dirname+'/../public/js/',pick=d=>fs.readdirSync(P+d).filter(f=>f.endsWith('.js')).map(f=>d+'/'+f.slice(0,-3));for(const f of['config','catalog','sim','items','bots','saws',...pick('arenas'),...pick('modes')])require(P+f+'.js');
let bad=0;const ck=(ok,m)=>{console.log(ok?'ok  ':'FAIL',m);if(!ok)bad++},dt=TT.CONFIG.step;
for(const ride of['bumper','cars']){
 const go=(o,x,secs,each)=>{const w=TT.createWorld({arena:'slab',mode:'overboard',items:false,seed:4,ride,seats:[{},{}]});while(w.phase!=='play')TT.step(w,dt);
  const[t,b]=w.tubs;let e=0;while(w.floorAt(e+.01,0))e+=.01;Object.assign(t,{x:e+o*t.r,z:0,a:0,vx:0,vz:0,safe:0});Object.assign(b,{x:-10,z:0});
  for(let i=0;i<secs/dt;i++){t.input={x:typeof x==='function'?x(i*dt):x,z:0,boost:false,item:false,drift:false};b.input={x:0,z:0};TT.step(w,dt);if(each(w,t,e,i*dt)===false)break}return t};
 for(const push of[.25,1]){let at=null,since=0,tipped=0,low=0,end=null,tilt=0;
  const t=go(-5,push,8,(w,t,e,now)=>{if(t.state==='fall'){if(at==null){at=(t.x-e)/t.r;since=now}if(t.tipping){tipped+=dt;for(let q=-1.2;q<=1.2;q+=.2){const x=t.x+q*t.r*Math.cos(t.tilt),y=t.y-q*t.r*Math.sin(t.tilt);if(w.floorAt(x,t.z))low=Math.min(low,y/t.r)}}tilt=Math.max(tilt,t.tilt)}else if(at!=null){end=now-since;return false}});
  ck(at>=.4,`${ride} push ${push}: the middle gets ${at&&at.toFixed(2)} radii past the edge before it goes`);
  ck(tilt>.6,`and it noses over (${tilt.toFixed(2)})`);ck(tipped<1&&(push===1||tipped>.1),`tipping for ${tipped.toFixed(2)} s`);ck(low>-.3,`never through the deck (${low.toFixed(2)})`);ck(end!=null&&end<3,`and it is out ${end&&end.toFixed(1)} s later`);}
 let stay=true,back=false,lean=0;const t=go(.3,s=>s<2?0:-1,3,(w,t,e,now)=>{if(now<2){stay=stay&&t.state==='drive'&&t.y===0;lean=Math.max(lean,t.tilt)}else if(t.x<e-2)back=true});
 ck(stay&&lean>.05&&lean<.31,`${ride}: parked half over it hangs there, leaning ${lean.toFixed(2)}`);ck(back&&t.tilt===0,'and drives back in, level again');
 let drop=null;go(-20,0,1,(w,t,e,now)=>{if(now<dt)for(const c of w.cells.values())c.state='gone';if(t.state==='fall'){drop=now;return !t.tipping&&false}});ck(drop!=null&&drop<.1,`${ride}: floor gone from under it, it drops at once`);
}
console.log(bad?bad+' failed':'all ok');process.exit(bad?1:0);
