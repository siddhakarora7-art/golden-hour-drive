// Rigid-body car with four sprung wheels, slip-based tyres and gentle assists that make sliding fun.
import * as THREE from 'three';
import * as W from './world.js';
import {clamp,lerp,smooth,damp,wrapAngle} from './util.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const MU={road:1,verge:.80,grass:.70,sand:.58,ice:.17};
/** Engine tunes (power, top speed) and nitro kits (push in m/s², seconds a full tank lasts, extra top speed). */
export const TUNES={easy:{name:'Gentle',p:.50,t:.72},fast:{name:'Fast',p:1,t:1},wild:{name:'Flat out',p:1.45,t:1.13}};
export const KITS={off:{name:'None',a:0,s:1,t:0},street:{name:'Street',a:6,s:4.2,t:.10},race:{name:'Race',a:10.5,s:3.8,t:.20}};
/** Top speed in km/h on the flat, with or without nitro: where the push equals the drag. */
export function topSpeed(s,t=TUNES.fast,k=KITS.off){const top=s.top*t.t/3.6*1.03,vm=top*(1.02+k.t),P=s.power*t.p*745,D=.6*(s.cd||.60);let v=10;for(;v<220;v+=.25){const push=P/v*smooth(vm,vm*.93,v)+s.mass*k.a*smooth(vm*1.01,vm*.88,v);if(push<D*v*v+s.mass*.0144*v)break}return Math.round(v*3.6)}
export const steerLock=(s,v)=>s.steer*lerp(1,.17,smooth(3,62,v))*lerp(1,.5,smooth(58,115,v));
export class Physics{
  constructor(spec){this.tune=TUNES.fast;this.kit=KITS.race;this.endless=false;this.boost=0;this.nb=0;this.setSpec(spec);this.p=V();this.q=new THREE.Quaternion();this.v=V();this.w=V();this.steer=0;this.gear=1;this.rpm=.2;this.shift=0;this.wheels=[0,1,2,3].map(i=>({x:0,c:.1,pc:.1,spin:0,rot:0,ground:false,slip:0,surf:'road',load:0}));this.thr=0;this.brk=0;this.hb=0;this.gx=0;this.gz=0;this.air=0;this.events=[];this.wet=0;this.snow=0;this.ice=false;this.assist=1;this.nitro=1;this.boat=0;this.afloat=0;this.wt=0;this.wind=.5;this.st=0;this.water=''}
  setSpec(s){this.s=s;this.m=s.mass;this.rest=.30+s.trav;this.kS=s.mass*9.81/4/.105;this.kD=2*Math.sqrt(this.kS*s.mass/4)*.62;const I=s.ik||[.55,1.75,.42];this.ix=s.mass*I[0];this.iy=s.mass*I[1];this.iz=s.mass*I[2];this.ov=s.ov||.72;this.com=s.R+.10;
    this.mount=[[s.wx,s.zf],[-s.wx,s.zf],[s.wx,s.zr],[-s.wx,s.zr]].map(a=>V(a[0],s.R-this.com+this.rest-.105,a[1]));
    this.setTune()}
  setTune(t=this.tune,k=this.kit,endless=this.endless){this.tune=t;this.kit=k;this.endless=endless;const top=this.top=this.s.top*t.t,n=top>330?8:top>220?7:top>170?6:5;this.gears=Array.from({length:n},(_,i)=>top/3.6*Math.pow((i+1)/n,.82)*1.03);this.gear=Math.min(this.gear||1,n)}
  /** Top up the tank; good driving pays in nitro. */
  fill(x){if(this.kit.a)this.nitro=clamp(this.nitro+x)}
  place(x,z,yaw){
    // sit the car flat on the slope it lands on, so it never appears to hover while the game is paused
    const s=Math.sin(yaw),c=Math.cos(yaw),H=(a,b)=>W.ground(x+s*a+c*b,z+c*a-s*b,this.ice).h,f=H(1.3,0),r=H(-1.3,0),l=H(0,.75),t=H(0,-.75);
    this.water=W.waterAt(x,z,this.ice,.8);this.boat=this.water?1:0;this.afloat=this.boat;this.fromRamp=false;this.st=0;
    if(this.water){const w=W.wave(x,z,this.wt,this.wind);this.p.set(x,w.h+this.com-.10,z);this.q.setFromAxisAngle(V(0,1,0),yaw);this.v.set(0,0,0);this.w.set(0,0,0);this.gear=1;this.grounded=0;return}
    const up=V(-c*(l-t)/1.5-s*(f-r)/2.6,1,s*(l-t)/1.5-c*(f-r)/2.6).normalize();
    this.p.set(x,Math.max((f+r)/2,(l+t)/2,W.ground(x,z,this.ice).h),z).addScaledVector(up,this.com+.004);this.q.setFromAxisAngle(V(0,1,0),yaw).premultiply(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),up));this.v.set(0,0,0);this.w.set(0,0,0);this.gear=1;for(const w of this.wheels){w.pc=w.c=.1;w.spin=0}this.grounded=4}
  onRoad(road,i,dir=1,lane=1){const x=road.x[i]+road.tz[i]*road.half*.5*lane*dir,z=road.z[i]-road.tx[i]*road.half*.5*lane*dir;this.place(x,z,Math.atan2(road.tx[i]*dir,road.tz[i]*dir))}
  get fwd(){return V(0,0,1).applyQuaternion(this.q)}get up(){return V(0,1,0).applyQuaternion(this.q)}get left(){return V(1,0,0).applyQuaternion(this.q)}
  get speed(){return this.v.length()}
  get yaw(){const f=this.fwd;return Math.atan2(f.x,f.z)}
  step(dt,inp){const n=Math.max(1,Math.ceil(dt/.0042));for(let i=0;i<n;i++)this.sub(dt/n,inp)}
  sub(h,inp){
    this.gy=this.p.y-this.com;const s=this.s,m=this.m,f=this.fwd,u=this.up,l=this.left,vf=this.v.dot(f),sp=this.v.length();
    const on=inp.boost&&this.kit.a>0&&inp.brake<.2&&vf>-2&&(this.nitro>(this.boost?0:.06)||this.endless)?1:0;if(on!==this.boost)this.events.push(on?'nitro':'nitroEnd');this.boost=on;this.nb=damp(this.nb,on,on?7:4,h);this.nitro=clamp(this.nitro+(on?(this.endless?0:-h/this.kit.s):h*.055));
    if(on)inp={...inp,throttle:1};
    this.thudT=(this.thudT||0)-h;this.thr=damp(this.thr,inp.throttle,inp.throttle>this.thr?9:16,h);this.brk=damp(this.brk,inp.brake,14,h);this.hb=damp(this.hb,inp.hand,18,h);
    // steering: less lock with speed, plus help pointing the wheels where the car is going
    const vl=this.v.dot(l),beta=sp>4&&vf>1?Math.atan2(vl,Math.abs(vf)):0,lock=steerLock(s,Math.abs(vf));
    let want=inp.steer*lock;if(vf>5)want+=clamp(beta*.62*this.assist,-.45,.45);want=clamp(want,-s.steer,s.steer);this.steer=damp(this.steer,want,lerp(13,8,clamp(sp/50)),h);
    // the lie of the land under the car, averaged over a few metres
    const hc=this.g(this.p.x,this.p.z).h,Ns=this.normal(this.p.x,this.p.z,2.2),gap=(this.p.y-hc)*Ns.y-this.com,touch=Math.max((this.grounded||0)/4,Math.min(1,this.afloat*1.6)),overSea=!!this.water&&hc<-.6;
    const F=V(0,-9.81*m,0),T=V();let grounded=0,slipSum=0,onRamp=false;
    // a car is heavy: away from the jump ramps it hugs crests and comes down quickly
    if(touch<.75){const hv=this.fromRamp?.62:gap<1.5?1.75:1.05,k=1-touch;F.addScaledVector(gap<1.5&&!this.fromRamp?Ns:V(0,1,0),-9.81*m*hv*k);const up=this.v.dot(Ns);if(!this.fromRamp&&!overSea){if(gap<1.8&&up>1.5)this.v.addScaledVector(Ns,-(up-1.5)*k*(1-Math.exp(-h*13)));else if(this.v.y>2)this.v.y-=(this.v.y-2)*(1-Math.exp(-h*3.2))}}
    // charging a steep bank costs speed; only made ramps throw the car
    if(!this.fromRamp&&!overSea&&gap<1.8&&sp>8){const cs=this.v.y/sp,cap=lerp(120,s.step?17:13,smooth(.17,s.step?.72:.60,cs));if(cs>.17&&sp>cap)this.v.multiplyScalar(lerp(1,cap/sp,1-Math.exp(-h*4.5)))}
    // tyres and nitro run out of bite as the slope steepens
    const rise=f.y,climb=s.step?smooth(.84,.60,rise):smooth(.72,.46,rise);
    // engine and gears
    const vk=Math.abs(vf),g=this.gears,top=g[g.length-1];const lo=this.gear>1?g[this.gear-2]:0;let r=clamp(vk/g[this.gear-1],0,1.05);
    if(this.shift>0)this.shift-=h;else if(vf>-1){if(r>.965&&this.gear<g.length){this.gear++;this.shift=.16;this.events.push('shift')}else if(this.gear>1&&vk<lo*(this.thr>.7?.80:.62)){this.gear--;this.shift=.10}}
    r=clamp(vk/g[this.gear-1],0,1.05);const wsl=clamp(this.wheels[2].slip*.35)*this.thr;this.rpm=damp(this.rpm,clamp(Math.max(.17,r*.98+wsl*.3,this.shift>0?0:0),0,1),14,h);
    const vmax=top*(1.02+this.nb*this.kit.t);
    const P=s.power*this.tune.p*745*(.60+.40*smooth(.1,.7,this.rpm));let drive=Math.min(P/Math.max(vk,7),m*10.5)*this.thr*(this.shift>0?.3:1)*smooth(vmax,vmax*.93,vk)*climb;
    let brake=this.brk;if(this.brk>.05&&vf<1.2&&inp.brake>0){drive=-m*3.4*this.brk*smooth(14,8,-vf);brake=0;this.rev=true}else this.rev=false;if(vf<-1&&this.thr>.1){brake=this.thr;drive=0}
    const aero=.5*1.2*(s.cd||.60)*sp*sp;F.addScaledVector(this.v,-aero/Math.max(sp,.1)-m*(.004+.010*(1-this.thr)));F.addScaledVector(u,-clamp(sp*sp*.55,0,m*3.4)*Math.max((this.grounded||0)/4,this.fromRamp||overSea?0:.25));
    if(this.nb>.02)F.addScaledVector(f,m*this.kit.a*this.nb*smooth(vmax*1.01,vmax*.88,vk)*Math.max((this.grounded||0)/4,this.fromRamp?.30:.04)*climb);const wing=1+Math.min(.42,sp*sp*.000052);
    for(let i=0;i<4;i++){
      const w=this.wheels[i],R=this.mount[i].clone().applyQuaternion(this.q),px=this.p.x+R.x,pz=this.p.z+R.z,G=this.g(px,pz),gh=G.h;w.surf=G.surf;
      // height field ray: distance along the car's down axis to the ground
      const N=this.normal(px,pz,.7,gh),hy=(this.p.y+R.y-gh)*N.y,cu=Math.max(u.dot(N),.35),len=hy/cu-s.R,c=this.rest-len;if(G.ramp)onRamp=true;w.x=clamp(this.rest-c,this.rest-.30,this.rest+.02);w.ground=c>0&&u.y>.15;
      if(!w.ground){w.pc=0;w.c=0;w.slip=damp(w.slip,0,6,h);w.spin=damp(w.spin,i>1?this.thr*60+vf/s.R:vf/s.R,1.5,h);w.rot+=w.spin*h;w.load=0;continue}
      grounded++;
      const cc=Math.min(c,.34),cv=(cc-w.pc)/h;w.pc=cc;w.c=cc;const o=i^1,ar=(cc-this.wheels[o].c)*this.kS*.42;let load=this.kS*cc+this.kD*clamp(cv,-3,4)+ar;if(c>.26)load+=(c-.26)*this.kS*5;load=clamp(load,0,m*22);w.load=load;
      const cp=V(R.x,gh-this.p.y,R.z),vel=V().crossVectors(this.w,cp).add(this.v);
      let mu=MU[G.surf]*s.grip*1.12*wing;const loose=G.surf!=='road'&&G.surf!=='ice';if(s.step)mu*=loose?1.28:1;if(this.snow>.3&&G.surf!=='ice')mu*=lerp(1,s.step?.78:.66,this.snow);else mu*=lerp(1,.84,this.wet);const steep=s.step?smooth(.74,.56,N.y):smooth(.82,.66,N.y);mu*=1-steep*.94;
      const a=i<2?this.steer:0,ca=Math.cos(a),sa=Math.sin(a);const wf=V().copy(f).multiplyScalar(ca).addScaledVector(l,sa);wf.addScaledVector(N,-wf.dot(N)).normalize();const wl=V().crossVectors(N,wf);
      const vF=vel.dot(wf),vL=vel.dot(wl),al=Math.atan2(vL,Math.abs(vF)+2.2);
      let gripL=load*mu;if(i>1){gripL*=1.05-.62*this.hb;gripL*=1-.20*this.thr*smooth(.10,.32,Math.abs(al))*(1-.3*this.assist*0)}
      const B=i<2?9.5:10.5,C=1.38;let fy=-gripL*Math.sin(C*Math.atan(B*al));
      const share=s.step?.25:(i<2?.14:.36);let fx=drive*share;const bk=brake*m*14.5*(i<2?.31:.19)+(i>1?this.hb*m*2.6:0);if(bk>0)fx-=Math.sign(vF)*Math.min(bk,Math.abs(vF)*m/4/h*.5);fx-=vF*m*(loose?.028+.060*smooth(.94,.74,N.y):.0026)*(s.step?.5:1);
      const mx=load*mu*1.05,tot=Math.hypot(fx,fy);if(Math.abs(fx)>mx)fx=Math.sign(fx)*mx;if(tot>mx){const k=Math.sqrt(Math.max(0,mx*mx-fx*fx*.55));fy=Math.sign(fy)*Math.min(Math.abs(fy),k)}
      const lat=Math.abs(vL),lng=Math.abs(drive*share)/Math.max(mx,1);w.slip=damp(w.slip,smooth(.10,.34,Math.abs(al))*smooth(2,7,lat+sp*.1)+(i>1||s.step?smooth(.9,1.5,lng)*(this.thr>.6?1:0)*smooth(16,2,vk)*.8:0)+(this.hb>.5&&i>1&&sp>4?.7:0),12,h);slipSum+=w.slip;
      const target=(this.hb>.6&&i>1)?0:vF/s.R*(1+(i>1?w.slip*this.thr*.5:0));w.spin=damp(w.spin,target,18,h);w.rot+=w.spin*h;
      const f3=V().addScaledVector(N,load).addScaledVector(wf,fx).addScaledVector(wl,fy);F.add(f3);
      const arm=cp.clone();const lf=V().addScaledVector(wf,fx).addScaledVector(wl,fy);T.add(V().crossVectors(R.clone(),V().addScaledVector(N,load)));arm.addScaledVector(u,this.com*.62);T.add(V().crossVectors(arm,lf));
    }
    const sail=this.float(h,inp,F,T,f,l,u,vf,sp);
    // body frame rotation
    const iq=this.q.clone().invert(),tb=T.applyQuaternion(iq),wb=this.w.clone().applyQuaternion(iq);tb.x/=this.ix;tb.y/=this.iy;tb.z/=this.iz;
    if(sail){wb.y=damp(wb.y,sail.yaw,3.2*sail.wet,h);tb.z+=sail.lean;tb.x+=sail.trim;wb.x*=Math.exp(-h*2.2);wb.z*=Math.exp(-h*2.6)}
    else if(grounded>=2){const lim=1.35+(this.hb>.3?.9:0);wb.y*=Math.exp(-h*(Math.abs(wb.y)>lim?4.5:.9+.8*this.assist+smooth(45,100,sp)*1.8));tb.y+=inp.steer*this.hb*smooth(4,14,sp)*2.4;wb.x*=Math.exp(-h*2.0);wb.z*=Math.exp(-h*2.4)}
    else{wb.multiplyScalar(Math.exp(-h*.9));const lv=(gap<7?Ns.clone().lerp(V(0,1,0),clamp(gap/7)):V(0,1,0)).applyQuaternion(iq),a=this.fromRamp?6:11,b=this.fromRamp?3:4.6;if(lv.y<.2){const n=Math.hypot(lv.x,lv.z);if(n<.2)lv.x=1;else{lv.x/=n;lv.z/=n}}tb.x+=lv.z*a-wb.x*b;tb.z+=-lv.x*a-wb.z*b}
    wb.addScaledVector(tb,h);wb.clampLength(0,7);this.w.copy(wb.applyQuaternion(this.q));
    const a=F.multiplyScalar(1/m);this.gx=damp(this.gx,a.dot(l)/9.81,7,h);this.gz=damp(this.gz,a.dot(f)/9.81,7,h);
    this.v.addScaledVector(a,h);if(sp<.6&&this.thr<.05&&!this.rev&&grounded>2)this.v.multiplyScalar(Math.exp(-h*6));
    this.p.addScaledVector(this.v,h);const wq=new THREE.Quaternion(this.w.x*h/2,this.w.y*h/2,this.w.z*h/2,0).multiply(this.q);this.q.x+=wq.x;this.q.y+=wq.y;this.q.z+=wq.z;this.q.w+=wq.w;this.q.normalize();
    this.rampSides();
    // the shell must never sink through the ground
    this.shell(0,-.34-(1-Math.max(u.y,0))*.45,true);this.shell(s.zf+this.ov,-this.com+.34);this.shell(s.zr-this.ov,-this.com+.34);
    if(onRamp)this.fromRamp=true;else if(grounded>2)this.fromRamp=false;
    this.grounded=grounded;this.slip=slipSum/4;this.beta=beta;if(grounded===0&&this.afloat<.12)this.air+=h;else if(this.air>0){if(this.air>.35)this.events.push(['land',this.air,this.afloat>0]);this.air=0}
    this.flip=u.y<.25&&sp<4?(this.flip||0)+h:0;
  }
  /** Hull on water: buoyancy at five points on the moving swell, a keel that resists sideslip, jet drive and a lean into turns. */
  float(h,inp,F,T,f,l,u,vf,sp){
    const s=this.s,m=this.m;this.wt+=h;
    // fold the wheels a moment before deep water, and put them down again a moment before the beach
    const ax=this.p.x+this.v.x*.75,az=this.p.z+this.v.z*.75,here=W.waterAt(this.p.x,this.p.z,this.ice,.25),low=this.p.y-this.com<1.6;this.water=here;
    const want=low&&(here&&W.heightAt(this.p.x,this.p.z)<-.7&&W.heightAt(ax,az)<-.45||!here&&W.waterAt(ax,az,this.ice,1))?1:here&&this.boat>.5&&W.heightAt(ax,az)<-.5?1:0;
    if(want!==this.want){if(this.want!==undefined)this.events.push([want?'boat':'wheels']);this.want=want}this.boat=clamp(this.boat+(want?h/.95:-h/.8));
    this.st=damp(this.st,inp.steer,5.5,h);
    if(!here){this.afloat=damp(this.afloat,0,8,h);return null}
    let wet=0;const pts=[[.82,s.zr-.55,.23],[-.82,s.zr-.55,.23],[.80,s.zf-.05,.20],[-.80,s.zf-.05,.20],[0,s.zf+1.0,.14]],k=m*9.81/.38,plane=smooth(5,22,Math.abs(vf));
    for(const[x,z,w]of pts){const r=V(x,-.30-this.com,z).applyQuaternion(this.q),px=this.p.x+r.x,pz=this.p.z+r.z,W1=W.wave(px,pz,this.wt,this.wind),d=Math.min(W1.h-this.p.y-r.y,W1.d);if(d<=0)continue;
      const vy=this.v.y+this.w.z*r.x-this.w.x*r.z-W1.t-(W1.x*this.v.x+W1.z*this.v.z)*.85,c=Math.min(d/.38,2.6);wet+=w*clamp(d/.12);
      const fy=clamp(k*w*.38*c-vy*m*w*(vy<0?6.5:6.5)*Math.min(1,c*1.6),0,m*w*46),q=V(-W1.x*fy*.35,fy,-W1.z*fy*.35);F.add(q);T.add(V().crossVectors(r,q));
      if(vy<-4.2&&(this.slamT||0)<=0){this.slamT=.35;this.events.push(['slam',-vy,z>0?1:-1])}}
    this.slamT=(this.slamT||0)-h;this.afloat=damp(this.afloat,wet,14,h);if(wet<.02)return null;
    const g=clamp(this.boat*1.6-.5),fh=V(f.x,0,f.z).normalize(),lh=V(l.x,0,l.z).normalize(),vl=this.v.dot(lh),top=s.sea/3.6*(.72+.28*this.tune.p),A=lerp(7,9.5,smooth(.5,1.4,this.tune.p))*(s.step?.92:1);
    const run=Math.max(vf,0)/top;let a=this.thr*A*g*(1-.35*smooth(0,.3,run)*smooth(.7,.3,run));a-=A*run*run*(vf>0?1:0)+vf*lerp(.34,.05,Math.max(this.thr,this.nb));
    if(this.nb>.02)a+=this.kit.a*.95*this.nb*g*smooth(1.42,.95,run);if(this.brk>.05)a-=this.brk*(vf>1?8:4*smooth(-9,-5,vf));
    F.addScaledVector(fh,a*m*wet);F.addScaledVector(lh,-clamp(vl*lerp(2.5,.75,this.hb),-15,15)*m*wet);F.y+=m*9.81*.42*plane*wet;
    this.rev=this.brk>.05&&vf<1;const av=Math.abs(vf),yaw=this.st*lerp(.40,1.15,smooth(0,9,av))*lerp(1,.56,smooth(14,48,av))*(1+.55*this.hb)*smooth(0,2.5,av+this.thr*2.5)*(vf<-.8?-1:1);
    return{yaw,wet,lean:(-clamp(this.w.y*vf*.017,-.24,.24)-(u.y<0?Math.sign(l.y||1)*1.4:Math.asin(clamp(l.y,-1,1))))*34*wet,trim:-(.075*smooth(2,11,av)*lerp(1,.5,smooth(16,40,av))*(vf>0?1:0)-Math.asin(clamp(f.y,-1,1)))*30*wet};
  }
  /** The ground under a point, as seen from the car's own height. */
  g(x,z){return W.ground(x,z,this.ice,this.gy)}
  /** The sides and back of a jump ramp are solid. */
  rampSides(){for(const r of W.ramps){const dx=this.p.x-r.x,dz=this.p.z-r.z;if(dx*dx+dz*dz>900)continue;const f=this.fwd,ca=Math.abs(f.x*r.fx+f.z*r.fz),L=this.s.bike?1.1:1.9,H=this.s.hw||.8,ex=L*ca+H*(1-ca),es=L*(1-ca)+H*ca,a=dx*r.fx+dz*r.fz,b=dx*r.fz-dz*r.fx;if(a<0||a>r.len+ex||Math.abs(b)>r.w/2+es)continue;const top=r.y+r.hgt*Math.pow(clamp(a/r.len),1.35);if(top<this.gy+.45)continue;
    const pb=r.w/2+es-Math.abs(b),pa=r.len+ex-a,sd=Math.sign(b)||1,back=pa<pb,nx=back?r.fx:r.fz*sd,nz=back?r.fz:-r.fx*sd,d=Math.min(back?pa:pb,.25);this.p.x+=nx*d;this.p.z+=nz*d;const vn=this.v.x*nx+this.v.z*nz;if(vn<0){this.v.x-=nx*vn*1.2;this.v.z-=nz*vn*1.2;this.v.x*=.94;this.v.z*=.94;if(vn<-2&&(this.thudT||0)<=0){this.thudT=.18;this.events.push(['thud',-vn])}}}}
  /** Ground normal around a point, from heights a little way to each side. */
  normal(x,z,e,h0){const c=this.g(x,z);if(c.ramp)return V(-c.ramp.fx*c.rs,1,-c.ramp.fz*c.rs).normalize();if(h0===undefined)return V(this.g(x-e,z).h-this.g(x+e,z).h,2*e,this.g(x,z-e).h-this.g(x,z+e).h).normalize();return V(h0-this.g(x+e,z).h,e,h0-this.g(x,z+e).h).normalize()}
  /** One point of the bodywork against the ground. Glancing touches slide; running into a bank costs the speed it should. */
  shell(z,y,centre){
    const r=centre?V():V(0,y,z).applyQuaternion(this.q),px=this.p.x+r.x,pz=this.p.z+r.z,gh=this.g(px,pz).h,py=this.p.y+(centre?y:r.y);if(py>=gh)return;
    const N=this.normal(px,pz,.9),d=(gh-py)*N.y;this.p.addScaledVector(N,centre?d:Math.min(d*.35,.12));
    const vn=this.v.dot(N)+(centre?0:V().crossVectors(this.w,r).dot(N));if(vn>=0)return;const im=-vn,sp=this.v.length(),k=centre?1:.38;
    this.v.addScaledVector(N,im*k);const vt=this.v.clone().addScaledVector(N,-this.v.dot(N)),tl=vt.length(),head=im/Math.max(sp,1),fr=lerp(.04,1,smooth(.22,.62,head));if(tl>.1)this.v.addScaledVector(vt,-Math.min(.9,fr*im*k/tl));
    if(!centre){const t=V().crossVectors(r,N).multiplyScalar(im*k*this.m),iq=this.q.clone().invert();t.applyQuaternion(iq);t.x/=this.ix;t.y/=this.iy;t.z/=this.iz;this.w.add(t.clampLength(0,2.2).applyQuaternion(this.q))}
    if(im>4&&(this.thudT||0)<=0){this.thudT=.18;this.events.push(['thud',im])}
  }
  /** Push out of a solid circle. Returns the impact speed. */
  hit(x,z,r,soft=0){const dx=this.p.x-x,dz=this.p.z-z,f=this.fwd,hl=this.s.hl||1.45,t=clamp(-(dx*f.x+dz*f.z),-hl,hl),cx=dx+f.x*t,cz=dz+f.z*t,d=Math.hypot(cx,cz),R=r+(this.s.hw||.86);if(d>=R||d<1e-4)return 0;const nx=cx/d,nz=cz/d,vn=this.v.x*nx+this.v.z*nz;
    this.p.x+=nx*(R-d);this.p.z+=nz*(R-d);if(vn<0){this.v.x-=nx*vn*(1.25-soft);this.v.z-=nz*vn*(1.25-soft);this.v.x*=.86;this.v.z*=.86;const ax=f.x*t,az=f.z*t;this.w.y+=clamp((az*nx-ax*nz)*-vn*-.10,-2,2);return -vn}return 0}
  state(){return[this.p.x,this.p.y,this.p.z,this.q.x,this.q.y,this.q.z,this.q.w,this.v.x,this.v.y,this.v.z,this.w.x,this.w.y,this.w.z,this.gear,this.steer,this.rpm,this.nitro,this.boat]}
  restore(a){this.p.set(a[0],a[1],a[2]);this.q.set(a[3],a[4],a[5],a[6]);this.v.set(a[7],a[8],a[9]);this.w.set(a[10],a[11],a[12]);this.gear=a[13];this.steer=a[14];this.rpm=a[15];this.nitro=a[16];this.boat=a[17]||0;this.water=W.waterAt(this.p.x,this.p.z,this.ice,.3);this.air=0;this.fromRamp=false}
}
/** Follows the road for cruise mode. Returns pedal and steering inputs. */
export class Autopilot{
  constructor(){this.dir=1;this.road=null;this.i=0}
  attach(ph){this.sd=0;if(ph.boat>.5)return 0;const n=W.nearestRoad(ph.p.x,ph.p.z);this.road=n.road;this.i=n.i;const f=ph.fwd;this.dir=f.x*n.road.tx[n.i]+f.z*n.road.tz[n.i]>=0?1:-1;return n.d}
  /** At sea: follow the coast a few hundred metres out, or go round the lake. */
  sail(ph,cruise){
    const p=ph.p,L=W.LAKE,v=Math.max(ph.v.dot(ph.fwd),0),look=30+v*1.5;let tx,tz;
    if(ph.water==='lake'||W.lakeAt(p.x,p.z)){const a=Math.atan2((p.z-L.z)/L.rz,(p.x-L.x)/L.rx),f=ph.fwd;if(!this.sd)this.sd=(-(p.z-L.z)*f.x+(p.x-L.x)*f.z)>=0?1:-1;const b=a+this.sd*.42;tx=L.x+Math.cos(b)*L.rx*.60;tz=L.z+Math.sin(b)*L.rz*.56}
    else{if(!this.sd)this.sd=ph.fwd.z>=0?1:-1;if(p.z*this.sd>1450)this.sd*=-1;tz=p.z+this.sd*look;tx=W.coastX(clamp(tz,-1900,1900))-250;const d=tx-p.x;if(Math.abs(d)>look){tz=p.z+this.sd*look*.35;tx=p.x+Math.sign(d)*look}}
    for(const q of W.ramps)if(q.sea){const dx=q.x+q.fx*7-p.x,dz=q.z+q.fz*7-p.z,d=Math.hypot(dx,dz);if(d<70&&dx*ph.fwd.x+dz*ph.fwd.z>0){const s=Math.sign(dx*ph.fwd.z-dz*ph.fwd.x)||1;tx-=ph.fwd.z*s*(75-d)*.5;tz+=ph.fwd.x*s*(75-d)*.5}}
    const a=wrapAngle(Math.atan2(tx-p.x,tz-p.z)-ph.yaw),e=Math.min(cruise,19)-v;return{throttle:clamp(e*.22+.42),brake:0,steer:clamp(a*1.5,-.8,.8),hand:0,boost:0}
  }
  drive(ph,dt,cruise=22){
    if(ph.boat>.5)return this.sail(ph,cruise);
    const r=this.road,n=r.n;let bd=1e9,bi=this.i;for(let k=-10;k<=30;k++){let i=this.i+k*this.dir;i=r.closed?(i+n)%n:clamp(i,0,n-1);const d=(r.x[i]-ph.p.x)**2+(r.z[i]-ph.p.z)**2;if(d<bd){bd=d;bi=i}}this.i=bi;
    if(!r.closed&&((this.dir>0&&bi>n-9)||(this.dir<0&&bi<8))){const m=W.nearestRoad(ph.p.x,ph.p.z,W.roads[0]);this.road=W.roads[0];this.i=m.i;const f=ph.fwd;this.dir=f.x*this.road.tx[m.i]+f.z*this.road.tz[m.i]>=0?1:-1;return this.drive(ph,dt,cruise)}
    const v=Math.max(ph.v.dot(ph.fwd),0),look=7+v*.62,j0=bi+this.dir*Math.round(look/r.ds),j=r.closed?(j0+n)%n:clamp(j0,0,n-1),lane=r.half*.5*this.dir,tx=r.x[j]+r.tz[j]*lane,tz=r.z[j]-r.tx[j]*lane,a=wrapAngle(Math.atan2(tx-ph.p.x,tz-ph.p.z)-ph.yaw);
    let km=0;for(let k=2;k<14+v*1.5;k+=2){const q=bi+this.dir*k;km=Math.max(km,Math.abs(r.k[r.closed?(q+n)%n:clamp(q,0,n-1)]))}
    const left=r.closed?1e4:(this.dir>0?n-1-bi:bi)*r.ds,vt=Math.min(cruise,Math.sqrt(3.4/Math.max(km,1e-4)),Math.sqrt(30+5*Math.max(left-22,0))),e=vt-v,lock=steerLock(ph.s,v);
    return{throttle:clamp(e*.35+.14),brake:clamp(-e*.22-.12),steer:clamp(Math.atan(2*ph.s.zf*2*Math.sin(a)/look)*1.15/lock,-1,1),hand:0,boost:0};
  }
}
