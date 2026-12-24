// Draws the walking-map style chart used by the minimap and the big map.
import * as W from './world.js';
import {gateAt} from './chase.js';
import {clamp} from './util.js';
export const S=1024,toMap=v=>(v+W.HALF)/W.SIZE*S;
export function drawBase(){
  const N=W.N,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d'),im=g.createImageData(S,S),d=im.data,H=W.H,M=W.mask;
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){const k=j*N+i,h=H[k],e=H[k+(i<N-1?1:0)],s=H[k+(j<N-1?N:0)],o=k*4;let r,G,b;
    if(h<-.2){const q=clamp(-h/14);r=176-q*40;G=211-q*34;b=226-q*20}
    else{const f=M[o+1]/255,sh=clamp(1+((h-e)*.6+(h-s)*.75)*.075,.62,1.2),q=clamp((h-90)/260);r=233-f*62+q*4;G=236-f*36-q*10;b=203-f*62+q*14;if(h>330){const u=clamp((h-330)/60);r+=(250-r)*u;G+=(250-G)*u;b+=(250-b)*u}r*=sh;G*=sh;b*=sh;const st=25,a=Math.floor(h/st);if(a!==Math.floor(e/st)||a!==Math.floor(s/st)){const m=a%4===0?.42:.22;r+=(176-r)*m;G+=(110-G)*m;b+=(62-b)*m}}
    d[o]=r;d[o+1]=G;d[o+2]=b;d[o+3]=255}
  g.putImageData(im,0,0);g.lineJoin=g.lineCap='round';
  for(const[w,col]of[[8,'#3b3f3d'],[5,null]])for(const r of W.roads){g.beginPath();for(let i=0;i<r.n;i+=3)g[i?'lineTo':'moveTo'](toMap(r.x[i]),toMap(r.z[i]));if(r.closed)g.closePath();g.lineWidth=r.half>4.5?w:w-1.5;g.strokeStyle=col||(r===W.roads[0]?'#f0a83a':'#ffe07a');g.stroke()}
  g.fillStyle='#5a4a44';for(const h of W.houses)g.fillRect(toMap(h.x)-1.6,toMap(h.z)-1.6,3.2,3.2);return c;
}
export class Mini{
  constructor(el,base){this.el=el;this.base=base;this.z=.95}
  draw(x,z,yaw,speed,boards,vistas,chase){
    const e=this.el,D=Math.min(2,devicePixelRatio||1),w=Math.round(e.clientWidth*D);if(!w)return;if(e.width!==w)e.width=e.height=w;const g=e.getContext('2d'),want=1.55-clamp(speed/60)*.65;this.z+=(want-this.z)*.05;const k=this.z*D*S/512*.95,c=w/2;
    g.setTransform(1,0,0,1,0,0);g.fillStyle='#a9cbd8';g.fillRect(0,0,w,w);g.save();g.translate(c,c*1.16);g.rotate(yaw+Math.PI);g.scale(k,k);g.translate(-toMap(x),-toMap(z));g.drawImage(this.base,0,0);g.restore();
    const put=(px,pz)=>{const dx=(toMap(px)-toMap(x))*k,dz=(toMap(pz)-toMap(z))*k,a=yaw+Math.PI,X=c+dx*Math.cos(a)-dz*Math.sin(a),Y=c*1.16+dx*Math.sin(a)+dz*Math.cos(a);return[X,Y,Math.hypot(X-c,Y-c)]};
    if(chase&&chase.leg!=='sea'){const r=chase.r;g.beginPath();for(let i=chase.i,n=0;i<r.n&&n<190;i+=3,n++){const[X,Y]=put(r.x[i],r.z[i]);g[n?'lineTo':'moveTo'](X,Y)}g.lineJoin=g.lineCap='round';g.lineWidth=8*D;g.strokeStyle='#14181a';g.stroke();g.lineWidth=4.6*D;g.strokeStyle='#ffd200';g.stroke()}
    const edge=c-9*D;if(chase)for(let k=0;k<5;k++){const q=gateAt(chase.r,chase.gate+k),[X,Y,d]=put(q.x,q.z);if(d<edge){g.beginPath();g.arc(X,Y,5*D,0,7);g.fillStyle='#ffd200';g.fill();g.lineWidth=2*D;g.strokeStyle='#14181a';g.stroke()}}
    for(const b of W.boards)if(!boards.includes(b.id)){const[X,Y,d]=put(b.x,b.z);if(d<edge){g.fillStyle='#14181a';g.fillRect(X-4*D,Y-4*D,8*D,8*D);g.fillStyle='#ffd200';g.fillRect(X-2.6*D,Y-2.6*D,5.2*D,5.2*D)}}
    for(const v of W.vistas){let[X,Y,d]=put(v.x,v.z);if(d>c*5)continue;const out=d>edge;if(out){X=c+(X-c)/d*edge;Y=c+(Y-c)/d*edge}g.beginPath();g.arc(X,Y,(out?4.5:7.5)*D,0,7);g.fillStyle='#6a3b1f';g.fill();g.lineWidth=1.8*D;g.strokeStyle='#fff';g.stroke()}
    for(const r of W.gates){const[X,Y,d]=put(r.x,r.z);if(d<edge){g.beginPath();g.arc(X,Y,2.8*D,0,7);g.fillStyle='#c8281c';g.fill();g.lineWidth=1.2*D;g.strokeStyle='#fff';g.stroke()}}
    for(const r of W.ramps){const[X,Y,d]=put(r.x,r.z);if(d<edge){g.beginPath();g.moveTo(X,Y-6*D);g.lineTo(X+6.5*D,Y+5*D);g.lineTo(X-6.5*D,Y+5*D);g.closePath();g.fillStyle='#3f8fd6';g.fill();g.lineWidth=1.8*D;g.lineJoin='round';g.strokeStyle='#fff';g.stroke()}}
    for(const t of W.traps){const[X,Y,d]=put(t.x,t.z);if(d<edge){g.beginPath();g.arc(X,Y,4.6*D,0,7);g.fillStyle='#fff';g.fill();g.lineWidth=2.2*D;g.strokeStyle='#cf1f2b';g.stroke()}}
    g.save();g.translate(c,c*1.16);g.beginPath();g.moveTo(0,-11*D);g.lineTo(8*D,9*D);g.lineTo(0,4.5*D);g.lineTo(-8*D,9*D);g.closePath();g.fillStyle='#cf1f2b';g.fill();g.lineWidth=2.4*D;g.strokeStyle='#fff';g.lineJoin='round';g.stroke();g.restore();
    // north mark
    const a=yaw+Math.PI,nx=c+Math.sin(a)*(c-15*D),ny=c-Math.cos(a)*(c-15*D);g.fillStyle='#14181a';g.beginPath();g.arc(nx,ny,9.5*D,0,7);g.fill();g.fillStyle='#fff';g.font=`800 ${12*D}px Overpass,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('N',nx,ny+1.4*D);
  }
}
