// Chase the sunset: a race west that starts in the mountains, runs down the valley and carries on out to sea.
// Your watch runs at its own pace. The sun does not: it sinks when you are slow and climbs when you are quick.
import * as W from './world.js';
import {clamp,lerp,smooth,damp,wrapAngle} from './util.js';
/** The watch at the start, and when the sun sets for everyone who stayed at home (both in hours). */
export const START=19.5,HOME=20.2;
/** Hours on the watch per second of driving: a little over two seconds a minute. */
const RATE=1/126,FALL=1/40;
export const GOALS=[[21,'21:00'],[22,'22:00'],[24,'Midnight'],[0,'As long as I can']];
export const hm=t=>{const m=Math.floor(t*60+1e-6);return`${Math.floor(m/60)%24}:${String(m%60).padStart(2,'0')}`};
/** Seconds of driving needed to reach a time on the watch. */
export const lasts=g=>(g-START)/RATE;
export const LEGS={pass:'The mountain road',valley:'The valley',beach:'The beach',sea:'Open sea'};

/** One line from the high pass to the water, in the left-hand lane the whole way. */
export function buildRoute(){
  const[M,L,,P]=W.roads,C=[],joins=[],near=(x,z,r)=>W.nearestRoad(x,z,r).i,put=(r,a,b,leg)=>{const d=b>=a?1:-1;for(let i=a;i!==b+d;i+=d){const k=(i+r.n)%r.n;C.push({x:r.x[k],z:r.z[k],o:r.half*.5,leg})}};
  const i0=near(1400,-860,P)-22,e=[P.x[P.n-1],P.z[P.n-1]];put(P,i0,P.n-5,'pass');joins.push(C.length);
  const a=near(e[0],e[1],M)+4,b=near(L.x[L.n-1],L.z[L.n-1],M)-4;put(M,a,b,'valley');joins.push(C.length);
  put(L,L.n-5,5,'valley');joins.push(C.length);const w=near(L.x[0],L.z[0],M),q=near(W.coastX(-165)+90,-165,M);put(M,w-5,q,'valley');joins.push(C.length);
  // off the road and down the grass to the water
  const s=C[C.length-1],zb=-62,xb=W.coastX(zb),B=[[s.x-26,s.z+34],[xb+42,zb-10],[xb+6,zb],[xb-60,zb]];let p=[s.x,s.z];for(const t of B){const n=Math.max(1,Math.round(Math.hypot(t[0]-p[0],t[1]-p[1])/3));for(let i=1;i<=n;i++)C.push({x:lerp(p[0],t[0],i/n),z:lerp(p[1],t[1],i/n),o:0,leg:'beach'});joins.push(C.length);p=t}
  for(const j of joins)for(let k=0;k<14;k++){const c=C.map(v=>[v.x,v.z,v.o]);for(let i=Math.max(1,j-9);i<Math.min(C.length-1,j+9);i++){C[i].x=(c[i-1][0]+2*c[i][0]+c[i+1][0])/4;C[i].z=(c[i-1][1]+2*c[i][1]+c[i+1][1])/4;C[i].o=(c[i-1][2]+2*c[i][2]+c[i+1][2])/4}}
  const T=(A,i)=>{const a=A[Math.max(0,i-1)],b=A[Math.min(A.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;return[dx/l,dz/l]},O=C.map((v,i)=>{const[tx,tz]=T(C,i);return{x:v.x+tz*v.o,z:v.z-tx*v.o,leg:v.leg}});
  // even spacing, so distances along the line are simply steps
  const R=[],ds=3;let acc=0;for(let i=0;i<O.length;i++){if(!i){R.push(O[0]);continue}const a=O[i-1],b=O[i],l=Math.hypot(b.x-a.x,b.z-a.z);while(acc+ds<=l+1e-9){acc+=ds;R.push({x:lerp(a.x,b.x,acc/l),z:lerp(a.z,b.z,acc/l),leg:b.leg})}acc-=l}
  const n=R.length,f=()=>new Float32Array(n),r={name:'Sunset',n,ds,x:f(),z:f(),h:f(),tx:f(),tz:f(),k:f(),vs:f(),leg:R.map(v=>v.leg)};
  R.forEach((v,i)=>{r.x[i]=v.x;r.z[i]=v.z;[r.tx[i],r.tz[i]]=T(R,i);r.h[i]=W.ground(v.x,v.z,false).h});
  for(let i=0;i<n;i++){const a=Math.max(0,i-3),b=Math.min(n-1,i+3);r.k[i]=wrapAngle(Math.atan2(r.tx[b],r.tz[b])-Math.atan2(r.tx[a],r.tz[a]))/((b-a)*ds)}
  // the quickest speed each metre can be taken at, for the arrows on the road
  for(let i=0;i<n;i++){let k=0;for(let j=-2;j<=2;j++)k=Math.max(k,Math.abs(r.k[clamp(i+j,0,n-1)]));r.vs[i]=Math.min(110,Math.sqrt(9.5/Math.max(k,8e-4)))}
  r.zb=zb;r.xb=xb;return r;
}
/** Where the n-th gate stands, counting out from the beach. */
export const gateAt=(r,n)=>({x:r.xb-190-n*250,z:r.zb+62+Math.sin(n*1.9)*26});

export class Chase{
  constructor(route){this.r=route;this.on=false;this.tries=0;this.state='off'}
  /** goal: hours on the watch, or 0 to go on for as long as the sun lasts. */
  begin(goal,spec,tune){this.on=true;this.state='ready';this.goal=goal;this.watch=START;this.light=.86;this.i=0;this.leg='pass';this.gate=0;this.got=0;this.at=0;this.wait=0;this.u=1;this.v=0;this.ease=Math.max(.72,1-.09*this.tries);this.ev=[];this.off=0;this.dip=false;this.fit(spec,tune)}
  /** The sun's pace suits the car: what is quick for one is a stroll for another. */
  fit(spec,tune){this.boat=spec.sea*(.72+.28*tune.p)/3.6;this.car=Math.min(1.12,.82+spec.top*tune.t/1300)}
  /** Metres per second needed to hold the sun still. */
  pace(){const l=this.leg,late=smooth(21.2,27,this.watch)*.22+Math.max(0,this.watch-27)*.05;return this.ease*(l==='pass'?16:l==='valley'?27*this.car:l==='beach'?13:this.boat*(.68+late))}
  /** Follow the car along the line. A quick search near the last place, a full one when it has wandered off. */
  find(p,all){const r=this.r;let b=1e9,bi=this.i;const a=all?0:Math.max(0,this.i-14),e=all?r.n:Math.min(r.n,this.i+50);for(let i=a;i<e;i++){const d=(r.x[i]-p.x)**2+(r.z[i]-p.z)**2;if(d<b){b=d;bi=i}}this.i=bi;this.off=Math.sqrt(b)}
  step(dt,ph,throttle){
    if(!this.on||this.state==='won'||this.state==='lost')return;const p=ph.p,r=this.r;
    if(this.state==='ready'){this.wait+=dt;if(throttle>.2||ph.speed>4)this.state='run';else return}
    this.at+=dt;this.find(p,this.off>45&&(this.ft=(this.ft||0)+dt)>.4&&!(this.ft=0));
    const sea=ph.water==='sea'&&ph.boat>.4||p.x<r.xb-20,leg=sea?'sea':r.leg[this.i];if(leg!==this.leg&&(leg==='sea'||this.leg!=='sea'||ph.boat<.1)){this.leg=leg;this.ev.push(['leg',leg])}
    // speed that counts: along the road, or straight towards the sun, whichever is better
    const i=this.i,west=-ph.v.x,v=Math.max(sea?0:ph.v.x*r.tx[i]+ph.v.z*r.tz[i],west,0);this.v=damp(this.v,v,2.2,dt);const u=this.u=this.v/this.pace(),was=this.light;
    this.light=clamp(this.light+dt*FALL*(u<1?-(1-u)*(this.light<.25?.6:1):.42*Math.min(u-1,.8)));if(was>.3&&this.light<=.3)this.ev.push(['low']);if(was<.42&&this.light>=.42&&this.dip)this.ev.push(['saved']);if(this.light<.3)this.dip=true;else if(this.light>=.42)this.dip=false;
    const w=this.watch;this.watch+=dt*RATE;if(w<HOME&&this.watch>=HOME)this.ev.push(['home']);if(Math.floor(this.watch)>Math.floor(w)&&this.watch<(this.goal||99)-.01&&Math.floor(this.watch)>20)this.ev.push(['hour',Math.floor(this.watch)]);
    if(sea){const g=gateAt(r,this.gate),dx=p.x-g.x;if(dx<0){const hit=Math.abs(p.z-g.z)<8.2;this.gate++;if(hit){this.got++;this.light=Math.min(1,this.light+.05);this.ev.push(['gate',this.got])}else this.ev.push(['miss'])}while(gateAt(r,this.gate).x>p.x+30)this.gate++}
    if(this.goal&&this.watch>=this.goal){this.watch=this.goal;this.state='won';this.tries=0;this.ev.push(['won'])}
    else if(this.light<=0){this.state='lost';this.tries++;this.ev.push(['lost'])}
  }
  /** Height of the sun in degrees for what is left of the light. */
  get elev(){return lerp(-1.05,7.2,this.light)}
  /** Minutes the sun has stayed up longer than it did at home. */
  get extra(){return Math.round((this.watch-HOME)*60)}
  /** Steering and pedals for the car to follow the line itself. grip: sideways m/s² it is happy with. */
  drive(ph,cruise,grip=4.6){
    const r=this.r,p=ph.p,v=Math.max(ph.v.dot(ph.fwd),0);let tx,tz,vt=cruise;
    if(p.x<r.xb-10||this.leg==='sea'){const g=gateAt(r,this.gate),d=g.x-p.x;tx=Math.min(g.x,p.x-24);tz=lerp(g.z,gateAt(r,this.gate+1).z,clamp(1+(d+24)/24));const a=wrapAngle(Math.atan2(tx-p.x,tz-p.z)-ph.yaw);return{throttle:clamp((cruise-v)*.3+.5),brake:0,steer:clamp(a*1.8,-.8,.8),hand:0,boost:0}}
    const bi=this.i,j=Math.min(r.n-1,bi+Math.round((6+v*.55)/r.ds));tx=r.x[j];tz=r.z[j];const look=Math.max(4,Math.hypot(tx-p.x,tz-p.z)),a=wrapAngle(Math.atan2(tx-p.x,tz-p.z)-ph.yaw);
    for(let k=0;k<70;k+=2){const q=Math.min(r.n-1,bi+k),s=r.vs[q]*Math.sqrt(grip/9.5);vt=Math.min(vt,Math.sqrt(s*s+2*4.2*Math.max(0,k*r.ds-v*.25)))}
    const e=vt-v,lock=ph.s.steer*lerp(1,.17,smooth(3,62,v))*lerp(1,.5,smooth(58,115,v));return{throttle:clamp(e*.4+.16),brake:clamp(-e*.24-.10),steer:clamp(Math.atan(2*ph.s.zf*2*Math.sin(a)/look)*1.15/lock,-1,1),hand:0,boost:0}
  }
}
