// What the car's paint, glass and chrome reflect: a small live view of the valley from the car, redrawn one side per frame.
import * as THREE from 'three';
export const uRef={value:null},uRefK={value:0};
export class Reflect{
  constructor(r,scene,size=256){
    this.r=r;this.scene=scene;this.rt=new THREE.WebGLCubeRenderTarget(size,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter});
    this.cube=new THREE.CubeCamera(1.2,26000,this.rt);this.cube.coordinateSystem=r.coordinateSystem;this.cube.updateCoordinateSystem();this.cams=this.cube.children;for(const c of this.cams)c.layers.set(1);
    this.i=0;this.fr=new THREE.Frustum();this.m=new THREE.Matrix4();uRef.value=this.rt.texture;this.done=0;
  }
  /** Draws the next side. before(camera, frustum) lets the world choose what to show for it. */
  step(p,before){
    const r=this.r,c=this.cams[this.i],rt=this.rt,tex=rt.texture,old=r.getRenderTarget(),au=r.shadowMap.autoUpdate;this.cube.position.set(p.x,p.y+.75,p.z);this.cube.updateMatrixWorld(true);
    this.fr.setFromProjectionMatrix(this.m.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse.copy(c.matrixWorld).invert()));before(this.cube.position,this.fr);
    r.shadowMap.autoUpdate=false;tex.generateMipmaps=this.i===5;r.setRenderTarget(rt,this.i);r.clear();r.render(this.scene,c);tex.generateMipmaps=true;r.setRenderTarget(old);r.shadowMap.autoUpdate=au;this.i=(this.i+1)%6;if(this.done<6)this.done++;uRefK.value=this.done>5?1:0;
  }
  resize(n){if(this.rt.width===n)return;this.rt.setSize(n,n);this.done=0;uRefK.value=0;this.i=0}
}
