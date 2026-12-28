// How wide a car every map lets through: the tightest gap on the roomiest way between the two sides. node test/lanes.js [least]
const J=__dirname+'/../public/js/';for(const f of['config','catalog','sim','items','bots','arenas/simple','arenas/weird','arenas/winter','modes/hill'])require(J+f+'.js');
const LEAST=+process.argv[2]||0,S=.75,out=[];
for(const a of Object.values(TT.arenas)){const m=a.plain;if(!m)continue;const g=new Map(),K=(i,k)=>i+','+k,F=a.frame;
  for(let i=Math.floor(-F.x/S);i<=F.x/S;i++)for(let k=Math.floor(-F.z/S);k<=F.z/S;k++)if(a.has(i*S,k*S))g.set(K(i,k),m.clear(i*S,k*S));
  const near=q=>{const i=Math.round(q[0]/S),k=Math.round(q[1]/S);for(let r=0;r<4;r++)for(let x=-r;x<=r;x++)for(let z=-r;z<=r;z++)if(g.has(K(i+x,k+z)))return K(i+x,k+z)};
  const st=m.starts(),from=near(st[0][0]),reach=lo=>{const seen=new Set([from]),q=[from];while(q.length){const[i,k]=q.pop().split(',').map(Number);for(const[x,z]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=K(i+x,k+z);if(!seen.has(n)&&g.get(n)>=lo){seen.add(n);q.push(n)}}}return seen};
  let lo=0,hi=12;for(let n=0;n<9;n++){const c=(lo+hi)/2,s=reach(c);st.flat().every(q=>s.has(near(q)))?lo=c:hi=c}
  out.push([a.id,lo])}
out.sort((a,b)=>a[1]-b[1]);console.log(out.map(([i,v])=>i+' '+v.toFixed(1)).join('  '));const bad=out.filter(o=>o[1]<LEAST);if(LEAST)console.log(bad.length+' too tight');process.exit(bad.length?1:0);
