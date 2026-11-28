import * as T from 'three';
import { seeded, triangles } from './model.js';

const noise=`
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
`;

export function atmosphere(scene) {
  const time={value:0};
  // Render volumes after the opaque scene, sampling its resolved depth. Their
  // integration stops at the visible surface instead of discarding the back face.
  const mistScene=new T.Scene();
  const depth={value:null},viewport={value:new T.Vector2(1,1)};
  const inverseProjection={value:new T.Matrix4()},cameraWorld={value:new T.Matrix4()};
  time.mist={scene:mistScene,depth,viewport,inverseProjection,cameraWorld};
  scene.fog=new T.FogExp2('#40515f',.0025);
  const sky=new T.Mesh(new T.SphereGeometry(500,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{time},
    vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`,
    fragmentShader:`varying vec3 dir;uniform float time;${noise}
    void main(){vec3 d=normalize(dir);vec2 p=vec2(atan(d.x,-d.z),d.y)*vec2(3.65,8.4);
      p.x+=time*.004;float cloud=n(p)*.54+n(p*2.07)*.26+n(p*4.09)*.14+n(p*8.17)*.06;
      float up=smoothstep(-.08,.40,d.y);
      vec3 c=mix(vec3(.037,.052,.073),vec3(.015,.024,.038),up);
      // Broad, stretched cloud veils break the flat sky without changing its hue.
      vec2 veilUV=p*vec2(.63,1.75)+vec2(time*.0015,0.);
      veilUV.y+=.24*n(veilUV*.65+2.3);
      float veil=n(veilUV)*.70+n(veilUV*2.03+5.7)*.30;
      float vapor=smoothstep(.28,.72,veil)-.46;
      c+=(cloud-.5)*vec3(.007,.009,.011);
      c+=vapor*vec3(.006,.007,.0085)*smoothstep(-.10,.14,d.y);
      // A broad blue-gray atmospheric veil lifts the gloom gently, without
      // introducing bright cloud shapes or changing the established palette.
      float aerial=exp(-pow(max(d.y,0.)/.55,2.))*(.55+.45*n(p*.37+7.2));
      c=mix(c,vec3(.054,.067,.084),.055+.13*aerial);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  }));
  // Draw after opaque surfaces, before transparency. Depth rejection avoids
  // shading clouds hidden behind the sea and island, including in reflections.
  // Far-plane depth keeps even the most distant water in front of the sky.
  sky.renderOrder=1000;scene.add(sky);

  const random=seeded(167);
  // Far shorelines are closed ridges, with slopes and a submerged base.
  for(const [z,amplitude,tone,phase] of [[-340,8,'#394653',2.8],[-248,4.0,'#34434e',.6]]) {
    const verts=[];let prev;
    const face=(a,b,c)=>verts.push(...a,...b,...c);
    const quad=(a,b,c,d)=>{face(a,b,c);face(a,c,d);};
    for(let i=0;i<108;i++){
      const x=(i-54)*5.2;
      const peaks=.23+.34*Math.sin(x*.039+phase)+.16*Math.sin(x*.077-2*phase)+.11*Math.sin(x*.126+phase)+.07*random();
      const ring=[[x,-4,z+14],[x,Math.max(-.5,amplitude*peaks),z],[x,-4,z-21]];
      if(prev){
        quad(prev[0],ring[0],ring[1],prev[1]);
        quad(prev[1],ring[1],ring[2],prev[2]);
        quad(prev[2],ring[2],ring[0],prev[0]);
      }else face(...ring);
      if(i===107)face(ring[2],ring[1],ring[0]);
      prev=ring;
    }
    const ridge=new T.Mesh(triangles(verts),new T.MeshBasicMaterial({color:tone,side:T.DoubleSide}));
    ridge.name='Closed distant coastal ridge';scene.add(ridge);
  }
  // Mist is integrated through volumes, so it has depth during the camera arc.
  for(const [x,y,z,w,h,d,phase,opacity,coastal=0] of [
    [-17,15,-157,236,47,24,.9,.53],[39,18,-143,156,54,19,4.3,.45],
    [-43,4.5,-133,92,13,15,7.3,.18],
    [-85,1.2,-146,110,3.0,18,5.2,.15],[72,1.0,-138,105,2.4,15,9.2,.16],
    // Narrow sea-smoke banks occupy the middle gap in front of the cliffs.
    // Depth integration stops each ray at the opaque foreground architecture.
    [-64,1.35,-139,142,7.0,30,2.7,.41,1],
    [-17,1.35,-114,91,6.0,10,6.4,.61,1],
    [35,1.70,-111.5,86,6.4,7,10.8,.56,1],
    // Unequal, low-density pockets clear the roof and dissolve into the cliff.
    [16,18.9,-125.8,25,10.8,4.0,14.4,.16],
    [34,18.1,-126.4,29,8.4,4.6,19.2,.11],
    [48,21.3,-127.0,23,13.2,4.0,23.1,.13],
    // Low sea mist settles into the right shoreline; only a faint, separate
    // veil rises behind the shed. Foreground surfaces occlude both in depth.
    [53,1.5,-104.5,33,5.0,7.0,27.7,.46,1],
    [68,1.35,-106,26,4.8,6.0,31.3,.34,1],
    [49,7.0,-106.7,27,10.0,4.2,35.2,.13]]){
    const material=new T.ShaderMaterial({
      side:T.BackSide,transparent:true,depthWrite:false,depthTest:false,
      // Bank types never change: let the shader discard unused density work,
      // while keeping the same eight samples and the exact authored formula.
      defines:{COASTAL:coastal.toFixed(1),BILLOW:phase>13&&!coastal?'1.0':'0.0'},
      uniforms:{time,sceneDepth:depth,viewport,inverseProjection,cameraWorld,worldToVolume:{value:new T.Matrix4()},phase:{value:phase},opacity:{value:opacity},eye:{value:new T.Vector3()}},
      vertexShader:`varying vec3 localPosition;void main(){localPosition=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 localPosition;uniform vec3 eye;uniform float time,phase,opacity;
      const float coastal=COASTAL,billow=BILLOW;
      uniform sampler2D sceneDepth;uniform vec2 viewport;
      uniform mat4 inverseProjection,cameraWorld,worldToVolume;${noise}
      void main(){
        vec3 direction=normalize(localPosition-eye);
        vec3 safe=mix(vec3(-1.),vec3(1.),step(vec3(0.),direction))*max(abs(direction),vec3(.00001));
        vec3 a=(-.5-eye)/safe,b=(.5-eye)/safe,lo=min(a,b),hi=max(a,b);
        float start=max(max(lo.x,lo.y),max(lo.z,0.)),end=min(min(hi.x,hi.y),hi.z);
        vec2 screen=gl_FragCoord.xy/viewport;
        float opaqueDepth=texture2D(sceneDepth,screen).x;
        vec4 viewPoint=inverseProjection*vec4(screen*2.-1.,opaqueDepth*2.-1.,1.);
        viewPoint/=viewPoint.w;
        vec3 hit=(worldToVolume*cameraWorld*viewPoint).xyz;
        end=min(end,dot(hit-eye,direction));
        if(end<=start)discard;
        float ds=max(0.,end-start)/8.,density=0.;
        for(int i=0;i<8;i++){
          vec3 q=eye+direction*(start+(float(i)+.5)*ds);
          vec2 p=(q.xz+.5)*vec2(6.2,2.4)+vec2(phase-time*.024,phase+time*.006);
          float cloud=n(p)*.62+n(p*2.12)*.28+n(p*4.38)*.10;
          float curl=n(p*.57+vec2(q.y*2.3,time*.016));
          float center=-.11+mix(mix(.13,.24,coastal),.60,billow)*(curl-.5);
          float thickness=mix(4.8,3.1+2.4*n(p*.75+3.7),billow);
          thickness=mix(thickness,2.9+2.3*n(p*.68+8.1),coastal);
          float vertical=exp(-pow((q.y-center)*thickness,2.));
          // Coastal mist is densest at sea level and dissolves upward, rather
          // than forming a detached cloud with a bright floating lower edge.
          float seaFade=exp(-pow(max(0.,q.y+.16-(curl-.5)*.15)*4.2,1.35));
          vertical=mix(vertical,seaFade,coastal);
          float pocket=mix(1.,smoothstep(.30,.69,n(p*.63+q.y*1.8)),billow);
          vec3 edge=1.-smoothstep(vec3(.32),vec3(.5),abs(q));
          float wisps=smoothstep(.20,.76,cloud);
          wisps=mix(wisps,.06+.94*wisps,coastal);
          density+=vertical*pocket*edge.x*edge.y*edge.z*wisps*ds;
        }
        vec3 mistColor=mix(vec3(.052,.068,.085),vec3(.059,.075,.096),coastal);
        gl_FragColor=vec4(mistColor,1.-exp(-density*opacity*3.1));
        #include <colorspace_fragment>
      }`
    });
    const mist=new T.Mesh(new T.BoxGeometry(1,1,1),material);
    mist.name='Three-dimensional drifting fog bank';mist.position.set(x,y,z);mist.scale.set(w,h,d);
    // The banks drift in their shader; their bounding volumes stay fixed.
    mist.updateMatrixWorld(true);mist.matrixAutoUpdate=false;
    material.uniforms.worldToVolume.value.copy(mist.matrixWorld).invert();
    mist.onBeforeRender=(renderer,scene,camera)=>{
      material.uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld)
        .applyMatrix4(material.uniforms.worldToVolume.value);
    };
    mistScene.add(mist);
  }
  scene.add(new T.HemisphereLight('#9db2c1','#29323b',.24));
  const moon=new T.DirectionalLight('#a5b4be',.50);
  moon.position.set(-46,32,-65);scene.add(moon);
  return time;
}
