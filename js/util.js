// Maths, noise and small helpers shared by every module.
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
export const wrapAngle=a=>{a=(a+Math.PI)%(Math.PI*2);if(a<0)a+=Math.PI*2;return a-Math.PI};

export function rng(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const hash2=(x,y)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};

const P=new Uint8Array(512),GX=new Float32Array(256),GY=new Float32Array(256);
{const r=rng(20261224),a=[...Array(256).keys()];for(let i=255;i>0;i--){const j=r()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}
 for(let i=0;i<512;i++)P[i]=a[i&255];for(let i=0;i<256;i++){const t=i/256*Math.PI*2;GX[i]=Math.cos(t);GY[i]=Math.sin(t)}}
/** 2D gradient noise, about -0.7..0.7 */
export function noise(x,y){
  const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,X=xi&255,Y=yi&255;
  const u=fx*fx*fx*(fx*(fx*6-15)+10),v=fy*fy*fy*(fy*(fy*6-15)+10);
  const a=P[P[X]+Y],b=P[P[X+1]+Y],c=P[P[X]+Y+1],d=P[P[X+1]+Y+1];
  const n0=GX[a]*fx+GY[a]*fy,n1=GX[b]*(fx-1)+GY[b]*fy,n2=GX[c]*fx+GY[c]*(fy-1),n3=GX[d]*(fx-1)+GY[d]*(fy-1);
  const p=n0+(n1-n0)*u,q=n2+(n3-n2)*u;return p+(q-p)*v;
}
export function fbm(x,y,o){let a=1,s=0,n=0;for(let i=0;i<o;i++){s+=noise(x,y)*a;n+=a;a*=.5;x=x*2.03+17.1;y=y*2.03+9.7}return s/n*1.6}
export function ridged(x,y,o){let a=1,s=0,n=0;for(let i=0;i<o;i++){const v=1-Math.abs(noise(x,y)*1.7);s+=v*v*a;n+=a;a*=.5;x=x*2.07+5.3;y=y*2.07+31.7}return s/n}

/** Piecewise-smooth curve through [x,y] points (monotone cubic, no overshoot). */
export function curve(pts){
  const n=pts.length,x=pts.map(p=>p[0]),y=pts.map(p=>p[1]),d=[],m=[];
  for(let i=0;i<n-1;i++)d.push((y[i+1]-y[i])/(x[i+1]-x[i]));
  m[0]=d[0];m[n-1]=d[n-2];for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:2/(1/d[i-1]+1/d[i]);
  return v=>{if(v<=x[0])return y[0];if(v>=x[n-1])return y[n-1];let i=0;while(v>x[i+1])i++;
    const h=x[i+1]-x[i],t=(v-x[i])/h,t2=t*t,t3=t2*t;
    return(2*t3-3*t2+1)*y[i]+(t3-2*t2+t)*h*m[i]+(-2*t3+3*t2)*y[i+1]+(t3-t2)*h*m[i+1]};
}
export const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
export const smax=(a,b,k)=>-smin(-a,-b,k);
export const canvas=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
export const el=id=>document.getElementById(id);
