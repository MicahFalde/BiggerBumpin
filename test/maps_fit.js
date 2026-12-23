// Every map leaves room for what every game needs: goals, starting spots, the middle. node test/maps_fit.js
const J=__dirname+'/../public/js/';for(const f of['config','catalog','sim','arenas/simple'])require(J+f+'.js');let bad=0;
for(const a of Object.values(TT.arenas)){const e=[],m=a.plain,p=m.shape,area=p.reduce((s,q,i)=>{const o=p[(i+1)%p.length];return s+q[0]*o[1]-o[0]*q[1]},0)/2;
  if(area<0)e.push('outline runs the wrong way');
  const near=(x,z)=>Math.min(...p.map((q,i)=>{const o=p[(i+1)%p.length],dx=o[0]-q[0],dz=o[1]-q[1],u=Math.max(0,Math.min(1,((x-q[0])*dx+(z-q[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-q[0]-u*dx,z-q[1]-u*dz)}));
  const seg=(x,z)=>Math.min(99,...(m.walls||[]).map(q=>{const dx=q[2]-q[0],dz=q[3]-q[1],u=Math.max(0,Math.min(1,((x-q[0])*dx+(z-q[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-q[0]-u*dx,z-q[1]-u*dz)-.5}),...(m.bumps||[]).map(b=>Math.hypot(x-b[0],z-b[1])-b[2]));
  for(const s of[1,-1])for(const[x,z]of[[26,0],[26,4.8],[26,-4.8],[30.6,0],[30.6,2.7],[30.6,-2.7]]){if(!a.has(s*x,z)||near(s*x,z)<2)e.push('goal '+s*x+','+z+' rim '+near(s*x,z).toFixed(1));if(seg(s*x,z)<2.4)e.push('goal blocked '+s*x+','+z)}
  for(let i=0;i<8;i++)for(const T of[0,1]){const q=a.spawn(i,8,T);if(!a.has(q.x,q.z)||near(q.x,q.z)<2.2)e.push('start '+q.x+','+q.z+' rim '+near(q.x,q.z).toFixed(1));if(seg(q.x,q.z)<0)e.push('start in wall '+q.x+','+q.z)}
  if(seg(0,0)<3.6)e.push('middle '+seg(0,0).toFixed(1));for(const[x,z]of p)if(Math.abs(x)>36.01||Math.abs(z)>19.51)e.push('too big '+x+','+z);
  for(const l of[m.pits,m.belts])for(const q of l||[]){if(q.slice(0,4).some(n=>n%2))e.push('odd edge '+q);if(q[0]>=q[2]||q[1]>=q[3])e.push('backwards '+q)}
  if(e.length)bad++;console.log(e.length?'FAIL':'ok  ',a.id,Math.round(Math.abs(area)),[...new Set(e)].slice(0,4).join('; '))}
process.exit(bad?1:0);
