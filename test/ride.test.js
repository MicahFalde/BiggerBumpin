// The ride setting: two tables over one shared P, and the catalog that follows them. node test/ride.test.js
const fs=require('fs'),P=__dirname+'/../public/js/',pick=d=>fs.readdirSync(P+d).filter(f=>f.endsWith('.js')).map(f=>d+'/'+f.slice(0,-3));for(const f of['config','catalog','sim','items','bots','saws',...pick('arenas'),...pick('modes')])require(P+f+'.js');
let bad=0;const top={};const ck=(ok,m)=>{console.log(ok?'ok  ':'FAIL',m);if(!ok)bad++},dt=TT.CONFIG.step,H=TT.PHYS;
const CARS='kitsune,bento,onigiri,ronin,tanuki,raijin,wasabi,yokai',TUB='pinch,moss,dottie,reggie,inka,barnaby,skip,marlow';
const ids=()=>TT.DRIVERS.map(d=>d.id).join(',');
// One match of one ride: the whole table is read off P, so every number is checked against its own value rather than a literal.
function match(r){TT.setRide(r);const w=TT.createWorld({mode:'hill',arena:'slab',seed:4,items:false,ride:r,seats:[{},{}]});while(w.phase!=='play')TT.step(w,dt);w.tubs.forEach((t,i)=>Object.assign(t,{x:-20+i*9,z:8,vx:0,vz:0,a:0}));w.events.length=0;return w}
const run=(w,t,n,st)=>{let top=0;for(let i=0;i<n;i++){t.input={x:1,z:0,boost:false,item:false,drift:st};TT.step(w,dt);top=Math.max(top,Math.hypot(t.vx,t.vz))}return top};
ck(TT.ride==='cars'&&H.size===1.8&&H.maxSpeed===36,'on load the match is the street cars: size 1.8, top speed 36');
{const w=match('cars'),[t]=w.tubs,v=run(w,t,360);
 ck(w.ride==='cars'&&t.r===1.8&&t.r===H.size,'a cars world carries its own ride and the big car radius');
 top.cars=v;}
{const w=match('bumper'),[t]=w.tubs,v=run(w,t,720);
 ck(w.ride==='bumper'&&t.r===1.2&&t.r===H.size,'the tub is the smaller car, off the same table');
 top.bumper=v;}
ck(top.bumper>10&&top.cars>top.bumper*1.05,'over the same stretch the street car is the quicker: '+top.cars.toFixed(1)+' against '+top.bumper.toFixed(1));
{const w=match('bumper'),[t]=w.tubs;run(w,t,40,true);
 ck(!t.drift&&!t.turbo&&!t.slid,'the tub has no tail to swing: held drift leaves it alone');
 for(let i=0;i<120;i++){t.input={x:Math.cos(i/24),z:-Math.sin(i/24),boost:false,item:false,drift:true};TT.step(w,dt)}
 ck(!t.drift&&!t.turbo&&!t.slid,'not even through a turn');}
{const w=match('cars'),[t]=w.tubs; // the stick has to leave its middle before a slide counts, so a turn is where the two rides part
 for(let i=0;i<120;i++){t.input={x:Math.cos(i/24),z:-Math.sin(i/24),boost:false,item:false,drift:true};TT.step(w,dt)}
 ck(t.drift===true&&t.slid>0,'the street car does swing its tail through the same turn (slid '+t.slid.toFixed(2)+')');
 t.input={x:0,z:-1,boost:false,item:false,drift:false};TT.step(w,dt);ck(t.turbo>0,'and pays a burst out on release');}
{const before=Object.assign({},H);TT.setRide('bumper');
 ck(H.size===1.2&&H.accel===48&&H.boostAccel===88&&H.maxSpeed===30&&H.daze===Infinity&&H.canDrift===false,'the tub table is in force, down to an endless daze and no drift');
 TT.setRide('cars');ck(Object.keys(H).every(k=>H[k]===before[k]),'switching back restores every number in TT.PHYS exactly');
 TT.setRide('bumper');TT.setRide('cars');TT.setRide('bumper');TT.setRide('cars');
 ck(Object.keys(H).every(k=>H[k]===before[k]),'and does so again after more switching: nothing leaks through the shared object');}
{const D=TT.DRIVERS,PA=TT.PATTERNS,FL=TT.FLAGS;
 TT.setRide('bumper');
 ck(TT.DRIVERS===D&&TT.PATTERNS===PA&&TT.FLAGS===FL,'the same array objects are still what the other files hold');
 ck(ids()===TUB,'the eight sea creatures, in order');
 ck(TT.PATTERNS.length===6&&TT.FLAGS.length===6,'six patterns and six flags, as the tub is built');
 TT.setRide('cars');
 ck(TT.DRIVERS===D&&ids()===CARS,'back to the eight cars, in the same array');
 ck(TT.PATTERNS[2]==='Two-tone'&&TT.FLAGS[5]==='Roof lights','with the street names on them');}
{TT.setRide('bumper');TT.setRide('nonsense');
 ck(TT.ride==='cars'&&H.size===1.8&&ids()===CARS,'an id nobody knows is the street cars, table and catalog both');
 TT.setRide();ck(TT.ride==='cars'&&ids()===CARS,'and so is no id at all');
 const w=TT.createWorld({mode:'hill',arena:'slab',seed:4,items:false,seats:[{}]});ck(w.ride==='cars','a world built without a ride is a cars match');}
console.log(bad?bad+' failed':'all ok');process.exit(bad?1:0);
