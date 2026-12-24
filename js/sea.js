// Life on the water: the buoy slalom, floating ramps, dolphins that race the car, and sailing boats that ride the swell.
import * as THREE from 'three';
import {U} from './shaders.js';
import * as W from './world.js';
import {Builder,K,propMat} from './props.js';
import {clamp,lerp,smooth,damp,wrapAngle} from './util.js';
const V3=THREE.Vector3;
export class Sea{
  constructor(scene,props){
    this.p=props;this.t=0;this.next=0;this.run=null;
    const buoy=(c,top)=>{const b=new Builder();b.cyl(.80,.86,.62,0,.02,0,c,0,0,24);b.cyl(.87,.87,.12,0,-.02,0,'#26221f',0,0,24);b.cyl(.52,.17,1.75,0,1.18,0,c,0,0,20);b.cyl(.40,.33,.30,0,1.15,0,'#f3efe4',0,0,20);top?b.cyl(.30,.02,.52,0,2.42,0,c,0,0,16):b.box(.46,.46,.46,0,2.36,0,c);b.add(new THREE.SphereGeometry(.12,14,10).translate(0,top?2.80:2.72,0),top?'#3dff7c':'#ff4a30',K.glow,4.5);return b.build()};
    this.gates=W.gates;const n=this.gates.length;this.bu=[['#c8281c',0],['#1f7a43',1]].map(([c,k])=>{const im=new THREE.InstancedMesh(buoy(c,k),props.moving,n);im.castShadow=im.receiveShadow=true;im.frustumCulled=false;im.layers.enable(1);scene.add(im);return im});this.bp=this.gates.flatMap(()=>[{x:0,z:0},{x:0,z:0}]);
    // a dolphin, nose along +z
    const P=[],C=[],I=[],nz=30,nr=16,R=C2([[-1.25,.02],[-1.1,.055],[-.8,.105],[-.4,.205],[0,.275],[.35,.285],[.65,.235],[.86,.165],[.94,.085],[1.06,.058],[1.20,.03],[1.235,.004]]);
    for(let i=0;i<=nz;i++){const z=lerp(-1.25,1.235,i/nz),r=R(z),y0=z>.86?-.055*smooth(.86,1,z):0;for(let j=0;j<=nr;j++){const a=j/nr*6.2832,x=Math.sin(a)*r*.88,y=Math.cos(a)*r*(1+.35*smooth(-.2,-.75,z))+y0,q=smooth(-.35,.25,Math.cos(a)+.12*Math.sin(z*5));P.push(x,y,z);C.push(lerp(.62,.085,q),lerp(.66,.115,q),lerp(.68,.145,q))}}
    for(let i=0;i<nz;i++)for(let j=0;j<nr;j++){const a=i*(nr+1)+j,b=a+nr+1;I.push(a,b,a+1,a+1,b,b+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();const b=new Builder();b.add(g,[1,1,1]);for(let i=0;i<C.length;i++)b.C[i]=C[i];
    // fins: swept plates that thin out towards the tip
    const fin=(o,sp,L,c,sw)=>{const P=[],I=[],n=9,O=new V3(...o),S=new V3(...sp).normalize();for(let i=0;i<=n;i++){const u=i/n,ch=c*Math.pow(1-u*u,.75)*(1-u*.25),z0=-sw*Math.pow(u,1.5);for(const k of[0,.35,1]){const q=O.clone().addScaledVector(S,u*L);P.push(q.x,q.y,q.z+z0-k*ch)}if(i<n){const a=i*3;I.push(a,a+1,a+3,a+1,a+4,a+3,a+1,a+2,a+4,a+2,a+5,a+4)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();b.add(g,[.075,.10,.13])};
    fin([0,.24,.16],[0,1,0],.31,.36,.26);for(const s of[-1,1]){fin([s*.19,-.12,.56],[s*1,-.55,0],.42,.21,.22);fin([s*.01,.01,-1.10],[s*1,.05,0],.36,.22,.20)}
    this.dm=propMat({side:THREE.DoubleSide,snow:'0.',vb:'{float q=position.z,k=float(gl_InstanceID);transformed.y+=-q*q*.13+sin(uTime*8.+k*2.3)*.16*smoothstep(-.1,-1.25,q);}'},'dolphin');this.dm.envMapIntensity=1.3;
    const N=5;this.pod=new THREE.InstancedMesh(b.build(),this.dm,N);this.pod.castShadow=this.pod.receiveShadow=true;this.pod.frustumCulled=false;this.pod.visible=false;scene.add(this.pod);this.d=Array.from({length:N},(_,i)=>({u:-1,wait:i*.55,side:(i%2?1:-1)*(5.2+(i>>1)*2.6),a:[5,3.4,-.5,1.5,8][i],T:1.2,H:1.6,x:0,z:0,yaw:0,s:.92+i*.045}));this.on=0;this.cool=9;
  }
  /** game: for skills, sounds and spray. */
  update(dt,ph,game){
    this.t+=dt;const t=U.uTime.value,w=U.uWind.value,M=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),one=new V3(1,1,1),X=new V3(),wv={h:0,x:0,z:0,t:0,d:0},p=ph.p;
    // sailing boats and buoys ride the same waves as the car
    for(const b of this.p.boats){const x=b.g.position.x,z=b.g.position.z;if(Math.abs(x-p.x)+Math.abs(z-p.z)>900)continue;W.wave(x,z,t,w,wv);const a=b.g.rotation.y,c=Math.cos(a),s=Math.sin(a),f=wv.x*s+wv.z*c,l=wv.x*c-wv.z*s;b.g.position.y=wv.h*.85;b.g.rotation.set(-Math.atan(f)*.7,a,Math.atan(l)*.6+.08+Math.sin(t*.55+b.p)*.03);
      if(dt>0&&Math.hypot(x-p.x,z-p.z)<14){const k=b.lake?.62:1.25;let im=0;for(const o of[-2.6,0,2.6])im=Math.max(im,ph.hit(x+s*o*k,z+c*o*k,1.3*k,.3));if(im>1.5)game.impact(Math.min(im,6))}}
    const near=Math.abs(p.x-this.gates[0].x)<1100;if(near){this.gates.forEach((g,i)=>{for(const k of[0,1]){const o=this.bp[i*2+k],s=k?-1:1,bx=g.x+g.fz*g.w*s,bz=g.z-g.fx*g.w*s,dx=bx+o.x-p.x,dz=bz+o.z-p.z,d=Math.hypot(dx,dz);if(dt>0){if(d<2.2){const u=(2.2-d)/(d||1);o.x+=dx*u;o.z+=dz*u}const r=Math.exp(-dt*.7);o.x*=r;o.z*=r}
          const x=bx+o.x,z=bz+o.z;W.wave(x,z,t,w,wv);X.set(x,wv.h+.06,z);e.set(Math.atan(wv.z)*1.5+o.z*.10+Math.sin(t*1.7+i)*.05,i*1.3,-Math.atan(wv.x)*1.5-o.x*.10+Math.cos(t*1.4+i*2)*.05);M.compose(X,q.setFromEuler(e),one);this.bu[k].setMatrixAt(i,M)}});for(const b of this.bu)b.instanceMatrix.needsUpdate=true}
    if(dt<=0)return;
    // the slalom: take every gate in turn, in either direction
    const af=ph.afloat>.05||ph.boat>.8;if(this.run){this.run.t+=dt;if(this.run.t-this.run.l>14||!af)this.run=null}
    if(af&&near)this.gates.forEach((g,i)=>{const dx=p.x-g.x,dz=p.z-g.z,a=dx*g.fx+dz*g.fz,b=dx*g.fz-dz*g.fx,o=g.a;g.a=a;if(o===undefined||Math.abs(a)>9||Math.sign(a)===Math.sign(o)||Math.abs(o)>9)return;if(Math.abs(b)>g.w+.6)return;
        const R=this.run,L=this.gates.length;if(R&&i===R.i+R.d){R.i=i;R.n++;R.l=R.t;if(i===(R.d>0?L-1:0)&&R.n===L){this.run=null;game.slalom(R.t)}}else if(i===0||i===L-1)this.run={i,d:i?-1:1,n:1,t:0,l:0};game.gate(this.run?this.run.n:0,L)});
    this.dolphins(dt,ph,game,t,w,M,q,e,X,wv);
  }
  dolphins(dt,ph,game,t,w,M,q,e,X,wv){
    const v=ph.speed,ok=ph.afloat>.3&&ph.water==='sea'&&v>7&&W.heightAt(ph.p.x,ph.p.z)<-12;if(this.on>0){this.on-=dt;if(!ok)this.on=Math.min(this.on,.01)}else{this.cool-=dt*(ok?1:.2);if(this.cool<0&&ok){this.on=26;this.cool=38+Math.random()*30;this.said=false;this.d.forEach((d,i)=>d.wait=.3+i*.42)}}
    const f=ph.fwd,l=ph.left,yaw=ph.yaw;let any=false;this.d.forEach((d,i)=>{
      if(d.u<0){d.wait-=dt;if(d.wait<0&&this.on>0){d.u=0;d.T=1.05+Math.random()*.35;d.H=1.5+Math.random()*1.1;d.yaw=yaw+(Math.random()-.5)*.12;const a=d.a+Math.random()*3-v*.05;d.x=ph.p.x+f.x*a+l.x*d.side;d.z=ph.p.z+f.z*a+l.z*d.side;d.v=v*(.97+Math.random()*.06);this.dip(game,d.x,d.z,.55,d);if(!this.said&&i===1){this.said=true;game.react('dolphin',1,true)}}}
      if(d.u>=0){any=true;d.u+=dt/d.T;const u=d.u;d.x+=Math.sin(d.yaw)*d.v*dt;d.z+=Math.cos(d.yaw)*d.v*dt;W.wave(d.x,d.z,t,w,wv);const h=wv.h-1.0+(d.H+1.0)*4*u*(1-u),vy=(d.H+1)*4*(1-2*u)/d.T;X.set(d.x,h,d.z);e.set(-Math.atan2(vy,Math.max(d.v*.45,5)),d.yaw,Math.sin(i*3+u*3)*.22,'YXZ');M.compose(X,q.setFromEuler(e),new V3(d.s,d.s,d.s));this.pod.setMatrixAt(i,M);if(u>.84&&!d.in){d.in=true;this.dip(game,d.x,d.z,.8,d)}if(u>=1){d.u=-1;d.in=false;d.wait=.9+Math.random()*1.3}}
      if(d.u<0){M.makeScale(0,0,0);this.pod.setMatrixAt(i,M)}});
    this.pod.visible=any;if(any)this.pod.instanceMatrix.needsUpdate=true;
  }
  dip(game,x,z,k,d){const fx=game.fx,R=Math.random,y=W.wave(x,z,U.uTime.value,U.uWind.value).h;game.water.poke(x,z,.8,-.10*k,.8*k);for(let i=0;i<7;i++){const a=R()*6.28,c=Math.cos(a),s=Math.sin(a);fx.puff(i%3?6:5,x+c*.3,y+.1,z+s*.3,Math.sin(d.yaw)*d.v*.5+c*1.6,1.5+R()*2.6*k,Math.cos(d.yaw)*d.v*.5+s*1.6,i%3?.03:.2,i%3?0:.9,.6+R()*.4,i%3?.9:.4,9)}}
}
const C2=pts=>z=>{let i=0;while(i<pts.length-2&&pts[i+1][0]<z)i++;const[a,b]=[pts[i],pts[i+1]],t=clamp((z-a[0])/(b[0]-a[0])),g=k=>{const p=pts[Math.max(0,k-1)],n=pts[Math.min(pts.length-1,k+1)];return(n[1]-p[1])/(n[0]-p[0])},d=b[0]-a[0],t2=t*t,t3=t2*t;return Math.max(.003,(2*t3-3*t2+1)*a[1]+(t3-2*t2+t)*d*g(i)+(-2*t3+3*t2)*b[1]+(t3-t2)*d*g(i+1))};
