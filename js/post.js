// Everything after the scene is drawn: contact shading, wet reflections, temporal smoothing, sun shafts, bloom, blur, tone and colour.
import * as THREE from 'three';
const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const fs=(fr,u)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:'varying vec2 vUv;\n'+fr,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false});
const t=()=>({value:null});
export class Post{
  constructor(r){
    this.r=r;this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.q.frustumCulled=false;this.s=new THREE.Scene();this.s.add(this.q);
    this.opt={blur:1,bloom:1,rays:1,dof:0,focus:8,aperture:1,sat:1,warm:0,contrast:1,vig:1,grain:1,fade:0,mono:0,rewind:0};this.samples=4;
    this.down=fs(`uniform sampler2D t;uniform vec2 px;uniform float first;vec3 s(vec2 o){vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(60.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=1./(1.+l*.06);}return c;}
      void main(){vec3 a=s(vec2(-2,2)),b=s(vec2(0,2)),c=s(vec2(2,2)),d=s(vec2(-2,0)),e=s(vec2(0)),f=s(vec2(2,0)),g=s(vec2(-2,-2)),h=s(vec2(0,-2)),i=s(vec2(2,-2)),j=s(vec2(-1,1)),k=s(vec2(1,1)),l=s(vec2(-1,-1)),m=s(vec2(1,-1));
      gl_FragColor=vec4(e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125,1.);}`,{t:t(),px:{value:new THREE.Vector2()},first:{value:0}});
    this.up=fs(`uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(2.-abs(float(x)))*(2.-abs(float(y)))/16.;c+=texture2D(t,vUv+vec2(x,y)*px).rgb*w;}gl_FragColor=vec4(texture2D(b,vUv).rgb+c*k,1.);}`,{t:t(),b:t(),px:{value:new THREE.Vector2()},k:{value:.8}});
    this.rm=fs(`uniform sampler2D t,d;uniform vec2 sun;uniform float asp;void main(){float z=texture2D(d,vUv).r;vec3 c=min(texture2D(t,vUv).rgb,vec3(14.));vec2 q=(vUv-sun)*vec2(asp,1.);float f=exp(-dot(q,q)*5.);gl_FragColor=vec4(z>=.99999?c*f:vec3(0.),1.);}`,{t:t(),d:t(),sun:{value:new THREE.Vector2()},asp:{value:1}});
    this.rb=fs(`uniform sampler2D t;uniform vec2 sun;uniform float st;void main(){vec2 d=(sun-vUv)*st;vec3 c=vec3(0.);float w=1.,n=0.;for(int i=0;i<10;i++){c+=texture2D(t,vUv+d*float(i)).rgb*w;n+=w;w*=.93;}gl_FragColor=vec4(c/n,1.);}`,{t:t(),sun:{value:new THREE.Vector2()},st:{value:.1}});
    this.dof=fs(`uniform sampler2D t,d;uniform float nr,fa,foc,ap;uniform vec2 px;float lin(float z){return nr*fa/(fa-z*(fa-nr));}float coc(vec2 u){float z=lin(texture2D(d,u).r);return clamp(max(0.,abs(z-foc)-min(2.4,foc*.34))/max(z,.1)*ap*(z<foc?1.4:1.),0.,1.);}
      void main(){float c0=coc(vUv);vec3 c=texture2D(t,vUv).rgb;float w=1.;float R=22.;float z0=lin(texture2D(d,vUv).r);for(int i=1;i<56;i++){float f=float(i);float r=sqrt(f/56.);float a=f*2.39996;vec2 o=vec2(cos(a),sin(a))*r*R*px;vec2 u=vUv+o;float ci=coc(u);float zi=lin(texture2D(d,u).r);float k=smoothstep(r-.08,r+.02,zi>z0?min(ci,c0*1.6):ci);vec3 s=min(texture2D(t,u).rgb,vec3(40.));c+=s*k;w+=k;}gl_FragColor=vec4(c/w,1.);}`,{t:t(),d:t(),nr:{value:.1},fa:{value:100},foc:{value:8},ap:{value:1},px:{value:new THREE.Vector2()}});
    const M4=()=>({value:new THREE.Matrix4()}),V2=()=>({value:new THREE.Vector2()});
    // contact shading at half size: how much of the sky each point can see past its neighbours
    this.ao=fs(`uniform sampler2D d;uniform mat4 ip;uniform vec2 px;uniform float ps,fr;vec3 vp(vec2 u){u=(floor(u/px+.25)+.5)*px;float z=texture2D(d,u).r;vec4 q=ip*vec4(u*2.-1.,z*2.-1.,1.);return q.xyz/q.w;}
      void main(){float z=texture2D(d,vUv).r;if(z>=.99999){gl_FragColor=vec4(1.,30000.,0.,1.);return;}vec3 P=vp(vUv);float D=-P.z;if(D>170.){gl_FragColor=vec4(1.,D,0.,1.);return;}
        vec3 a=vp(vUv+vec2(px.x,0.))-P,b=P-vp(vUv-vec2(px.x,0.)),c=vp(vUv+vec2(0.,px.y))-P,e=P-vp(vUv-vec2(0.,px.y));vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
        float R=min(1.7,D*.35+.12),rp=clamp(R*ps/D,3.,110.);vec2 g=mod(gl_FragCoord.xy,4.);float ph=(g.x*4.+mod(g.y*7.+g.x*3.,16.)+fr*5.)*.3927;float s=0.,w=0.;
        for(int i=0;i<10;i++){float f=(float(i)+.35+fract(ph*.618)*.6)/10.;float t=float(i)*2.39996+ph;vec3 v=vp(vUv+vec2(cos(t),sin(t))*f*rp*px)-P;float vv=dot(v,v),vn=dot(v,N)-.012-.0016*D;float k=max(0.,1.-vv/(R*R));s+=max(0.,vn)/(sqrt(vv)+.03)*k;}
        float o=max(0.,1.-s*.27);gl_FragColor=vec4(mix(o*o,1.,smoothstep(70.,170.,D)),D,0.,1.);}`,{d:t(),ip:M4(),px:V2(),ps:{value:1},fr:{value:0}});
    this.aob=fs(`uniform sampler2D t;uniform vec2 px;void main(){vec2 c=texture2D(t,vUv).rg;float s=0.,w=0.;for(int y=0;y<4;y++)for(int x=0;x<4;x++){vec2 q=texture2D(t,vUv+(vec2(x,y)-1.5)*px).rg;float e=max(0.,1.-abs(q.g-c.g)/(.05*c.g+.06));s+=q.r*e;w+=e;}gl_FragColor=vec4(w>.01?s/w:c.r,c.g,0.,1.);}`,{t:t(),px:V2()});
    // wet tarmac: follow the mirror ray across the picture until it meets something
    this.ssr=fs(`uniform sampler2D t,d;uniform mat4 ip,pr;uniform vec2 px;uniform float wet,fr,wk;uniform vec3 up,uw;uniform vec4 wy;vec3 vp(vec2 u,float z){vec4 q=ip*vec4(u*2.-1.,z*2.-1.,1.);return q.xyz/q.w;}
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){vec4 c=texture2D(t,vUv);float rd=clamp(c.a-1.,0.,1.);gl_FragColor=vec4(0.);if(rd<.05)return;vec2 u0=(floor(vUv/px+.25)+.5)*px;vec3 P=vp(u0,texture2D(d,u0).r),V=normalize(P);float j=h(gl_FragCoord.xy+fr*17.),j2=h(gl_FragCoord.yx+fr*31.);bool W=wk>.01&&dot(wy,vec4(P,1.))<1.2;if(!W&&wet<.01)return;
        vec3 N=normalize((W?uw:up)+(vec3(j2,j,1.-j2)-.5)*(W?mix(.10,.030,smoothstep(20.,300.,-P.z)):.030));float nv=max(0.,-dot(N,V));vec3 R=reflect(V,N);float F=W?min(.02+.98*pow(1.-nv,5.),.85):.05+.95*pow(1.-nv,4.);float gw=W?1.33:1.22;float s=.25+.25*j,last=0.;rd*=W?wk*smoothstep(1100.,600.,-P.z):wet*smoothstep(95.,30.,-P.z);if(rd<.02)return;vec2 hu;float ok=0.;
        for(int i=0;i<24;i++){vec3 q=P+R*s;if(q.z>-.1)break;vec4 k=pr*vec4(q,1.);vec2 u=k.xy/k.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float zz=texture2D(d,u).r;if(zz<.99999){float sz=vp(u,zz).z,df=sz-q.z;if(df>.03&&df<.5+s*.22){float a=last,b=s;for(int r=0;r<4;r++){float m=(a+b)*.5;vec3 w=P+R*m;vec4 e=pr*vec4(w,1.);vec2 y=e.xy/e.w*.5+.5;if(vp(y,texture2D(d,y).r).z-w.z>.0)b=m;else a=m;hu=y;}ok=1.;break;}}last=s;s=s*gw+.18*j;}
        if(ok>.5){vec2 e=smoothstep(vec2(0.),vec2(.10),hu)*smoothstep(vec2(1.),vec2(.90),hu);gl_FragColor=vec4(min(texture2D(t,hu).rgb,vec3(30.)),1.)*F*rd*e.x*e.y;}}`,{t:t(),d:t(),ip:M4(),pr:M4(),px:V2(),wet:{value:0},wk:{value:0},fr:{value:0},up:{value:new THREE.Vector3(0,1,0)},uw:{value:new THREE.Vector3(0,1,0)},wy:{value:new THREE.Vector4()}});
    // temporal smoothing: every frame is nudged by part of a pixel and blended with where that point was last frame
    this.taa=fs(`uniform sampler2D t,d,hs,ao,rf;uniform mat4 iv,vu,pv,cm;uniform vec2 px,hp;uniform float bl,aoK,rfK,nr,fa;
      vec3 yc(vec3 c){c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
      vec3 cy(vec3 c){vec3 r=max(vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z),0.);return r/max(1.-max(r.r,max(r.g,r.b)),.004);}
      vec3 hist(vec2 u){vec2 p=u/px,c=floor(p-.5)+.5,f=p-c;vec2 a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),e=f*(.5+f*(2.-1.5*f)),g=f*f*(-.5+.5*f),m=b+e;vec2 u0=(c-1.)*px,u1=(c+e/m)*px,u2=(c+2.)*px;
        vec4 s=vec4(texture2D(hs,vec2(u1.x,u0.y)).rgb,1.)*(m.x*a.y)+vec4(texture2D(hs,vec2(u0.x,u1.y)).rgb,1.)*(a.x*m.y)+vec4(texture2D(hs,u1).rgb,1.)*(m.x*m.y)+vec4(texture2D(hs,vec2(u2.x,u1.y)).rgb,1.)*(g.x*m.y)+vec4(texture2D(hs,vec2(u1.x,u2.y)).rgb,1.)*(m.x*g.y);return max(s.rgb/s.a,0.);}
      void main(){vec4 c0=texture2D(t,vUv);vec3 m1=vec3(0.),m2=vec3(0.),lo=vec3(9.),hi=vec3(-9.);float zc=2.;vec2 zu=vUv;float am=1.;
        float k=1.;float z0=texture2D(d,vUv).r;if(aoK>.01&&z0<.99999){float D=nr*fa/(fa-z0*(fa-nr));float w=0.,s=0.;for(int i=0;i<4;i++){vec2 o=(vec2(i&1,i>>1)*2.-1.)*hp;vec2 q=texture2D(ao,vUv+o).rg;float e=1./(.02+abs(q.g-D)/(.04*D+.05));e=min(e,4.);s+=q.r*e;w+=e;}k=mix(1.,s/w,aoK);}
        vec4 rr=rfK>.01?texture2D(rf,vUv):vec4(0.);
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 u=vUv+vec2(x,y)*px;vec4 q=texture2D(t,u);vec3 c=yc((q.rgb*(1.-rr.a)+rr.rgb)*k);m1+=c;m2+=c*c;lo=min(lo,c);hi=max(hi,c);if(((x+y)&1)==0){float z=texture2D(d,u).r;if(z<zc){zc=z;zu=u;am=q.a;}}}
        vec3 cur=yc((c0.rgb*(1.-rr.a)+rr.rgb)*k);m1/=9.;m2=sqrt(max(m2/9.-m1*m1,0.));
        vec4 w=iv*vec4(zu*2.-1.,zc*2.-1.,1.);w/=w.w;vec4 a=vu*w,b=(am<.02?cm:pv)*w;vec2 pu=vUv-(a.xy/a.w-b.xy/b.w)*.5;
        float al=bl;if(pu.x<0.||pu.y<0.||pu.x>1.||pu.y>1.||b.w<=0.)al=1.;vec3 r=cur;if(al<.99){vec3 h=yc(hist(pu));vec3 e=m2*1.25+.002,l=max(m1-e,lo),g=min(m1+e,hi);vec3 mid=(l+g)*.5,ext=(g-l)*.5+1e-4,v=(h-mid)/ext;float mx=max(abs(v.x),max(abs(v.y),abs(v.z)));if(mx>1.)h=mid+(h-mid)/mx;
          float ra=clamp(c0.a,0.,1.);al=max(al,step(.02,ra)*smoothstep(.98,.6,ra)*.75);al=mix(al,min(1.,al*2.2),smoothstep(6.,60.,length((vUv-pu)/px)));r=mix(h,cur,al);}
        gl_FragColor=vec4(cy(r),c0.a);}`,{t:t(),d:t(),hs:t(),ao:t(),rf:t(),iv:M4(),vu:M4(),pv:M4(),cm:M4(),px:V2(),hp:V2(),bl:{value:.1},aoK:{value:0},rfK:{value:0},nr:{value:.1},fa:{value:100}});
    this.adp=fs(`uniform sampler2D t,p;uniform float k;void main(){float s=0.,w=0.;for(int y=0;y<6;y++)for(int x=0;x<8;x++){vec2 u=(vec2(x,y)+.5)/vec2(8.,6.);float e=1.-.75*length((u-vec2(.5,.45))*vec2(1.1,1.2));vec3 c=texture2D(t,u).rgb;s+=log(max(dot(c,vec3(.2126,.7152,.0722)),.0005))*e;w+=e;}float a=exp(s/w);gl_FragColor=vec4(mix(texture2D(p,vec2(.5)).r,a,k),0.,0.,1.);}`,{t:t(),p:t(),k:{value:1}});
    this.a1=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false});this.a2=this.a1.clone();this.fx={taa:1,ao:1,ssr:1};this.fi=0;this.carNow=new THREE.Matrix4();this.carPrev=new THREE.Matrix4();this.lastP=new THREE.Vector3(1e9,0,0);
    this.fin=fs(`uniform sampler2D t,d,bl,ry;uniform mat4 inv,prev;uniform sampler2D ad;float sat1(float x){return clamp(x,0.,1.);}uniform vec3 sf;uniform vec4 hz;uniform float bo,asp;uniform float ex,mb,bk,rk,vig,gr,sa,wm,ct,mono,fade,rw,tm,night,flash;uniform vec3 rc,cp;uniform vec2 px;
      vec3 aces(vec3 c){c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){vec2 u=vUv;if(rw>.01){float b=floor(u.y*60.);u.x+=(h(vec2(b,floor(tm*24.)))-.5)*.012*rw;}
        if(hz.z>.01){vec2 e=(u-hz.xy)*vec2(asp,1.)/hz.w;float g=exp(-dot(e,e)*3.)*hz.z;u+=vec2(sin(u.y*310.+tm*47.)+sin(u.y*170.-tm*61.+u.x*90.),sin(u.x*260.+tm*39.)*.6)*.0011*g;}
        vec2 rd=u-.5;float rl=dot(rd,rd);
        vec4 c0=texture2D(t,u);vec3 c=c0.rgb;
        // light sharpening
        vec3 n=texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb;{float mc=max(c.r,max(c.g,c.b)),mn=dot(abs(c-n*.25),vec3(.333));c=max(c+clamp((c-n*.25)*.95*(1.-smoothstep(.0,.9,mn/max(mc,.02)))*step(mc,6.),-.35*c,.45*c+.02),0.);}
        if(bo>.01){vec2 e=rd*rl*bo*.055;c.r=mix(c.r,texture2D(t,u-e).r,.9);c.b=mix(c.b,texture2D(t,u+e).b,.9);}
        if(mb>.001){float z=texture2D(d,u).r;vec4 w=inv*vec4(u*2.-1.,z*2.-1.,1.);w/=w.w;vec4 p=prev*w;vec2 v=(u-(p.xy/p.w*.5+.5))*mb;float car=1.-clamp(c0.a,0.,1.);v*=1.-car;v+=rd*smoothstep(.03,.34,rl)*bo*.085*(1.-car);float l=length(v);v*=min(1.,(.034+.05*bo)/max(l,1e-5));
          if(l>.0008){float j=h(gl_FragCoord.xy+tm)-.5;vec3 a=c;float k=1.;for(int i=0;i<10;i++){vec2 q=u-v*((float(i)+.5+j)/10.-.35);vec4 s=texture2D(t,q);float m=step(.5,s.a);a+=s.rgb*m;k+=m;}c=a/k;}}
        c+=texture2D(bl,u).rgb*bk;c+=texture2D(ry,u).rgb*rc*rk;
        if(sf.z>.004){ // lens: a soft star on the sun and a few faint ghosts across the frame
          vec2 A=vec2(asp,1.),s0=(u-sf.xy)*A;float r=length(s0),an=atan(s0.y,s0.x);vec3 gl=rc*(exp(-r*9.)*.10+pow(max(0.,cos(an*4.+.5)),60.)*exp(-r*7.)*.16+pow(max(0.,cos(an*7.-.8)),40.)*exp(-r*13.)*.10+exp(-abs(s0.y)*150.)*exp(-abs(s0.x)*2.6)*.035);
          vec2 ax=(vec2(.5)-sf.xy);for(int i=0;i<5;i++){float f=float(i);vec2 p=sf.xy+ax*(.55+f*.42+step(2.5,f)*.3);float q=length((u-p)*A),R=.020+.026*mod(f*2.3,3.);float ed=smoothstep(R,R*.86,q)*(.35+.65*smoothstep(R*.3,R,q));gl+=mix(vec3(1.,.45,.15),vec3(.25,.7,1.),f/4.)*ed*.012*(1.+mod(f,2.));}
          float q=length((u-sf.xy-ax*2.)*A);gl+=vec3(smoothstep(.030,.0,abs(q-.42)),smoothstep(.030,.0,abs(q-.435)),smoothstep(.030,.0,abs(q-.45)))*.010;c+=gl*sf.z;}
        {float a=texture2D(ad,vec2(.5)).r*ex;c*=ex*clamp(pow(mix(.30,.075,night)/max(a,.008),mix(.42,.62,night)),mix(.80,.34,night),mix(1.7,1.25,night));}vec2 q=u-.5;c*=mix(1.,smoothstep(1.05,.28,length(q*vec2(1.,.86))),.55*vig);
        {vec3 a=aces(c*1.25);float l0=dot(c,vec3(.2126,.7152,.0722)),l1=dot(a,vec3(.2126,.7152,.0722));vec3 k=c*(l1/max(l0,1e-4));k=mix(k,vec3(l1),smoothstep(.75,1.,l1)*.55);c=mix(a,min(k,vec3(1.)),.42);}
        float l=dot(c,vec3(.2126,.7152,.0722));{float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b));float vb=1.+.26*(1.-sat1((mx-mn)/max(mx,.02)))*(1.-mono);c=max(mix(vec3(l),c,sa*vb*mix(1.10,.94,night)),0.);}
        c=mix(c,c*c*(3.-2.*c),.36*ct);{float sh=1.-smoothstep(0.,.42,l),hi=smoothstep(.45,1.,l);c*=mix(vec3(1.),vec3(.90,1.,1.16),sh*.75*(1.-mono));c*=mix(vec3(1.),vec3(1.035,1.005,.955),hi*(1.-mono));c+=vec3(.0010,.0022,.0040)*(1.-mono);}c*=mix(vec3(1.),vec3(1.05,1.,.92),wm);
        c=mix(c,vec3(l)*vec3(1.03,1.,.95),mono);c=mix(c,c*.86+.07,fade);if(rw>.01)c=mix(c,vec3(l)*vec3(1.,.95,.82),rw*.55);
        c=mix(c,vec3(1.),flash);
        c=pow(clamp(c,0.,1.),vec3(1./2.2));c+=(h(gl_FragCoord.xy+fract(tm)*61.)-.5)*(.006+.022*gr);gl_FragColor=vec4(c,1.);}`,
      {t:t(),d:t(),bl:t(),ry:t(),ad:t(),inv:{value:new THREE.Matrix4()},prev:{value:new THREE.Matrix4()},ex:{value:1},mb:{value:0},bk:{value:.05},rk:{value:1},vig:{value:1},gr:{value:0},sa:{value:1},wm:{value:0},ct:{value:1},mono:{value:0},fade:{value:0},rw:{value:0},tm:{value:0},night:{value:0},flash:{value:0},rc:{value:new THREE.Vector3(1,1,1)},sf:{value:new THREE.Vector3()},hz:{value:new THREE.Vector4()},bo:{value:0},asp:{value:1.7},cp:{value:new THREE.Vector3()},px:{value:new THREE.Vector2()}});
    this.prev=new THREE.Matrix4();this.vp=new THREE.Matrix4();
  }
  resize(w,h){
    w=Math.max(2,Math.round(w));h=Math.max(2,Math.round(h));if(this.w===w&&this.h===h&&this.sm===this.samples)return;this.w=w;this.h=h;this.sm=this.samples;
    for(const x of this.all||[])x.dispose();const H=THREE.HalfFloatType;
    this.main=new THREE.WebGLRenderTarget(w,h,{type:H,samples:this.samples,depthTexture:new THREE.DepthTexture(w,h,THREE.UnsignedIntType)});
    const mk=(a,b)=>new THREE.WebGLRenderTarget(Math.max(1,a|0),Math.max(1,b|0),{type:H,depthBuffer:false});
    this.b=[];this.bu=[];for(let i=1;i<=6;i++){this.b.push(mk(w>>i,h>>i));this.bu.push(mk(w>>i,h>>i))}
    this.ra=mk(w>>2,h>>2);this.rb2=mk(w>>2,h>>2);this.df=mk(w,h);this.hA=mk(w,h);this.hB=mk(w,h);this.aoT=mk(w/2,h/2);this.aoB=mk(w/2,h/2);this.rfT=mk(w/2,h/2);this.fresh=true;this.all=[this.main,...this.b,...this.bu,this.ra,this.rb2,this.df,this.hA,this.hB,this.aoT,this.aoB,this.rfT];
  }
  draw(m,rt){this.q.material=m;this.r.setRenderTarget(rt);this.r.render(this.s,this.cam)}
  render(scene,cam,sky,dt,time){
    const r=this.r,o=this.opt,P=(m,k,v)=>{m.uniforms[k].value=v};
    const E=cam.projectionMatrix.elements,e8=E[8],e9=E[9],q=this.fx,w=this.w,h=this.h,M=THREE.Matrix4,hal=(i,b)=>{let f=1,x=0;while(i>0){f/=b;x+=f*(i%b);i=i/b|0}return x};this.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    const n=this.fi=(this.fi+1)%16;if(q.taa){E[8]+=(hal(n+1,2)-.5)*2/w;E[9]+=(hal(n+1,3)-.5)*2/h}const PJ=this.PJ=(this.PJ||new M()).copy(cam.projectionMatrix);
    r.setRenderTarget(this.main);r.clear();r.render(scene,cam);E[8]=e8;E[9]=e9;
    const sh=r.shadowMap.autoUpdate;r.shadowMap.autoUpdate=false;
    let src=this.main.texture;const dep=this.main.depthTexture,ip=(this.IP||(this.IP=new M())).copy(PJ).invert(),wet=q.ssr?Math.max(0,(o.wet||0)-.12)/.88:0,wk=q.ssr?o.water||0:0,rf=wet>.01||wk>.01;
    if(q.ao){const u=this.ao.uniforms;u.d.value=dep;u.ip.value.copy(ip);u.px.value.set(1/w,1/h);u.ps.value=.5*h*E[5];u.fr.value=q.taa?n:0;this.draw(this.ao,this.aoT);const b=this.aob.uniforms;b.t.value=this.aoT.texture;b.px.value.set(1/this.aoT.width,1/this.aoT.height);this.draw(this.aob,this.aoB)}
    if(rf){const u=this.ssr.uniforms,m=cam.matrixWorld.elements;u.wk.value=wk;u.wy.value.set(m[1],m[5],m[9],m[13]);u.uw.value.set(0,1,0).transformDirection(cam.matrixWorldInverse);u.t.value=src;u.d.value=dep;u.ip.value.copy(ip);u.pr.value.copy(PJ);u.px.value.set(1/w,1/h);u.wet.value=wet;u.fr.value=q.taa?n:0;u.up.value.copy(o.up||cam.up).transformDirection(cam.matrixWorldInverse);this.draw(this.ssr,this.rfT)}
    if(q.taa||q.ao||rf){const u=this.taa.uniforms,cut=this.fresh||!q.taa||cam.position.distanceToSquared(this.lastP)>120;this.cut=cut&&q.taa;this.fresh=false;this.lastP.copy(cam.position);u.t.value=src;u.d.value=dep;u.hs.value=this.hA.texture;u.ao.value=this.aoB.texture;u.rf.value=this.rfT.texture;u.iv.value.multiplyMatrices(PJ,cam.matrixWorldInverse).invert();u.vu.value.copy(this.vp);u.pv.value.copy(this.prev);u.cm.value.copy(this.carNow).invert().premultiply(this.carPrev).premultiply(this.prev);u.px.value.set(1/w,1/h);u.hp.value.set(1/w,1/h);u.bl.value=cut?1:.085;u.aoK.value=q.ao?.88:0;u.rfK.value=rf?1:0;u.nr.value=cam.near;u.fa.value=cam.far;
      this.draw(this.taa,this.hB);[this.hA,this.hB]=[this.hB,this.hA];src=this.hA.texture}
    this.carPrev.copy(this.carNow);
    if(o.dof>.01){P(this.dof,'t',src);P(this.dof,'d',dep);P(this.dof,'nr',cam.near);P(this.dof,'fa',cam.far);P(this.dof,'foc',o.focus);P(this.dof,'ap',o.aperture*o.dof);this.dof.uniforms.px.value.set(1/this.w,1/this.h).multiplyScalar(this.h/900);this.draw(this.dof,this.df);src=this.df.texture}
    let s=src,sw=this.w,shh=this.h;for(let i=0;i<6;i++){P(this.down,'t',s);P(this.down,'first',i?0:1);this.down.uniforms.px.value.set(1/sw,1/shh);this.draw(this.down,this.b[i]);s=this.b[i].texture;sw=this.b[i].width;shh=this.b[i].height}
    for(let i=4;i>=0;i--){P(this.up,'t',s);P(this.up,'b',this.b[i].texture);P(this.up,'k',.92);this.up.uniforms.px.value.set(1/this.b[i+1].width,1/this.b[i+1].height);this.draw(this.up,this.bu[i]);s=this.bu[i].texture}
    {const a=this.adp.uniforms;a.t.value=this.b[5].texture;a.p.value=this.a1.texture;a.k.value=this.cut?1:Math.min(1,dt*1.6);this.draw(this.adp,this.a2);[this.a1,this.a2]=[this.a2,this.a1];P(this.fin,'ad',this.a1.texture)}
    // sun shafts
    const L=sky.sunDir,v=new THREE.Vector3().copy(cam.position).addScaledVector(L,1000).project(cam),f=new THREE.Vector3(0,0,-1).applyQuaternion(cam.quaternion).dot(L);
    let k=f>.05&&L.y>-.06?Math.min(1,(f-.05)*2.2)*o.rays:0;const off=Math.max(Math.abs(v.x),Math.abs(v.y));k*=Math.max(0,1-Math.max(0,off-1)*1.1);
    if(k>.01){const su=new THREE.Vector2(v.x*.5+.5,v.y*.5+.5);for(const m of[this.rm,this.rb])m.uniforms.sun.value.copy(su);P(this.rm,'t',src);P(this.rm,'d',dep);P(this.rm,'asp',this.w/this.h);this.draw(this.rm,this.ra);
      for(const[a,b,st]of[[this.ra,this.rb2,.055],[this.rb2,this.ra,.018],[this.ra,this.rb2,.006]]){P(this.rb,'t',a.texture);P(this.rb,'st',st);this.draw(this.rb,b)}}
    const u=this.fin;u.uniforms.sf.value.set(v.x*.5+.5,v.y*.5+.5,off<1.15?k*(o.flare||0):0);u.uniforms.hz.value.set(...(o.haze||[0,0,0,1]));P(u,'bo',o.boost||0);P(u,'asp',this.w/this.h);
    P(u,'t',src);P(u,'d',dep);P(u,'bl',s);P(u,'ry',this.rb2.texture);P(u,'rk',k*.20);P(u,'bk',.011*o.bloom);P(u,'ex',sky.exposure*(o.expo||1));
    u.uniforms.inv.value.copy(this.vp).invert();u.uniforms.prev.value.copy(this.prev);P(u,'mb',o.dof>.01?0:o.blur*Math.min(.8,(.0072+.004*(o.boost||0))/Math.max(dt,.004)));this.prev.copy(this.vp);
    P(u,'vig',o.vig);P(u,'gr',o.grain*.35+sky.night*.25);P(u,'sa',o.sat);P(u,'wm',o.warm);P(u,'ct',o.contrast);P(u,'mono',o.mono);P(u,'fade',o.fade);P(u,'rw',o.rewind);P(u,'tm',time%100);P(u,'night',sky.night);P(u,'flash',o.flash||0);u.uniforms.px.value.set(1/this.w,1/this.h);
    this.draw(u,null);r.shadowMap.autoUpdate=sh;
  }
}
