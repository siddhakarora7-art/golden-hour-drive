// Turns a smooth "inside/outside" function into a mesh (surface nets), so bodywork can be sculpted with maths.
import * as THREE from 'three';
export function iso(f,min,max,cell,eps=cell*.35){
  const nx=Math.ceil((max[0]-min[0])/cell)+1,ny=Math.ceil((max[1]-min[1])/cell)+1,nz=Math.ceil((max[2]-min[2])/cell)+1,F=new Float32Array(nx*ny*nz),I=(i,j,k)=>(k*ny+j)*nx+i;
  for(let k=0;k<nz;k++){const z=min[2]+k*cell;for(let j=0;j<ny;j++){const y=min[1]+j*cell;for(let i=0;i<nx;i++)F[I(i,j,k)]=f(min[0]+i*cell,y,z)}}
  const id=new Int32Array(nx*ny*nz).fill(-1),P=[],N=[],T=[];
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    let m=0;const v=[];for(let c=0;c<8;c++){const q=F[I(i+(c&1),j+(c>>1&1),k+(c>>2))];v[c]=q;if(q<0)m|=1<<c}if(m===0||m===255)continue;
    let x=0,y=0,z=0,n=0;for(let a=0;a<8;a++)for(const b of[a^1,a^2,a^4])if(b>a&&(v[a]<0)!==(v[b]<0)){const t=v[a]/(v[a]-v[b]);x+=(a&1)+((b&1)-(a&1))*t;y+=(a>>1&1)+((b>>1&1)-(a>>1&1))*t;z+=(a>>2)+((b>>2)-(a>>2))*t;n++}
    let X=min[0]+(i+x/n)*cell,Y=min[1]+(j+y/n)*cell,Z=min[2]+(k+z/n)*cell,gx=0,gy=1,gz=0;
    for(let s=0;s<3;s++){const w=f(X,Y,Z);gx=f(X+eps,Y,Z)-f(X-eps,Y,Z);gy=f(X,Y+eps,Z)-f(X,Y-eps,Z);gz=f(X,Y,Z+eps)-f(X,Y,Z-eps);const l=Math.hypot(gx,gy,gz)||1,g=l/(2*eps),d=Math.max(-cell*.7,Math.min(cell*.7,w/Math.max(g,.2)));gx/=l;gy/=l;gz/=l;if(s<2){X-=gx*d;Y-=gy*d;Z-=gz*d}}
    id[I(i,j,k)]=P.length/3;P.push(X,Y,Z);N.push(gx,gy,gz)}
  const q=(a,b,c,d,s)=>{if(a<0||b<0||c<0||d<0)return;s?T.push(a,b,c,a,c,d):T.push(a,c,b,a,d,c)};
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const a=F[I(i,j,k)]<0;
    if(a!==F[I(i+1,j,k)]<0)q(id[I(i,j-1,k-1)],id[I(i,j,k-1)],id[I(i,j,k)],id[I(i,j-1,k)],a);
    if(a!==F[I(i,j+1,k)]<0)q(id[I(i-1,j,k-1)],id[I(i-1,j,k)],id[I(i,j,k)],id[I(i,j,k-1)],a);
    if(a!==F[I(i,j,k+1)]<0)q(id[I(i-1,j-1,k)],id[I(i,j-1,k)],id[I(i,j,k)],id[I(i-1,j,k)],a)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setIndex(T);return g;
}
export const box=(x,y,z,a,b,c,r)=>{const X=Math.abs(x)-a+r,Y=Math.abs(y)-b+r,Z=Math.abs(z)-c+r;return Math.hypot(Math.max(X,0),Math.max(Y,0),Math.max(Z,0))+Math.min(Math.max(X,Y,Z),0)-r};
export const ell=(x,y,z,a,b,c)=>{const k=Math.hypot(x/a,y/b,z/c),q=Math.hypot(x/(a*a),y/(b*b),z/(c*c));return k*(k-1)/(q||1e-6)};
export const cap=(x,y,z,ax,ay,az,bx,by,bz,r)=>{const px=x-ax,py=y-ay,pz=z-az,dx=bx-ax,dy=by-ay,dz=bz-az,t=Math.max(0,Math.min(1,(px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz)));return Math.hypot(px-dx*t,py-dy*t,pz-dz*t)-r};
export const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
export const smax=(a,b,k)=>-smin(-a,-b,k);
export function tube(pts,r,seg=8,closed=false,n=48){return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)),closed),n,r,seg,closed)}
export function merge(list){ // [geometry, colour?] with matching attributes position/normal; adds colour
  const P=[],N=[],C=[],I=[];let o=0;for(const[g,c]of list){const p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i));C.push(...c)}const x=g.index;if(x)for(let i=0;i<x.count;i++)I.push(x.getX(i)+o);else for(let i=0;i<p.count;i++)I.push(i+o);o+=p.count}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);return g}
