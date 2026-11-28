import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { indexExactGeometry } from './geometry.js';

export function seeded(seed) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
const bands=new T.DataTexture(new Uint8Array([42,98,171,228]),4,1,T.RedFormat);
bands.minFilter=T.NearestFilter;bands.magFilter=T.NearestFilter;bands.needsUpdate=true;
const solid = new T.MeshToonMaterial({ vertexColors:true, gradientMap:bands, side:T.DoubleSide });
const lit = new T.MeshBasicMaterial({ vertexColors:true, side:T.DoubleSide });
const unitBox = new T.BoxGeometry();
export function triangles(vertices) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.computeVertexNormals();
  return g;
}

// Bake static parts into a pair of meshes, including all per-part colours.
export class Model {
  constructor() { this.parts = [[], []]; }
  add(geometry, color, position, scale=[1,1,1], rotation=[0,0,0], glow=false) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    }
    const matrix = new T.Matrix4().compose(new T.Vector3(...position),new T.Quaternion().setFromEuler(new T.Euler(...rotation)),new T.Vector3(...scale));
    g.applyMatrix4(matrix);
    const c=new T.Color(color), colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3) c.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    this.parts[Number(glow)].push(g);
  }
  box(x,y,z,w,h,d,c,rotation=[0,0,0],glow=false) { this.add(unitBox,c,[x,y,z],[w,h,d],rotation,glow); }
  cylinder(x,y,z,top,base,height,c,sides=12,glow=false) {
    this.add(new T.CylinderGeometry(top,base,height,sides),c,[x,y,z],undefined,undefined,glow);
  }
  rod(a,b,r,c,sides=6) {
    const d=new T.Vector3(...b).sub(new T.Vector3(...a));
    const m=d.clone().multiplyScalar(.5).add(new T.Vector3(...a));
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());
    this.add(new T.CylinderGeometry(r,r,d.length(),sides),c,m.toArray(),undefined,new T.Euler().setFromQuaternion(q).toArray().slice(0,3));
  }
  cable(a,b,sag,r,c,segments=8) {
    let p=a;
    for(let i=1;i<=segments;i++) {
      const t=i/segments,n=a.map((v,k)=>T.MathUtils.lerp(v,b[k],t));
      n[1]-=sag*4*t*(1-t);this.rod(p,n,r,c,4);p=n;
    }
  }
  finish(parent) {
    const group = new T.Group();
    this.parts.forEach((list,i)=>{
      if(!list.length) return;
      const mesh=new T.Mesh(indexExactGeometry(mergeGeometries(list)),i?lit:solid);
      group.add(mesh); list.forEach(g=>g.dispose()); list.length=0;
    });
    parent.add(group);return group;
  }
}

const glowCanvas=document.createElement('canvas');
glowCanvas.width=glowCanvas.height=128;
const gc=glowCanvas.getContext('2d');
const grad=gc.createRadialGradient(64,64,0,64,64,64);
for(const [p,a] of [[0,1],[.035,.97],[.12,.47],[.3,.15],[.63,.035],[1,0]]) grad.addColorStop(p,'rgba(255,255,255,'+a+')');
gc.fillStyle=grad;gc.fillRect(0,0,128,128);
const glowMap=new T.CanvasTexture(glowCanvas);
export function halo(parent,x,y,z,size,color,opacity=1) {
  const s=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,opacity,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
  s.position.set(x,y,z);s.scale.setScalar(size); parent.add(s);return s;
}

export function pitchedRoof(m,x,y,z,w,d,rise,c) {
  const a=[-w/2,0,d/2],b=[w/2,0,d/2],f=[-w/2,0,-d/2],g=[w/2,0,-d/2];
  const h=[-w/2,rise,0],j=[w/2,rise,0];
  m.add(triangles([a,b,j,a,j,h,h,j,g,h,g,f,a,h,f,b,g,j].flat()),c,[x,y,z]);
}
