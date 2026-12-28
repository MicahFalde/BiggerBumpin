// Every map leaves room for what it claims: one piece, four clear starts a side, every hatch reachable, goals and a face-off spot where it has them. node test/maps_fit.js
const J=__dirname+'/../public/js/';for(const f of['config','catalog','sim','items','bots','arenas/simple','arenas/weird','arenas/winter','modes/hill'])require(J+f+'.js');let bad=0,n=0;
for(const a of Object.values(TT.arenas)){n++;const e=[],m=a.plain,l=m.loops(),w=TT.createWorld({arena:a.id,mode:'hill',seed:1,items:false,seats:[{},{}]});
  if(l.length!==1)e.push('in '+l.length+' pieces');for(const o of l)for(const[x,z]of o.out)if(Math.abs(x)>36.05*TT.ROOM||Math.abs(z)>19.6*TT.ROOM){e.push('too big '+x.toFixed(1)+','+z.toFixed(1));break}
  const s=m.starts();for(const k of[0,1]){if(s[k].length<4)e.push('side '+k+' has '+s[k].length+' starts');for(const q of s[k]){if(!a.has(...q)||m.clear(...q)<2.3)e.push('start '+q+' clear '+m.clear(...q).toFixed(1));if(k?q[0]>=0:q[0]<=0)e.push('start on the wrong side '+q)}}
  const all=[...s[0],...s[1]];all.forEach((p,i)=>all.forEach((q,j)=>{if(i<j&&Math.hypot(p[0]-q[0],p[1]-q[1])<3.8)e.push('starts together '+p+' '+q)}));
  if(a.rink){const R=a.rink;for(const s of[1,-1]){for(const[x,z]of[[R.GX,-R.GOAL],[R.GX,0],[R.GX,R.GOAL],[R.GX+R.D,0],[R.GX+R.D,2.7],[R.GX+R.D,-2.7]]){const c=m.clear(s*x,s*R.GZ+z);if(c<2)e.push('goal '+s*x+','+(s*R.GZ+z)+' clear '+c.toFixed(1))}const c=m.clear(s*(R.GX-3),s*R.GZ);if(c<3.4)e.push('mouth '+c.toFixed(1))}}
  if(a.rink){const[x,z]=m.mid||[0,0];if(m.clear(x,z)<3.2)e.push('face-off '+m.clear(x,z).toFixed(1))}
  const N=TT.nav.of(w),F=TT.nav.flood(w,N,w.tubs[0]);let cut=0;for(const i of N.list)if(N.link[i]&&(!F||F.dist[i]>=1e9))cut++;if(cut)e.push(cut+' hatches cut off');
  if(e.length){bad++;console.log('FAIL',a.id,[...new Set(e)].slice(0,5).join('; '))}}
console.log(n+' maps, '+bad+' bad');process.exit(bad?1:0);
