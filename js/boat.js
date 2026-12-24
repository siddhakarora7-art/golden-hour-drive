// What turns the car into a boat: a hull that slides out from under the sills, folding wheels, jets, rail, pennant and spray.
import * as THREE from 'three';
import {U,patch} from './shaders.js';
import {uRef,uRefK} from './reflect.js';
import {beam} from './water.js';
import * as W from './world.js';
import {tube} from './geo.js';
import {canvas,clamp,lerp,smooth,damp} from './util.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const mat=(o,c=0)=>patch(new(c?THREE.MeshPhysicalMaterial:THREE.MeshStandardMaterial)(o),{key:'hull'+c,mask:'0.',sb:'.10',uniforms:{uRef,uRefK},fp:'uniform float uRefK;uniform samplerCube uRef;',fl:'if(uRefK>.5&&roughnessFactor<.42){vec3 q=normalize((vec4(reflect(-geometryViewDir,normal),0.)*viewMatrix).xyz);radiance=min(textureLod(uRef,q,roughnessFactor*9.).rgb,vec3(20.))*1.1;}'});
function teak(){const c=canvas(256,512),g=c.getContext('2d');for(let i=0;i<8;i++){const b=.86+((i*37)%11)/40;g.fillStyle=`rgb(${168*b|0},${112*b|0},${66*b|0})`;g.fillRect(i*32,0,32,512);g.fillStyle='rgba(60,32,12,.18)';for(let k=0;k<26;k++)g.fillRect(i*32+3+(k*7919%27),(k*4241)%512,1,40+(k*173)%90);g.fillStyle='#1c1613';g.fillRect(i*32,0,3,512)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t}
let shared;
export class Boat{
  constructor(car){
    const s=car.spec,big=!!s.step,B=s.hull?.B??s.wx+(big?.46:.43),h=this.h={zs:-s.tail[0]-.34,zm:s.zf-1.0,zb:s.nose[0]+(big?.80:.72),B,g:s.hull?s.hull.g:big?.60:s.R<.32?.44:.485};this.car=car;
    const M=shared=shared||{gel:mat({color:'#ece6d8',roughness:.22,clearcoat:.8,clearcoatRoughness:.08,side:THREE.DoubleSide},1),boot:mat({color:'#1d2a33',roughness:.35}),teak:mat({map:teak(),roughness:.62}),chrome:mat({color:'#d9dbe0',roughness:.14,metalness:1}),dark:mat({color:'#15171a',roughness:.55}),
      flag:mat({color:'#ffd200',roughness:.8,side:THREE.DoubleSide}),port:mat({color:'#b01810',emissive:'#ff2412',emissiveIntensity:.3}),star:mat({color:'#0d7a3a',emissive:'#18ff70',emissiveIntensity:.3})};this.M=M;
    const g=this.g=new THREE.Group();car.body.add(g);g.visible=false;const add=(geo,m,p=g)=>{const q=new THREE.Mesh(geo,m);q.castShadow=q.receiveShadow=true;p.add(q);return q};
    // hull sections from stern to stem: keel, chine, rail and deck
    const nz=44,Z=i=>lerp(h.zs,h.zb-.004,1-Math.pow(1-i/nz,1.35)),sec=z=>{const t=clamp((z-h.zm)/(h.zb-h.zm)),b=beam(z,h);return{b,k:lerp(-.30,h.g*.62,Math.pow(t,3.0)),c:lerp(-.06,h.g*.80,Math.pow(t,1.9)),g:h.g+.15*Math.pow(t,1.7)}};this.sec=sec;
    const strip=(f,n,sx)=>{const P=[],T=[],I=[];for(let i=0;i<=nz;i++){const z=Z(i),q=sec(z);for(let j=0;j<=n;j++){const[x,y]=f(q,j/n,z);P.push(x*sx,y,z);T.push(x*sx*1.9,z*.42)}}for(let i=0;i<nz;i++)for(let j=0;j<n;j++){const a=i*(n+1)+j,b=a+n+1;sx>0?I.push(a,a+1,b,a+1,b+1,b):I.push(a,b,a+1,a+1,b,b+1)}const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(T,2));G.setIndex(I);G.computeVertexNormals();return G};
    const mid=q=>lerp(q.c,q.g,.46);
    for(const sx of[1,-1]){add(strip((q,t)=>[q.b*.90*t,lerp(q.k,q.c,Math.pow(t,1.15))],6,sx),M.gel);add(strip((q,t)=>[q.b*lerp(.90,.925,t),lerp(q.c,q.c+(mid(q)-q.c)*.34,t)],1,sx),M.boot);add(strip((q,t)=>[q.b*lerp(.925,.975,t),lerp(q.c+(mid(q)-q.c)*.34,mid(q),t)],2,sx),M.gel);
      add(strip((q,t)=>[q.b*(.975+.035*Math.sin(t*Math.PI)),lerp(mid(q),q.g,t)],5,sx),car.paint2);add(strip((q,t)=>[q.b*(1-t),q.g+.012*Math.sin(t*3)],4,-sx),M.teak);
      const rail=[];for(let i=0;i<=22;i++){const z=Z(i*2),q=sec(z);rail.push([sx*(q.b+.006),q.g+.004,z])}add(tube(rail,.020,8,false,90),M.chrome)}
    // stern
    {const q=sec(h.zs),pts=[[0,q.k],[q.b*.90,q.c],[q.b*.975,mid(q)],[q.b,q.g],[-q.b,q.g],[-q.b*.975,mid(q)],[-q.b*.90,q.c]],P=[],I=[];for(const[x,y]of pts)P.push(x,y,h.zs);for(let i=1;i<pts.length-1;i++)I.push(0,i+1,i);const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setIndex(I);G.computeVertexNormals();add(G,M.gel)}
    this.pop=new THREE.Group();g.add(this.pop);this.jet=[];
    for(const sx of[1,-1]){const J=new THREE.Group();J.position.set(sx*.40,.02,h.zs-.05);this.pop.add(J);add(new THREE.CylinderGeometry(.115,.135,.30,28,1,true).rotateX(Math.PI/2),M.chrome,J);add(new THREE.CylinderGeometry(.098,.098,.24,24).rotateX(Math.PI/2),M.dark,J);const f=add(new THREE.CylinderGeometry(.030,.030,.27,12).rotateX(Math.PI/2),M.chrome,J);for(let k=0;k<4;k++){const b=add(new THREE.BoxGeometry(.085,.024,.012),M.chrome,J);b.position.set(Math.cos(k*1.571)*.055,Math.sin(k*1.571)*.055,-.125);b.rotation.z=k*1.571;b.rotation.y=.5}this.jet.push(J)}
    add(new THREE.BoxGeometry(1.0,.035,.34),M.teak,this.pop).position.set(0,h.g*.36,h.zs-.16);
    // bow rail, lamps and pennant
    const br=[],q0=[],top=h.g+(big?.36:.27);for(let i=0;i<=16;i++){const u=i/16*2-1,z=h.zb-.10-Math.pow(Math.abs(u),2.1)*1.15,b=beam(z,h)*.88,x=Math.sign(u)*Math.min(b,Math.abs(u)*b*1.0+.0);br.push([x,sec(z).g+lerp(.03,top-h.g,smooth(1,.72,Math.abs(u))),z]);if(i%4===2||i===8)q0.push([x,z,br[br.length-1][1]])}add(tube(br,.013,8,false,70),M.chrome,this.pop);for(const[x,z,y]of q0)add(tube([[x,sec(z).g,z],[x,y,z]],.010,6,false,2),M.chrome,this.pop);
    {const z=h.zb-.62;for(const sx of[1,-1]){const b=beam(z,h)*.80;add(new THREE.SphereGeometry(.034,14,10),sx>0?M.port:M.star,this.pop).position.set(sx*b,sec(z).g+.035,z);add(new THREE.CylinderGeometry(.038,.046,.03,16),M.chrome,this.pop).position.set(sx*b,sec(z).g+.012,z)}}
    const F=this.flag=new THREE.Group();F.position.set(-h.B*.62,h.g,h.zs+.12);this.pop.add(F);add(tube([[0,0,0],[0,.80,-.10]],.011,8,false,4),M.chrome,F);add(new THREE.SphereGeometry(.020,12,8),M.chrome,F).position.set(0,.81,-.10);
    const pg=new THREE.PlaneGeometry(.46,.24,12,1).translate(-.23,0,0).rotateY(-Math.PI/2),pp=pg.attributes.position;for(let i=0;i<pp.count;i++)pp.setY(i,pp.getY(i)*(1+pp.getZ(i)*1.7));this.fg=pg;this.f0=pp.array.slice();add(pg,M.flag,F).position.set(0,.68,-.09);
    this.k=0;this.t=0;this.sp=0;
  }
  /** k: 0 car, 1 boat. Folds the wheels flat on the deck and slides the hull out. */
  pose(k,ph,dt,night){
    const e=k*k*(3-2*k),g=this.g,c=this.car,s=c.spec,h=this.h;this.k=k;g.visible=k>.02;
    if(s.bike);else if(k>0){const f=smooth(.10,.85,k);for(let i=0;i<4;i++){const w=c.wheels[i].h,sd=c.wheels[i].sd;w.position.x=sd*(s.wx+f*(h.B-s.wx-s.R*.62)+Math.sin(f*Math.PI)*.16);w.position.y=lerp(w.position.y,h.g+s.tw*.5+.035,f)+Math.sin(f*Math.PI)*.10;w.rotation.z=sd*f*Math.PI/2;w.rotation.y*=1-f;w.scale.setScalar(lerp(1,.86,f))}this.was=true}
    else if(this.was){this.was=false;for(let i=0;i<4;i++){const w=c.wheels[i];w.h.position.x=w.sd*s.wx;w.h.rotation.z=0;w.h.scale.setScalar(1)}}
    if(!g.visible)return;g.scale.set(lerp(.66,1,e),lerp(.12,1,e),lerp(.80,1,e));g.position.y=lerp(.30,0,e);const p=smooth(.62,1,k);this.pop.visible=p>.01;this.pop.scale.set(1,Math.max(.01,p),1);
    this.t+=dt;const v=ph.speed;this.sp=damp(this.sp,ph.st,8,dt);for(const J of this.jet)J.rotation.y=this.sp*.42;const a=this.fg.attributes.position,w=Math.min(1,.25+v*.05),q=this.t*(5+v*.35);for(let i=0;i<a.count;i++){const z=this.f0[i*3+2],u=-z/.46;a.setX(i,this.f0[i*3]+Math.sin(u*6-q)*.055*u*w);a.setY(i,this.f0[i*3+1]-u*u*.16*(1-w))}a.needsUpdate=true;
    this.M.port.emissiveIntensity=this.M.star.emissiveIntensity=.35+night*5;
  }
  /** Spray, bow waves and wake. */
  trail(ph,dt,fx,water){
    if(dt<=0)return;const wet=ph.afloat,v=ph.speed,f=ph.fwd,l=ph.left,s=this.car.spec,h=this.h,k=Math.min(2,dt*60),R=Math.random,vf=ph.v.dot(f),P=(x,z)=>[ph.p.x+f.x*z+l.x*x,ph.p.z+f.z*z+l.z*x];
    if(wet>.05){const a=Math.abs(vf),q=smooth(0,24,a);let[x,z]=P(0,h.zb-.9);water.poke(x,z,1.15,.020*k*q*wet);for(const sd of[1,-1]){[x,z]=P(sd*h.B*.95,.4);water.poke(x,z,.75,.018*k*q*wet,.022*k*smooth(4,18,a))}
      [x,z]=P(0,h.zs-.2);water.poke(x,z,1.25,-.036*k*(q*.9+.1*ph.thr)*wet,(.020+.20*smooth(1,14,a)+.10*ph.nb)*k*Math.max(ph.thr,smooth(2,12,a)));
      // hull settling and rocking sends out rings
      const y=ph.v.y;water.poke(ph.p.x,ph.p.z,1.7,clamp(-(y-(this.y0||0))*.03,-.06,.06)*wet);this.y0=y}
    if(wet>.15&&a1(v)>5){const n=v*.055*k,side=1+v*.09;for(const sd of[1,-1])for(let i=0;i<2;i++)if(R()<n*.62){const zz=s.zf+.55-R()*1.5,[x,z]=P(sd*(beam(zz,h)+.06),zz),y=W.wave(x,z,ph.wt,ph.wind).h+.08;fx.puff(5,x,y,z,ph.v.x*.62+l.x*sd*(side+R()*2.2),1.2+R()*(1.2+v*.075),ph.v.z*.62+l.z*sd*(side+R()*2.2),.13,.95+v*.017,.45+R()*.32,.30,7.5);
        for(let q=0;q<2;q++)fx.puff(6,x,y,z,ph.v.x*.66+l.x*sd*(side*1.2+R()*3),2+R()*(2+v*.08),ph.v.z*.66+l.z*sd*(side*1.2+R()*3),.010+R()*R()*.030,0,.6+R()*.45,.9,9.8)}
      if(ph.thr>.2&&wet>.3)for(const sd of[1,-1])if(R()<k*(.35+v*.014)){const[x,z]=P(sd*.40,h.zs-.25),y=W.wave(x,z,ph.wt,ph.wind).h+.05;fx.puff(5,x,y,z,ph.v.x*.42-f.x*2+(R()-.5)*1.5,1.6+R()*(1+v*.085)+ph.nb*2.5,ph.v.z*.42-f.z*2+(R()-.5)*1.5,.20,1.5+v*.017+ph.nb,.65+R()*.35,.34,6.5);if(R()<.7)fx.puff(6,x,y,z,ph.v.x*.5+(R()-.5)*3,3+R()*(2+v*.09),ph.v.z*.5+(R()-.5)*3,.02+R()*.03,0,.8+R()*.4,.9,9.8)}}
  }
  splash(ph,fx,water,p,z=0){const R=Math.random,f=ph.fwd,l=ph.left,x0=ph.p.x+f.x*z,z0=ph.p.z+f.z*z,y=W.wave(x0,z0,ph.wt,ph.wind).h;water.poke(x0,z0,2.0,-.16*p,.7*p);for(let i=0;i<26*p;i++){const a=R()*6.283,c=Math.cos(a),s=Math.sin(a),q=1.1+R()*.8;fx.puff(5,x0+c*q,y+.1,z0+s*q,ph.v.x*.55+c*(2+R()*4)*p,1.8+R()*4.2*p,ph.v.z*.55+s*(2+R()*4)*p,.3,1.9,.8+R()*.5,.42,7.5);if(i%2)fx.puff(6,x0+c*q,y+.2,z0+s*q,ph.v.x*.55+c*(2+R()*5)*p,3+R()*5*p,ph.v.z*.55+s*(2+R()*5)*p,.02+R()*.04,0,.9+R()*.6,.95,9.8)}}
}
const a1=Math.abs;
