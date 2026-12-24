// What the sunset chase puts in the world: arrows on the road, arches of light on the sea, ramps between them and sails on the horizon.
import * as THREE from 'three';
import {U} from './shaders.js';
import * as W from './world.js';
import {Builder,K,rampGeo} from './props.js';
import {gateAt} from './chase.js';
import {clamp,smooth} from './util.js';
const V3=THREE.Vector3,NA=26,NG=4;
export class ChaseView{
  constructor(scene,props,chase){
    this.c=chase;this.p=props;this.g=new THREE.Group();this.g.visible=false;scene.add(this.g);this.t=0;
    // chevrons, painted flat on the tarmac
    const g=new THREE.InstancedBufferGeometry(),w=1.25,l=1.75,t=1.65,P=[-w,0,-l, 0,0,l, w,0,-l, -w,0,-l-t, 0,0,l-t, w,0,-l-t];g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex([0,1,4,0,4,3,1,2,5,1,5,4]);
    this.aM=[0,1,2].map(i=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(NA*4),4);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute('r'+i,a);return a});this.aC=new THREE.InstancedBufferAttribute(new Float32Array(NA*4),4);this.aC.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aC',this.aC);g.instanceCount=NA;
    const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-7,polygonOffsetUnits:-14,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,blendEquationAlpha:THREE.AddEquation,
      vertexShader:'attribute vec4 r0,r1,r2,aC;varying vec4 vC;void main(){vC=aC;vec4 p=vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(dot(r0,p),dot(r1,p),dot(r2,p),1.);}',fragmentShader:'varying vec4 vC;void main(){gl_FragColor=vC;}'});
    this.arrows=new THREE.Mesh(g,m);this.arrows.frustumCulled=false;this.arrows.renderOrder=11;this.g.add(this.arrows);
    // an arch of light bulbs held up by two buoys
    const b=new Builder(),R=7.6,H=6.6,N=26;for(const s of[-1,1]){b.cyl(1.15,1.2,.80,s*R,.04,0,'#f0561a',K.plain,0,24);b.cyl(1.22,1.22,.14,s*R,-.04,0,'#26221f',K.plain,0,24);b.cyl(.78,.20,1.7,s*R,1.25,0,'#ffc21f',K.plain,0,20);b.cyl(.11,.10,1.4,s*R,2.6,0,'#f3efe4',K.plain,0,12);b.add(new THREE.SphereGeometry(.34,18,14).translate(s*R,3.1,0),'#ff7a1a',K.glow,34)}
    const at=u=>{const a=Math.PI*u;return[-Math.cos(a)*R,3.0+Math.pow(Math.sin(a),.8)*(H-3.0+1.6)]};for(let i=0;i<N;i++){const[x0,y0]=at(i/N),[x1,y1]=at((i+1)/N),L=Math.hypot(x1-x0,y1-y0);b.box(L+.05,.15,.15,(x0+x1)/2,(y0+y1)/2,0,'#3a3430',K.plain,0,0,0,Math.atan2(y1-y0,x1-x0))}
    for(let i=0;i<=N;i++){const[x,y]=at(i/N);b.add(new THREE.SphereGeometry(i%2?.24:.30,14,10).translate(x,y-.20,0),i%2?'#ff8a24':'#ffc04a',K.glow,i%2?46:38)}
    this.arch=new THREE.InstancedMesh(b.build(),props.moving,NG);this.arch.castShadow=true;this.arch.receiveShadow=true;this.arch.frustumCulled=false;this.arch.layers.enable(1);this.g.add(this.arch);
    // the same arch as a line of light that never gets thinner than a few pixels, so the next one can be steered for from far away
    const gg=new THREE.PlaneGeometry(20,13).translate(0,5.5,0),gm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,blendEquationAlpha:THREE.AddEquation,
      vertexShader:'varying vec2 vL;varying float vD;void main(){vL=position.xy;vec4 w=instanceMatrix*vec4(position,1.);vec4 v=viewMatrix*w;vD=length(v.xyz);gl_Position=projectionMatrix*v;}',
      fragmentShader:'varying vec2 vL;varying float vD;void main(){vec2 p=vec2(abs(vL.x),vL.y);float q=max((p.y-3.)/5.2,0.),F=p.x*p.x/57.76+pow(q,2.5)-1.;vec2 g=vec2(p.x/28.88,.48*pow(q,1.5));float d=p.y<3.?abs(p.x-7.6)+max(.6-p.y,0.):abs(F)/max(length(g),.05);float px=max(length(fwidth(vL)),1e-4),w=max(.12,2.3*px),a=smoothstep(w+px,w,d),h=exp(-d/(w*2.2))*.62;gl_FragColor=vec4(mix(vec3(.95,.10,.01),vec3(2.7,.62,.03),a),max(a,h)*smoothstep(45.,120.,vD)*smoothstep(900.,600.,vD));}'});
    this.halo=new THREE.InstancedMesh(gg,gm,NG);this.halo.instanceMatrix=this.arch.instanceMatrix;this.halo.frustumCulled=false;this.halo.renderOrder=12;this.g.add(this.halo);
    // two floating ramps that leapfrog each other out to sea
    const q={x:0,y:0,z:0,a:0,w:8,len:15,hgt:3.1,sea:true},rg=rampGeo(q);this.ramps=[0,1].map(()=>{const o=new THREE.Mesh(rg,props.solid);o.castShadow=o.receiveShadow=true;this.g.add(o);const r={...q,x:0,z:0,y:-.42,fx:-1,fz:0,a:-Math.PI/2,chase:true,n:-1};o.rotation.y=r.a;return{o,r}});
  }
  start(){this.g.visible=true;for(const q of this.ramps){q.r.n=-1;q.r.x=9e4;q.o.visible=false;if(!W.ramps.includes(q.r))W.ramps.push(q.r)}for(const b of this.p.boats)if(!b.lake&&!b.home)b.home=[b.x,b.z]}
  stop(){this.g.visible=false;for(const q of this.ramps){const i=W.ramps.indexOf(q.r);if(i>=0)W.ramps.splice(i,1)}for(const b of this.p.boats)if(b.home){[b.x,b.z]=b.home;b.home=null}}
  update(dt,ph,game){
    if(!this.g.visible)return;this.t+=dt;const c=this.c,r=c.r,p=ph.p,over=c.state==='won'||c.state==='lost',land=c.leg!=='sea'&&!over;
    this.arrows.visible=land&&c.off<120;if(this.arrows.visible){
      const gap=3,run=(this.t*1.6)%1,i0=Math.ceil((c.i+2)/gap),v=ph.speed,low=smooth(.5,.15,c.light),[A,B,C]=this.aM.map(a=>a.array),D=this.aC.array;
      for(let k=0;k<NA;k++){const i=(i0+k)*gap,o=k*4;if(i>=r.n-1){D[o+3]=0;continue}const d=(i-c.i)*r.ds,h=r.h[i],h1=r.h[Math.min(r.n-1,i+1)],h0=r.h[Math.max(0,i-1)],s=(h1-h0)/((Math.min(r.n-1,i+1)-Math.max(0,i-1))*r.ds),tx=r.tx[i],tz=r.tz[i],G=W.ground(r.x[i],r.z[i],ph.ice).h;
        A.set([tz,0,tx,r.x[i]],o);B.set([0,1,s,Math.max(G,h)+.05],o);C.set([-tx,0,tz,r.z[i]],o);
        // red where the car is arriving too fast for the bend ahead
        const vs=r.vs[i],hot=smooth(0,5,v-Math.sqrt(vs*vs+2*7.5*Math.max(0,d-v*.35))),pulse=.74+.26*Math.pow(.5+.5*Math.cos((k*.22-run)*6.283),3),a=smooth(5,14,d)*smooth(NA*gap*r.ds,NA*gap*r.ds*.55,d)*pulse;
        D.set([2.1+hot*.5,(1.38-low*.42)*(1-hot)+.10*hot,(.20-low*.08)*(1-hot)+.05*hot,a*.92],o)}
      for(const a of this.aM)a.needsUpdate=true;this.aC.needsUpdate=true}
    const show=p.x<-700&&!over;this.arch.visible=this.halo.visible=show;if(show){const M=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),one=new V3(1,1,1),t=U.uTime.value,w=U.uWind.value;
      for(let k=0;k<NG;k++){const g=gateAt(r,Math.max(0,c.gate-1)+k),a=W.wave(g.x,g.z-7.6,t,w).h,b=W.wave(g.x,g.z+7.6,t,w).h;e.set((a-b)/15.2,Math.PI/2,Math.sin(t*1.1+k)*.02,'YXZ');M.compose(new V3(g.x,(a+b)/2+.05,g.z),q.setFromEuler(e),one);this.arch.setMatrixAt(k,M);if(dt>0&&Math.abs(g.x-p.x)<8)for(const s of[-7.6,7.6]){const im=ph.hit(g.x,g.z+s,.95,.35);if(im>1.5)game.impact(Math.min(im,6))}}this.arch.instanceMatrix.needsUpdate=true}
    // ramps sit between every other pair of gates, a little off the straight line so they are a choice
    if(c.leg==='sea'&&!over){let m=Math.max(1,c.gate-1);if(m%2===0)m++;for(let k=0;k<2;k++,m+=2){const q=this.ramps[((m-1)/2)%2];if(q.r.n===m)continue;const a=gateAt(r,m),b=gateAt(r,m+1);if(q.r.n>=0&&Math.hypot(q.r.x-p.x,q.r.z-p.z)<70)continue;q.r.n=m;q.r.x=(a.x+b.x)/2+7;q.r.z=(a.z+b.z)/2+((m-1)/2%2?-13:13);q.o.position.set(q.r.x,q.r.y,q.r.z);q.o.visible=true;q.o.updateMatrixWorld()}
      if(dt>0&&p.x<-2100)for(let i=0;i<this.p.boats.length;i++){const b=this.p.boats[i];if(!b.lake&&b.x-p.x>420){b.x=p.x-1150-Math.random()*900;b.z=r.zb+62+(i%2?1:-1)*(75+Math.random()*330)}}}
  }
}
