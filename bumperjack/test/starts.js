// Nobody starts a match or a round touching another car, on any map, in any mode, with any number of cars: node test/starts.js
const fs=require('fs'),P=__dirname+'/../public/js/',pick=d=>fs.readdirSync(P+d).filter(f=>f.endsWith('.js')).map(f=>d+'/'+f.slice(0,-3));for(const f of ['config','catalog','sim','items','bots','saws',...pick('arenas'),...pick('modes')])require(P+f+'.js');
let bad=0,worst={},n0=0;
for(const m of Object.values(TT.modes))for(const a of Object.values(TT.arenas).filter(a=>TT.fits(m,a)))for(const teams of m.either?[false,true]:[!!m.teams])for(let n=2;n<=8;n++)for(let s=1;s<=3;s++){
  const w=TT.createWorld({mode:m.id,arena:a.id,seed:s*7+n,teams,seats:Array.from({length:n},()=>({bot:1}))});n0++;let d=99;
  for(const p of w.tubs)for(const q of w.tubs)if(p.id<q.id)d=Math.min(d,Math.hypot(p.x-q.x,p.z-q.z,(p.y-q.y)*2)); // y: the lighthouse has two floors
  const k=m.id+'/'+a.id+(teams?' teams':'');if(d<2.6){bad++;if(!worst[k]||d<worst[k][0])worst[k]=[d,n]}
}
for(const k in worst)console.log(k.padEnd(26),'closest two cars',worst[k][0].toFixed(2),'with',worst[k][1]);console.log(n0+' starts,',bad,'with cars touching');process.exit(bad?1:0);
