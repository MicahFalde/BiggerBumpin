// Goals to win, and matches with the clock off. node test/goals.test.js
const J=__dirname+'/../public/js/',fs=require('fs');for(const f of['config','catalog','sim','items','bots','saws'])require(J+f+'.js');for(const d of['arenas','modes'])for(const f of fs.readdirSync(J+d))require(J+d+'/'+f);
const dt=TT.CONFIG.step;let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);bad+=!c};
// the puck or ball is put in one goal again and again; returns the score at the end, or null if it never ended
function play(mode,o,n){const w=TT.createWorld(Object.assign({arena:'centerice',mode,items:false,seed:2,seats:[{team:0},{team:1}]},o));while(w.phase!=='play')TT.step(w,dt);const g=w.arena.rink;for(let t=0;t<n&&w.phase!=='over';t+=dt){w.tubs.forEach((q,i)=>Object.assign(q,{x:0,z:i?25:-25,vx:0,vz:0}));const p=w.m.puck||w.m.ball;if(p&&!p.shot)Object.assign(p,{shot:1,x:g.GX-1,z:0,y:0,vx:34,vz:0});TT.step(w,dt);w.events.length=0}return w.phase==='over'?Math.max(...w.m.goals):null}
for(const m of['hockey','ball']){ok(play(m,{win:10,time:Infinity},90)===10,m+': clock off, first to 10');ok(play(m,{win:3},40)===3,m+': first to 3')}
ok(play('hockey',{},60)===5,'hockey on its own is still first to 5');ok(play('hockey',{win:0,time:1},60)>5,'no goal limit: only the clock ends it');
{const w=TT.createWorld({arena:'centerice',mode:'hockey',seed:4,time:Infinity,win:10,seats:Array.from({length:6},()=>({bot:2}))});for(let t=0;t<400;t+=dt){TT.step(w,dt);w.events.length=0}ok(w.phase==='play'&&w.m.left===Infinity||w.phase==='over'&&Math.max(...w.m.goals)>=10,'bots play on past the usual two minutes, '+w.m.goals.join(' to '))}
console.log(bad?bad+' failed':'all ok');process.exit(bad?1:0);
