// Tyre marks, smoke, dust, spray, sparks and headlights.
import * as THREE from 'three';
import {U,COMMON} from './shaders.js';
import {clamp,lerp,smooth,damp} from './util.js';
import * as W from './world.js';
const keepA={blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,blendEquationAlpha:THREE.AddEquation};
export class Effects{
  constructor(scene){
    // tyre marks: a ring buffer of quads that darken whatever is under them
    const n=this.n=5200,g=this.mg=new THREE.BufferGeometry(),idx=new Uint32Array(n*6);for(let i=0;i<n;i++)idx.set([i*4,i*4+1,i*4+2,i*4+1,i*4+3,i*4+2],i*6);
    this.mp=new THREE.BufferAttribute(new Float32Array(n*12),3).setUsage(THREE.DynamicDrawUsage);this.mc=new THREE.BufferAttribute(new Float32Array(n*16),4).setUsage(THREE.DynamicDrawUsage);g.setAttribute('position',this.mp);g.setAttribute('aC',this.mc);g.setIndex(new THREE.BufferAttribute(idx,1));
    const m=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-10,blending:THREE.CustomBlending,blendSrc:THREE.DstColorFactor,blendDst:THREE.ZeroFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
      vertexShader:'attribute vec4 aC;varying vec4 vC;varying vec3 vW;void main(){vC=aC;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec4 vC;varying vec3 vW;uniform sampler2D uNoise;void main(){float n=texture(uNoise,vW.xz*.9).g;float a=vC.a*(.55+.7*n)*smoothstep(260.,90.,length(vW-cameraPosition));gl_FragColor=vec4(mix(vec3(1.),vC.rgb,clamp(a,0.,1.)),1.);}'});
    const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=4;scene.add(o);this.mi=0;this.last=[null,null,null,null];
    // puffs
    const N=this.N=900;this.p=Array.from({length:N},()=>({t:0,l:1,x:0,y:0,z:0,vx:0,vy:0,vz:0,s:1,gs:1,a:0,k:0,r:0,g:0}));this.pi=0;
    const q=new THREE.InstancedBufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));q.setIndex([0,1,2,1,3,2]);this.a1=new THREE.InstancedBufferAttribute(new Float32Array(N*4),4).setUsage(THREE.DynamicDrawUsage);this.a2=new THREE.InstancedBufferAttribute(new Float32Array(N*4),4).setUsage(THREE.DynamicDrawUsage);q.setAttribute('i1',this.a1);q.setAttribute('i2',this.a2);q.instanceCount=N;
    const pm=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,...keepA,
      vertexShader:'attribute vec4 i1,i2;varying vec2 vU;varying vec4 vD;varying vec3 vW;void main(){vU=position.xy;vD=i2;float c=cos(i2.z),s=sin(i2.z);vec2 p=mat2(c,s,-s,c)*position.xy;vec4 m=viewMatrix*vec4(i1.xyz,1.);m.xy+=p*i1.w;m.z+=.25;vW=i1.xyz;gl_Position=projectionMatrix*m;}',
      fragmentShader:COMMON+`varying vec2 vU;varying vec4 vD;varying vec3 vW;void main(){float d=length(vU);if(d>1.)discard;int k=int(vD.y+.5);float n=texture(uNoise,vU*.16+vD.z*.37+vD.w).r;float a=vD.x;if(k<3||k==5)a*=smoothstep(.8,5.5,length(vW-cameraPosition));
        vec3 amb=uHorizon*.55+uZenith*.5;float mu=pow(sat(dot(normalize(vW-cameraPosition),uSunDir)*.5+.5),4.);vec3 L=amb+uSunCol*(.10+.22*mu)*sunAtt(vW);
        if(k==5){vec2 q=vU*.30+vec2(vD.w*7.,vD.z*.31);float m=texture(uNoise,q).g*.6+texture(uNoise,q*2.7).g*.4;a*=smoothstep(1.,.2,d+(n-.5)*.8)*smoothstep(.30,.68,m+.24*(1.-d))*1.35;}
        if(k<3||k==5){if(k!=5)a*=smoothstep(1.,.15,d+(n-.5)*.75)*smoothstep(.2,.62,n+.35*(1.-d));vec3 c=k==0?vec3(.74):k==1?vec3(.46,.35,.23):k==2?vec3(.88,.92,1.):vec3(.70,.78,.84);gl_FragColor=vec4(atmos(c*L,vW),a);}
        else if(k==6){a*=smoothstep(1.,.35,d);gl_FragColor=vec4(atmos(vec3(.80,.90,1.)*L*1.25+uSunCol*.10*pow(mu,3.),vW),a);}
        else if(k==3){a*=smoothstep(1.,.2,d);gl_FragColor=vec4(vec3(9.,4.5,1.2)*a,a);}
        else{a*=step(d+n*.5,.95);gl_FragColor=vec4(vec3(.10,.065,.035)*L,a);}}`});
    const po=new THREE.Mesh(q,pm);po.frustumCulled=false;po.renderOrder=12;scene.add(po);
    // headlights: one real light plus sprites that flare towards the camera
    this.spot=new THREE.SpotLight('#ffe9c4',0,190,.54,.80,1.25);this.spot.castShadow=false;this.spot.layers.enable(1);scene.add(this.spot,this.spot.target);
    const fg=new THREE.InstancedBufferGeometry();fg.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));fg.setIndex([0,1,2,1,3,2]);this.f1=new THREE.InstancedBufferAttribute(new Float32Array(8*4),4);this.f2=new THREE.InstancedBufferAttribute(new Float32Array(8*4),4);fg.setAttribute('i1',this.f1);fg.setAttribute('i2',this.f2);fg.instanceCount=0;
    this.fl=new THREE.Mesh(fg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,...keepA,vertexShader:'attribute vec4 i1,i2;varying vec2 vU;varying vec4 vC;void main(){vU=position.xy;vC=i2;vec4 m=viewMatrix*vec4(i1.xyz,1.);m.xy+=position.xy*i1.w;m.xyz*=.985;gl_Position=projectionMatrix*m;}',fragmentShader:'varying vec2 vU;varying vec4 vC;void main(){float d=length(vU);float a=pow(max(0.,1.-d),3.)+.35*pow(max(0.,1.-length(vU*vec2(.55,7.))),2.);gl_FragColor=vec4(vC.rgb*a*vC.a,1.);}'}));this.fl.frustumCulled=false;this.fl.renderOrder=13;scene.add(this.fl);this.nitro(scene);
  }
  /** Nitro: a string of glowing beads behind each exhaust, the light they throw on the road, and tail-light ribbons. */
  nitro(scene){
    const M=this.FN=96,g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));g.setIndex([0,1,2,1,3,2]);
    this.n1=new THREE.InstancedBufferAttribute(new Float32Array(M*4),4).setUsage(THREE.DynamicDrawUsage);this.n2=new THREE.InstancedBufferAttribute(new Float32Array(M*4),4).setUsage(THREE.DynamicDrawUsage);g.setAttribute('i1',this.n1);g.setAttribute('i2',this.n2);g.instanceCount=0;
    const fm=new THREE.ShaderMaterial({uniforms:{uTime:U.uTime,uNoise:U.uNoise},transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor,blendEquationAlpha:THREE.AddEquation,
      vertexShader:'attribute vec4 i1,i2;varying vec2 vU;varying vec4 vC;varying float vS;void main(){vU=position.xy;vC=i2;vS=i1.x*3.1+i1.z*1.7;vec4 m=viewMatrix*vec4(i1.xyz,1.);m.xy+=position.xy*i1.w;gl_Position=projectionMatrix*m;}',
      fragmentShader:'varying vec2 vU;varying vec4 vC;varying float vS;uniform sampler2D uNoise;uniform float uTime;void main(){float d=length(vU);float n=texture2D(uNoise,vU*.09+vec2(vS,uTime*2.3)).g;float a=smoothstep(1.,.0,d+(n-.5)*.9*smoothstep(.1,.8,d));a*=a;gl_FragColor=vec4(vC.rgb*a,min(1.,a*vC.a));}'});
    this.fire=new THREE.Mesh(g,fm);this.fire.frustumCulled=false;this.fire.renderOrder=14;this.fire.visible=false;scene.add(this.fire);
    const gg=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),gm=new THREE.ShaderMaterial({uniforms:{uC:{value:new THREE.Vector3()}},transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-12,blending:THREE.CustomBlending,blendSrc:THREE.DstColorFactor,blendDst:THREE.OneFactor,...keepA,
      vertexShader:'varying vec2 vU;void main(){vU=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vU;uniform vec3 uC;void main(){float d=length(vU);float a=pow(max(0.,1.-d),2.2);gl_FragColor=vec4(uC*a,1.);}'});
    this.glow=new THREE.Mesh(gg,gm);this.glow.frustumCulled=false;this.glow.renderOrder=5;this.glow.visible=false;this.glow.matrixAutoUpdate=false;scene.add(this.glow);
    const K=this.TK=26,tg=this.tg=new THREE.BufferGeometry(),ix=[];this.tp=new THREE.BufferAttribute(new Float32Array(K*4*3),3).setUsage(THREE.DynamicDrawUsage);this.ta=new THREE.BufferAttribute(new Float32Array(K*4*2),2).setUsage(THREE.DynamicDrawUsage);tg.setAttribute('position',this.tp);tg.setAttribute('aT',this.ta);
    for(let r=0;r<2;r++)for(let i=0;i<K-1;i++){const o=(r*K+i)*2;ix.push(o,o+1,o+2,o+1,o+3,o+2)}tg.setIndex(ix);
    this.ribbon=new THREE.Mesh(tg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,...keepA,vertexShader:'attribute vec2 aT;varying vec2 vT;varying float vD;void main(){vT=aT;vec4 q=viewMatrix*vec4(position,1.);vD=length(q.xyz);gl_Position=projectionMatrix*q;}',fragmentShader:'varying vec2 vT;varying float vD;void main(){float e=(1.-vT.x*vT.x)*smoothstep(1.6,4.6,vD);gl_FragColor=vec4(vec3(2.1,.14,.045)*e*e*vT.y*vT.y,1.);}'}));this.ribbon.frustumCulled=false;this.ribbon.renderOrder=13;this.ribbon.visible=false;scene.add(this.ribbon);this.th=[[],[]];this.ts=0;
  }
  /** Draws the burn. ex: exhaust points in the world, back: unit vector behind the car, k: 0..1, col: linear flame colour. */
  burn(ex,tails,back,up,k,col,night,cam,dt,vel){
    this.fire.visible=k>.02;let n=0;if(k>.02){const A=this.n1.array,B=this.n2.array,t=U.uTime.value,m=ex.length>2?.82:1.05;for(let e=0;e<ex.length;e++){const p=ex[e],fl=.82+.18*Math.sin(t*61+e*2.1)+.10*Math.sin(t*97+e*5.3),L=(.62+.30*k)*m*fl*k;for(let i=0;i<9&&n<this.FN;i++){const u=i/8,d=.02+u*u*.35*L+u*.65*L,r=(.050+.075*Math.sin(Math.min(1,u*1.5+.12)*2.6)*(1-u*.55))*m*(.8+.2*fl),w=Math.max(0,1-u*2.3),q=(1-u)**1.15*k,j=u*.030,x=p.x+back.x*d+(Math.random()-.5)*j,y=p.y+back.y*d+up.y*u*u*.02+(Math.random()-.5)*j,z=p.z+back.z*d+(Math.random()-.5)*j,g=3.6*q,s=i%2?1:1.45;A.set([x,y,z,r],n*4);B.set([(col[0]+w*1.5)*g*s,(col[1]+w*1.4)*g*s,(col[2]+w*1.3)*g*s,q],n*4);n++}}
      this.n1.needsUpdate=this.n2.needsUpdate=true}this.fire.geometry.instanceCount=n;
    this.glow.visible=k>.02&&ex.length>0;if(this.glow.visible){const c=ex.reduce((a,p)=>a.add(p),new THREE.Vector3()).multiplyScalar(1/ex.length).addScaledVector(back,.55),y=W.ground(c.x,c.z,false),e=1.2,nx=(W.ground(c.x+e,c.z,false).h-W.ground(c.x-e,c.z,false).h)/(2*e),nz=(W.ground(c.x,c.z+e,false).h-W.ground(c.x,c.z-e,false).h)/(2*e),h=c.y-y.h,a=k*(.9+.1*Math.sin(U.uTime.value*70))*Math.max(0,1-h*.35);const M=this.glow.matrix,sx=2.5,sz=3.1,l=Math.hypot(back.x,back.z)||1,bx=back.x/l,bz=back.z/l;
      M.set(-bz*sx,0,bx*sz,c.x,(-bz*nx+bx*nz)*sx,1,(bx*nx+bz*nz)*sz,y.h+.045,bx*sx,0,bz*sz,c.z,0,0,0,1);this.glow.matrixWorldNeedsUpdate=true;const g=lerp(1.5,9,night)*a;this.glow.material.uniforms.uC.value.set((col[0]+.12)*g,(col[1]+.12)*g,(col[2]+.12)*g)}
    // ribbons of light left hanging behind the tail lamps
    const K=this.TK;this.ts+=dt;for(let r=0;r<2;r++){const T=this.th[r],p=tails[r];if(k>.05&&p&&dt>0)T.unshift({x:p.x,y:p.y,z:p.z,k,t:0});for(const q of T)q.t+=dt;while(T.length>K||T.length&&T[T.length-1].t>.20)T.pop()}
    this.ribbon.visible=this.th[0].length>1;if(this.ribbon.visible){const P=this.tp.array,Q=this.ta.array,v=new THREE.Vector3(),d=new THREE.Vector3();for(let r=0;r<2;r++){const T=this.th[r];for(let i=0;i<K;i++){const q=T[Math.min(i,T.length-1)],w=T[Math.min(i+1,T.length-1)],o=T[Math.max(0,Math.min(i,T.length-1)-1)];d.set(o.x-w.x,o.y-w.y,o.z-w.z);v.set(cam.position.x-q.x,cam.position.y-q.y,cam.position.z-q.z);d.cross(v);const l=d.length()||1,hw=.026*(1-q.t*3)/l,j=(r*K+i)*2;d.multiplyScalar(hw);P.set([q.x+d.x,q.y+d.y,q.z+d.z,q.x-d.x,q.y-d.y,q.z-d.z],j*3);const a=i>=T.length-1?0:q.k*Math.max(0,1-q.t/.20)**1.3*Math.min(1,i*.4)*.55;Q.set([1,a,-1,a],j*2)}}this.tp.needsUpdate=this.ta.needsUpdate=true}
  }
  mark(w,x,y,z,tx,tz,hw,r,g,b,a){
    const L=this.last[w];if(!a){this.last[w]=null;return}const nx=tz*hw,nz=-tx*hw,c={x,y,z,nx,nz,a,r,g,b};
    if(!L||Math.hypot(L.x-x,L.z-z)>3){this.last[w]=c;return}if(Math.hypot(L.x-x,L.z-z)<.28)return;
    const i=this.mi,P=this.mp.array,C=this.mc.array;P.set([L.x+L.nx,L.y,L.z+L.nz,L.x-L.nx,L.y,L.z-L.nz,x+nx,y,z+nz,x-nx,y,z-nz],i*12);for(let k=0;k<4;k++){const q=k<2?L:c;C.set([q.r,q.g,q.b,q.a],i*16+k*4)}
    this.mp.addUpdateRange(i*12,12);this.mc.addUpdateRange(i*16,16);this.mp.needsUpdate=this.mc.needsUpdate=true;this.mi=(i+1)%this.n;this.last[w]=c;
  }
  clearMarks(){this.mc.array.fill(0);this.mc.clearUpdateRanges();this.mc.needsUpdate=true;this.last=[null,null,null,null]}
  puff(k,x,y,z,vx,vy,vz,s,gs,l,a,g=0){const p=this.p[this.pi];this.pi=(this.pi+1)%this.N;Object.assign(p,{t:l,l,x,y,z,vx,vy,vz,s,gs,a,k,g,r:Math.random()*6.28,w:Math.random()})}
  sparks(x,y,z,vx,vz,n=10){for(let i=0;i<n;i++)this.puff(3,x,y,z,vx*.4+(Math.random()-.5)*7,Math.random()*4,vz*.4+(Math.random()-.5)*7,.035,0,.35+Math.random()*.35,1,9)}
  /** Everything the wheels throw up, from the physics state. */
  wheels(ph,dt,env){
    const f=ph.fwd,l=ph.left,sp=ph.speed;for(let i=0;i<4;i++){const w=ph.wheels[i],s=ph.s,lx=s.bike?0:i%2?-s.wx:s.wx,lz=i<2?s.zf:s.zr,x=ph.p.x+f.x*lz+l.x*lx,z=ph.p.z+f.z*lz+l.z*lx;if(!w.ground||s.bike&&i%2){this.mark(i,0,0,0,0,0,0,0,0,0,0);continue}
      const y=W.ground(x,z,ph.ice).h+.012,vl=Math.hypot(ph.v.x,ph.v.z)||1,tx=sp>1?ph.v.x/vl:f.x,tz=sp>1?ph.v.z/vl:f.z,on=w.surf==='road',snow=env.snow>.3,sl=clamp((w.slip-.22)*1.5);
      if(on&&!snow)this.mark(i,x,y+.02,z,tx,tz,s.R*.34,.16,.16,.17,sl*.75*(1-env.wet*.6));else if(snow&&w.surf!=='ice')this.mark(i,x,y+.02,z,tx,tz,s.R*.36,.60,.66,.78,sp>.5?.55+sl*.3:0);else if(w.surf==='ice')this.mark(i,x,y+.03,z,tx,tz,.06,1.25,1.25,1.25,sp>1?.5:0);else this.mark(i,x,y+.03,z,tx,tz,s.R*.36,.46,.38,.30,sp>1?.35+sl*.5:0);
      const R=Math.random;
      if(on&&!snow&&env.wet<.5){if(sl>.25&&R()<sl*dt*46)this.puff(0,x-f.x*.3,y+.15,z-f.z*.3,ph.v.x*.25+(R()-.5)*1.5,.6+R()*.9,ph.v.z*.25+(R()-.5)*1.5,.35,2.3+sl*2.2,1.3+R()*1.1,.20+.28*sl)}
      else if(env.wet>.4&&on&&sp>9){if(R()<dt*sp*.75)this.puff(5,x-f.x*.4,y+.12,z-f.z*.4,ph.v.x*.45+(R()-.5)*2,1+R()*sp*.05,ph.v.z*.45+(R()-.5)*2,.22,2.0,.65,.16)}
      else if((snow||w.surf==='ice')&&sp>4){const ic=w.surf==='ice';if(R()<dt*(sp*(ic?.22:.5)+sl*(ic?9:20)))this.puff(2,x-f.x*.35,y+.1,z-f.z*.35,ph.v.x*.35+(R()-.5)*2.4,.9+R()*2.2*(.4+sl),ph.v.z*.35+(R()-.5)*2.4,.2,1.5+sl*1.4,.8+R()*.7,(ic?.14:.25)+(ic?.12:.24)*sl,3)}
      else if(!on&&sp>4){if(R()<dt*(sp*.42+sl*20))this.puff(1,x-f.x*.35,y+.12,z-f.z*.35,ph.v.x*.3+(R()-.5)*2,.6+R()*1.2,ph.v.z*.3+(R()-.5)*2,.25,1.9+sl,1+R()*.8,.13+.16*sl,.6);if(R()<dt*(sl*40+sp*.25))this.puff(4,x-f.x*.3,y+.08,z-f.z*.3,-f.x*3*sl+ph.v.x*.5+(R()-.5)*3,2+R()*3,-f.z*3*sl+ph.v.z*.5+(R()-.5)*3,.025+R()*.035,0,.9,1,9.8)}
    }
  }
  update(dt){
    const a=this.a1.array,b=this.a2.array;for(let i=0;i<this.N;i++){const p=this.p[i];if(p.t<=0){a[i*4+3]=0;continue}p.t-=dt;const u=1-p.t/p.l,dr=p.k===3||p.k===4||p.k===6?.3:1.7;p.vx*=Math.exp(-dt*dr);p.vz*=Math.exp(-dt*dr);p.vy=p.vy*Math.exp(-dt*(p.g?.4:1.2))-p.g*dt;p.x+=p.vx*dt+U.uWind.value*.5*dt*(p.k<3?1:0);p.y+=p.vy*dt;p.z+=p.vz*dt;const s=p.s+p.gs*(1-Math.exp(-u*2.4));a.set([p.x,p.y+(p.k<3?s*.35:0),p.z,p.t>0?s:0],i*4);b.set([p.a*(p.k<3||p.k===5?Math.min(1,u*9)*(1-u)**1.4:Math.min(1,p.t*6)),p.k,p.r+u*(p.w-.5)*2,p.w],i*4)}
    this.a1.needsUpdate=this.a2.needsUpdate=true;
  }
  /** Lamp flares; list of [Vector3 world, facing Vector3, colour, power]. */
  flares(list,cam){let n=0;const A=this.f1.array,B=this.f2.array,v=new THREE.Vector3();for(const[p,f,c,pw]of list){v.copy(cam.position).sub(p);const d=v.length(),k=Math.pow(Math.max(0,v.normalize().dot(f)),3)*pw;if(k<.01||n>7)continue;A.set([p.x,p.y,p.z,.13+Math.min(d*.022,2.0)],n*4);B.set([c[0],c[1],c[2],k],n*4);n++}this.f1.needsUpdate=this.f2.needsUpdate=true;this.fl.geometry.instanceCount=n}
}
