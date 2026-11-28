import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const noise = `
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float facets(vec2 p){
    vec2 i=floor(p),f=fract(p);
    float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+1.);
    return f.x+f.y<1. ? a+(b-a)*f.x+(c-a)*f.y : d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);
  }
  float noise2(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
`;
const waves = [[.031,.15,.40,.26],[.018,-.26,.19,-.19],[.008,.52,.91,.35]];
export const waterLevel=.32;
export function swellHeight(x,z,time) {
  let height=waterLevel;
  for(const [amplitude,kx,kz,speed] of waves) height+=amplitude*Math.sin(kx*x+kz*z-speed*time);
  return height;
}
const waveCode=waves.map(([a,kx,kz,s])=>`${a}*sin(dot(p,vec2(${kx},${kz}))-(${s})*time)`).join('+');

export function sea(scene) {
  const geometry=new T.PlaneGeometry(2,2,150,128);
  // The custom water shader only consumes positions; keep the full wave mesh.
  geometry.deleteAttribute('normal');geometry.deleteAttribute('uv');
  const positions=geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i);
    positions.setXYZ(i,x*60+510*x**7,y*65+520*y**7-26,0);
  }
  geometry.computeBoundingSphere();
  const shader={
    uniforms:{
      color:{value:new T.Color('#172630')},tDiffuse:{value:null},
      textureMatrix:{value:new T.Matrix4()},time:{value:0},
      quayPosition:{value:new T.Vector3(27.8,0,-102.2)},
      boatPosition:{value:new T.Vector3()},
      dockLights:{value:[new T.Vector3(),new T.Vector3()]},
      lanternPosition:{value:new T.Vector3()},
      cabinPosition:{value:new T.Vector3()}
    },
    vertexShader:`
      uniform mat4 textureMatrix;uniform float time;
      varying vec4 reflection;varying vec3 world;
      float heightAt(vec2 p){return ${waveCode};}
      void main(){
        vec3 displaced=position;
        displaced.z=heightAt(vec2(position.x,-position.y));
        world=(modelMatrix*vec4(displaced,1.)).xyz;
        reflection=textureMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform sampler2D tDiffuse;uniform float time;uniform mat4 textureMatrix;
      uniform vec3 boatPosition,quayPosition,dockLights[2],lanternPosition,cabinPosition;
      varying vec4 reflection;varying vec3 world;
      ${noise}
      // Authored glints from real 3D lamps. These stretch their very small reflected
      // bulbs into the same broken strokes as the live scene, anchored on the water.
      float lampPool(vec3 source,float width,float reach,float pigment){
        vec2 toward=normalize(cameraPosition.xz-source.xz);
        vec2 delta=world.xz-source.xz;
        float along=dot(delta,toward),across=dot(delta,vec2(-toward.y,toward.x));
        float ragged=(pigment-.5)*width*.8;
        float shape=1.-smoothstep(width*.25,width*(1.+.012*max(along,0.)),abs(across+ragged));
        return shape*smoothstep(-.5,.5,along)*(1.-smoothstep(reach*.18,reach,along));
      }
      float paintedPool(vec3 source,float baseWidth,float reach,float pigment){
        vec2 toEye=cameraPosition.xz-source.xz;
        float distance=length(toEye);
        vec2 toward=toEye/distance,delta=world.xz-source.xz;
        float along=dot(delta,toward),across=dot(delta,vec2(-toward.y,toward.x));
        float width=baseWidth*max(.14,1.-along/distance);
        float edge=abs(across+(pigment-.5)*width*.18)/width;
        float fringe=facets(world.xz*vec2(2.4,1.4)+vec2(time*.008,-time*.027));
        float raggedEdge=(fringe-.5)*.72;
        return (1.-smoothstep(.75+raggedEdge,1.01+raggedEdge,edge))*smoothstep(-.7,.8,along)
          *(1.-smoothstep(reach*.26,reach,along));
      }
      void main(){
        vec2 p=world.xz;
        float swell=noise2(p*vec2(.13,.22)+vec2(time*.028,-time*.039));
        float ripples=noise2(p*vec2(.38,.42)+vec2(time*.024,-time*.065)+swell*.35);
        float distanceToEye=length(cameraPosition-world);
        // Uneven horizontal strokes, each broken in two dimensions, rather than
        // either continuous stripes or large round blobs. All coordinates follow the water.
        vec2 brush=p*vec2(.48,2.7)+vec2(time*.014,-time*.065);
        brush+=vec2(noise2(p*vec2(.15,.7)+4.3)*.42,noise2(p*vec2(.08,.5)-7.1)*.20);
        float pigment=facets(brush);
        float ridge=facets(brush*vec2(.67,.81)+vec2(4.7,9.2));
        float slope=(pigment-.5)*.78+(ridge-.5)*.22;
        vec2 uv=reflection.xy/reflection.w;
        // Keep the reflection attached to its shoreline. A mild waterline-relative
        // spread softens the tall mirror image without pulling it into the foreground.
        vec4 quayAnchor=textureMatrix*vec4(quayPosition.x,-quayPosition.z,0.,1.);
        vec4 ferryAnchor=textureMatrix*vec4(boatPosition.x,-boatPosition.z,0.,1.);
        float nearFerry=1.-smoothstep(4.,11.,abs(p.x-boatPosition.x));
        float anchor=mix(quayAnchor.y/quayAnchor.w,ferryAnchor.y/ferryAnchor.w,nearFerry);
        uv.y=anchor+(uv.y-anchor)*mix(.47,.53,nearFerry)-mix(.049,.016,nearFerry);
        uv+=vec2(((pigment-.5)*.011+(swell-.5)*.003)*mix(1.,.62,nearFerry),slope*.0028);
        vec3 a=texture2D(tDiffuse,clamp(uv,.001,.999)).rgb;
        vec3 b=texture2D(tDiffuse,clamp(uv+vec2(.0025,.002),.001,.999)).rgb;
        vec3 c=texture2D(tDiffuse,clamp(uv-vec2(.0025,.002),.001,.999)).rgb;
        // Median filtering merges slender frame reflections into blocks of colour
        // without blurring the silhouette of each painted water facet.
        vec3 reflected=max(min(a,b),min(max(a,b),c));
        float fresnel=.02+.98*pow(1.-clamp(normalize(cameraPosition-world).y,0.,1.),5.);
        float warm=smoothstep(.018,.15,reflected.r-reflected.b);
        // Compress overbright lamps into the limited copper palette of the painting.
        reflected=mix(reflected,reflected/max(1.,reflected.r),warm);
        reflected*=mix(vec3(1.),vec3(1.08,.80,.72),warm);
        float roomColumn=1.-smoothstep(.040,.105,abs(uv.x-quayAnchor.x/quayAnchor.w));
        reflected*=mix(1.,.36+.64*roomColumn,warm*(1.-nearFerry));
        // Joined pigment shapes carry the reflection; fine noise only chips their
        // edges. Both scales live on the moving 3D water, not on the screen.
        vec2 dab=p*vec2(.44,.82)+vec2(time*.010,-time*.023);
        dab+=vec2(noise2(p*vec2(.12,.35)+2.7)*.33,noise2(p*vec2(.09,.22)-3.4)*.19);
        float ink=noise2(dab)*.86+noise2(dab*vec2(3.4,1.5)+4.7)*.14;
        float chips=facets(p*vec2(4.3,1.9)+vec2(-3.1,7.6)-time*.025);
        float nicks=noise2(p*vec2(1.4,.90)+vec2(8.2,-4.7)-time*.016);
        float edgeBand=1.-smoothstep(.045,.16,abs(ink-.475));
        float brokenInk=ink+((chips-.5)*.42+(nicks-.5)*.25)*edgeBand;
        float aa=max(fwidth(brokenInk),.008);
        float coverage=smoothstep(.475-aa*.65,.475+aa*.65,brokenInk);
        coverage*=mix(.82,1.,smoothstep(.25,.53,chips));
        float tears=smoothstep(.67,.81,noise2(p*vec2(.85,.33)+vec2(2.1,time*.012)));
        coverage*=1.-tears*edgeBand*.80;
        float flecks=smoothstep(.75,.88,chips)*(1.-smoothstep(.06,.15,abs(ink-.475)))*.18;
        coverage=max(coverage,flecks);
        // Small lamps retain shorter dabs inside their grouped light trails.
        vec2 glintDab=p*vec2(.65,1.45)+vec2(time*.013,-time*.045);
        glintDab.y+=noise2(p*vec2(.11,.4))*.22;
        float glintInk=noise2(glintDab)*.82+noise2(glintDab*vec2(2.8,1.5)+3.6)*.18;
        glintInk+=(chips-.5)*.16*(1.-smoothstep(.05,.20,abs(glintInk-.48)));
        float glintAA=max(fwidth(glintInk),.008);
        float glintCoverage=smoothstep(.48-glintAA*.65,.48+glintAA*.65,glintInk);
        glintCoverage=mix(coverage,glintCoverage,.78);
        float deepSwell=noise2(p*vec2(.028,.065)+vec2(time*.007,-time*.012));
        vec3 base=mix(vec3(.008,.015,.022),vec3(.021,.031,.043),deepSwell*.55+swell*.23+ripples*.10);
        float foreground=1.-smoothstep(0.,.21,anchor-uv.y);
        vec3 color=mix(base,reflected,mix(.025,.28,warm)*(.57+.43*fresnel)*mix(.35,1.,foreground));
        color=mix(color,base,warm*(1.-coverage)*.94);
        // Glazing paints one broad copper column, while the live reflection keeps
        // changing with the actual room, view and waves underneath it.
        float window=paintedPool(quayPosition,5.6,86.,pigment)*coverage;
        color=mix(color,mix(vec3(.46,.095,.035),vec3(.84,.225,.075),clamp(ink*.80+.14,0.,1.)),window*.86);
        float cabin=paintedPool(cabinPosition,.78,22.,pigment)*glintCoverage;
        color=mix(color,vec3(.91,.260,.065),cabin*.88);
        float light=lampPool(dockLights[0],.72,76.,pigment)*.95+lampPool(dockLights[1],.76,78.,pigment)*1.03;
        light+=lampPool(lanternPosition,.38,15.,pigment)*.55;
        color=mix(color,vec3(.88,.265,.063),clamp(light*glintCoverage,0.,.88));
        float lampGold=lampPool(dockLights[0],.23,65.,pigment)+lampPool(dockLights[1],.25,67.,pigment);
        color=mix(color,vec3(1.04,.52,.14),clamp(lampGold*glintCoverage*.50,0.,.44));
        float crest=smoothstep(.72,.84,ripples)*smoothstep(.44,.76,swell);
        color+=vec3(.0012,.0020,.0031)*crest;
        float calmStroke=smoothstep(.66,.83,noise2(p*vec2(.12,2.1)+vec2(0.,-time*.05)));
        color+=vec3(.0014,.0020,.0026)*calmStroke*(1.-warm*.8);
        float seaMist=smoothstep(83.,270.,distanceToEye);
        float mistDrift=.74+.26*noise2(p*vec2(.018,.11)+vec2(time*.009,1.3));
        color=mix(color,vec3(.052,.068,.085),seaMist*mistDrift);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  };
  const water=new Reflector(geometry,{shader,clipBias:.002,multisample:0,textureWidth:1024,textureHeight:512});
  water.name='Animated 3D water with planar scene reflections';
  water.rotation.x=-Math.PI/2;
  water.position.y=waterLevel;
  scene.add(water);
  return water;
}
