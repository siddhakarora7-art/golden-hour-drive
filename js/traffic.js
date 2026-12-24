// Other drivers: they keep left, slow for bends, and get knocked about if you hit them.
import * as THREE from 'three';
import * as W from './world.js';
import {clamp,lerp,damp,wrapAngle} from './util.js';
export class Traffic{
  constructor(props,n=11){this.k=props.tkind;this.c=[];this.count=n;const slot=[0,0,0];for(let i=0;i<18;i++){const k=i%3;this.c.push({k,slot:slot[k]++,on:false,x:0,y:-99,z:0,yaw:0,v:0,near:0})}this.M=new THREE.Matrix4();this.q=new THREE.Quaternion();this.e=new THREE.Euler();this.S=new THREE.Vector3(1,1,1);this.P=new THREE.Vector3();this.zero=new THREE.Matrix4().makeScale(0,0,0)}
  spawn(c,p,yaw,first){
    for(let t=0;t<14;t++){const near=W.nearestRoad(p.x,p.z),rd=Math.random()<.75?near.road:W.roads[Math.random()*W.roads.length|0],a=(first?60:170)+Math.random()*260,s=Math.random()<.68?1:-1;let i=Math.round((rd===near.road?near.i:W.nearestRoad(p.x,p.z,rd).i)+s*a/rd.ds*(Math.random()<.5?1:-1));
      if(rd.closed)i=(i%rd.n+rd.n)%rd.n;else if(i<30||i>rd.n-30)continue;const d=Math.hypot(rd.x[i]-p.x,rd.z[i]-p.z);if(d<(first?45:140)||d>520)continue;const f=Math.atan2(rd.x[i]-p.x,rd.z[i]-p.z);if(!first&&d<230&&Math.abs(wrapAngle(f-yaw))<.8)continue;
      if(this.c.some(o=>o!==c&&o.on&&Math.hypot(o.x-rd.x[i],o.z-rd.z[i])<34))continue;const way=this.way?this.way(rd,i):Math.random()<.5?1:-1;if(!way)continue;Object.assign(c,{on:true,rd,i,dir:way,cruise:13+Math.random()*7,v:14,hit:null,near:0,passed:false});this.place(c,1);return true}return false}
  place(c,dt){const r=c.rd,n=r.n,i0=Math.floor(c.i),t=c.i-i0,a=r.closed?(i0%n+n)%n:clamp(i0,0,n-1),b=r.closed?(a+1)%n:Math.min(a+1,n-1),tx=lerp(r.tx[a],r.tx[b],t),tz=lerp(r.tz[a],r.tz[b],t),o=r.half*.5*c.dir;c.x=lerp(r.x[a],r.x[b],t)+tz*o;c.z=lerp(r.z[a],r.z[b],t)-tx*o;c.y=lerp(r.h[a],r.h[b],t)+.05;c.yaw=Math.atan2(tx*c.dir,tz*c.dir);c.pitch=-Math.atan((r.h[b]-r.h[a])/r.ds)*c.dir;c.roll=0;c.kk=Math.abs(r.k[a])}
  update(dt,ph,ev){
    const p=ph.p,yaw=ph.yaw;let act=0;for(const c of this.c){
      if(!c.on){if(act<this.count&&Math.random()<dt*2)this.spawn(c,p,yaw,false);if(!c.on){this.k[c.k].im.setMatrixAt(c.slot,this.zero);continue}}act++;
      const d=Math.hypot(c.x-p.x,c.z-p.z);if(d>560||act>this.count){c.on=false;continue}
      if(c.hit){const h=c.hit;h.t+=dt;c.x+=h.vx*dt;c.z+=h.vz*dt;c.yaw+=h.w*dt;const g=W.ground(c.x,c.z,ph.ice).h;h.vy-=9.81*dt;c.y+=h.vy*dt;if(c.y<g+.05){c.y=g+.05;h.vy=Math.max(0,-h.vy*.2);const f=Math.exp(-dt*1.5);h.vx*=f;h.vz*=f;h.w*=Math.exp(-dt*2)}c.pitch=damp(c.pitch,0,3,dt);c.v=Math.hypot(h.vx,h.vz);if(h.t>9&&d>120)c.on=false}
      else{let want=Math.min(c.cruise,Math.sqrt(2.6/Math.max(c.kk,1e-3)));const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),dx=p.x-c.x,dz=p.z-c.z,al=dx*fx+dz*fz,la=Math.abs(dx*fz-dz*fx);if(al>0&&al<22&&la<2.2)want=Math.min(want,Math.max(0,ph.v.x*fx+ph.v.z*fz)*(al<9?.6:1));for(const o of this.c)if(o!==c&&o.on){const ax=o.x-c.x,az=o.z-c.z,l=ax*fx+az*fz;if(l>0&&l<15&&Math.abs(ax*fz-az*fx)<2)want=Math.min(want,o.v*.8)}
        c.v=damp(c.v,want,want<c.v?2.4:.7,dt);c.i+=c.dir*c.v*dt/c.rd.ds;if(!c.rd.closed&&(c.i<3||c.i>c.rd.n-4)){if(d>90)c.on=false;else c.dir*=-1;continue}if(c.rd.closed)c.i=(c.i+c.rd.n)%c.rd.n;this.place(c,dt)}
      // the player's car against this one, as two pairs of circles
      const L=this.k[c.k].l/2-.75,fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);let im=0;if(d<9&&Math.abs(c.y-p.y)<2.2)for(const s of[-L,0,L]){const v=ph.hit(c.x+fx*s,c.z+fz*s,.82,.35);if(v>im)im=v}
      if(im>1.2){const nx=(c.x-p.x)/(d||1),nz=(c.z-p.z)/(d||1);if(!c.hit)c.hit={vx:fx*c.v,vz:fz*c.v,vy:0,w:0,t:0};c.hit.vx+=nx*im*.75;c.hit.vz+=nz*im*.75;c.hit.vy+=Math.min(im*.09,2.2);c.hit.w+=(Math.random()-.5)*im*.25;c.hit.t=0;ev('traffic',im,c);c.passed=true}
      if(!c.hit){const rel=Math.hypot(ph.v.x-fx*c.v,ph.v.z-fz*c.v);if(d<4.1&&rel>13&&!c.passed){c.passed=true;ev('near',rel,c)}else if(d>25)c.passed=false}
      this.e.set(c.pitch,c.yaw,0,'YXZ');this.q.setFromEuler(this.e);this.M.compose(this.P.set(c.x,c.y,c.z),this.q,this.S);this.k[c.k].im.setMatrixAt(c.slot,this.M)}
    for(const k of this.k)k.im.instanceMatrix.needsUpdate=true;
  }
  clear(){for(const c of this.c)c.on=false}
}
