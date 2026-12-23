// With people playing, no game may end level: overtime runs until somebody scores. node test/no_draws.js [mode ...]
const fs=require('fs'),P=__dirname+'/../public/js/',pick=d=>fs.readdirSync(P+d).filter(f=>f.endsWith('.js')).map(f=>d+'/'+f.slice(0,-3));for(const f of['config','catalog','sim','items','bots','saws',...pick('arenas'),...pick('modes')])require(P+f+'.js');
const only=process.argv.slice(2),dt=TT.CONFIG.step;let bad=0;
for(const m of Object.values(TT.modes).filter(m=>!only.length||only.includes(m.id)))for(const teams of m.either?[true,false]:[!!m.teams]){let tied=0,late=0,n=0,max=0;for(let s=1;s<=+(process.env.N||5);s++){
  const w=TT.createWorld({arena:process.env.MAP||'slab',mode:m.id,time:m.time?30:0,teams,seed:s*31,seats:Array.from({length:6},()=>({bot:2}))});w.people=true;while(w.phase!=='over'&&w.t<420){TT.step(w,dt);w.events.length=0}
  n++;max=Math.max(max,w.t);if(w.phase!=='over'){late++;continue}if(w.m.sudden)0;const r=w.result;if(r.some(e=>e.team!==r[0].team&&e.value===r[0].value))tied++}
  if(tied||late)bad++;console.log(tied||late?'FAIL':'ok  ',m.id,teams?'teams':'solo',n+' matches, level at the end '+tied+', still going at 7 minutes '+late+', longest '+max.toFixed(0)+'s')}
process.exit(bad?1:0);
