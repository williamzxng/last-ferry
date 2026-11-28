import * as T from 'three';
import {swellHeight} from './sea.js';

const count=64,spacing=.36,length=(count-1)*spacing;
const foamNoise=`
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
`;

// Three water-conforming ribbons: two fading edge ripples and broken foam across the central churn.
// Samples are fixed in world space; their shape does not jump when history advances.
export function wake(scene,boatScale=1,sternLength=3.7){
  const rows=count+1,vertices=rows*2*3;
  const positions=new Float32Array(vertices*3),uvs=new Float32Array(vertices*2),fades=new Float32Array(vertices),warmth=new Float32Array(vertices);
  const churn=new Float32Array(vertices);
  for(let i=rows*2;i<rows*4;i++)churn[i]=1;
  const indices=[];
  for(let strip=0;strip<3;strip++)for(let row=0;row<rows-1;row++){
    const a=(strip*rows+row)*2,b=a+2;
    indices.push(a,b,a+1,a+1,b,b+1);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('uv',new T.BufferAttribute(uvs,2).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('fade',new T.BufferAttribute(fades,1).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('warmth',new T.BufferAttribute(warmth,1).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('churn',new T.BufferAttribute(churn,1));
  geometry.setIndex(indices);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,fog:true,
    uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{color:{value:new T.Color('#87919e')}}]),
    vertexShader:`
      attribute float fade,warmth,churn;varying vec2 st;varying float opacity,amber,centerFoam;
      #include <fog_pars_vertex>
      void main(){st=uv;opacity=fade;amber=warmth;centerFoam=churn;vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      uniform vec3 color;varying vec2 st;varying float opacity,amber,centerFoam;
      #include <fog_pars_fragment>
      ${foamNoise}
      void main(){
        float grain=noise2(vec2(st.x*1.7,st.y*2.8))*.66+noise2(vec2(st.x*6.1,st.y*7.1))*.34;
        float aa=max(fwidth(grain),.012);
        float broken=smoothstep(.34-aa,.47+aa,grain);
        float wash=noise2(vec2(st.x*1.3+sin(st.y*9.)*.55,st.y*4.5));
        float islands=smoothstep(.42,.62,wash);
        broken=mix(broken,islands,centerFoam);
        float shore=.07+.17*noise2(vec2(st.x*3.9,3.7));
        float outer=.75+.17*noise2(vec2(st.x*2.7,9.1));
        float edge=smoothstep(shore-.03,shore+.045,st.y)*(1.-smoothstep(outer-.03,outer+.05,st.y));
        vec3 tint=mix(color,vec3(.53,.37,.29),amber*.55);
        gl_FragColor=vec4(tint*(.78+.22*grain),opacity*edge*broken);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Continuous stern wake following the water and traveled path';
  mesh.frustumCulled=false;scene.add(mesh);
  const history=[];
  let previous=null,arc=0,lastSample=0;
  const stern=(x,z,heading)=>({
    x:x-sternLength*boatScale*Math.cos(heading),
    z:z+sternLength*boatScale*Math.sin(heading),heading,arc
  });
  function reset(x,z,heading){
    arc=0;lastSample=0;previous=stern(x,z,heading);
    history.length=0;
    for(let i=0;i<count;i++)history.push({
      x:previous.x-i*spacing*Math.cos(heading),
      z:previous.z+i*spacing*Math.sin(heading),heading,arc:-i*spacing
    });
  }
  function update(x,z,heading,time){
    const head=stern(x,z,heading),travel=Math.hypot(head.x-previous.x,head.z-previous.z);
    const oldArc=arc;arc+=travel;head.arc=arc;
    while(arc-lastSample>=spacing){
      lastSample+=spacing;
      const f=travel>0?T.MathUtils.clamp((lastSample-oldArc)/travel,0,1):0;
      history.unshift({x:T.MathUtils.lerp(previous.x,head.x,f),z:T.MathUtils.lerp(previous.z,head.z,f),
        heading:T.MathUtils.lerp(previous.heading,heading,f),arc:lastSample});
    }
    history.length=count;previous=head;
    for(let strip=0;strip<3;strip++){
      const side=strip-1;
      for(let row=0;row<rows;row++){
        const p=row===0?head:history[row-1],behind=Math.max(0,arc-p.arc);
        const age=T.MathUtils.clamp(behind/length,0,1);
        const ripple=.26*Math.sin(p.arc*1.05+side*.6)+.15*Math.sin(p.arc*2.8);
        // The near bank fans out into broad, painted remnants; the opposite bank
        // stays restrained. Both still follow the sampled 3D path through turns.
        const fan=behind*.28+(side>0?behind*behind*.035:0);
        const spread=side===0?.0175*behind*behind:side*(.76*boatScale+fan+ripple);
        const halfWidth=side===0?(.76*boatScale+.28*behind+.0175*behind*behind)*.90:(.34+.22*Math.sqrt(behind))*boatScale;
        const shape=.76+.24*Math.sin(p.arc*1.7+side);
        // Foam begins dissolving just behind the stern instead of remaining
        // opaque for half the ribbon. Both banks and the central wash reach zero.
        const dissolve=Math.exp(-behind*.060)*(1.-T.MathUtils.smoothstep(age,.20,.98));
        const fade=side===0
          ? .18*(1.-T.MathUtils.smoothstep(behind,.6,3.8))+.46*dissolve*T.MathUtils.smoothstep(behind,0,.4)
          : .59*dissolve*T.MathUtils.smoothstep(behind,0,.30);
        for(let edge=0;edge<2;edge++){
          const across=spread+(edge*2-1)*halfWidth*shape;
          const px=p.x+Math.sin(p.heading)*across,pz=p.z+Math.cos(p.heading)*across;
          const index=(strip*rows+row)*2+edge;
          positions[index*3]=px;positions[index*3+1]=swellHeight(px,pz,time)+.032;positions[index*3+2]=pz;
          uvs[index*2]=p.arc+strip*17;uvs[index*2+1]=edge;
          fades[index]=fade;
          warmth[index]=Math.exp(-behind*.42);
        }
      }
    }
    geometry.attributes.position.needsUpdate=true;
    geometry.attributes.uv.needsUpdate=true;
    geometry.attributes.fade.needsUpdate=true;
    geometry.attributes.warmth.needsUpdate=true;
  }
  return {reset,update};
}
