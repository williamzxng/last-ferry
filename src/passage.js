import * as T from 'three';
import { atmosphere } from './atmosphere.js';
import { island } from './island.js';
import { ferry, ferryDimensions } from './boat.js';
import { sea, swellHeight } from './sea.js';
import { wake } from './wake.js';
import { film } from './film.js';
import { plate,onWater } from './staging.js';
import { easeCamera,clampZoom,defaultZoom,lookResponse,touchReleaseResponse } from './camera-motion.js';

export const duration=20;
export const fadeInEnd=.72,fadeOutStart=19.18,fadeOutEnd=19.94;
export const speed=.52;
const offshoreOffset=8;
const courseAngle=T.MathUtils.degToRad(36);
const drift=speed*Math.sin(courseAngle),advance=speed*Math.cos(courseAngle);
const heroTime=2.8,heroBoat=onWater(425,591);
const startX=heroBoat.x-drift*heroTime,startZ=heroBoat.z+advance*heroTime+offshoreOffset;

export async function createPassage(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
  renderer.setClearColor('#273440');
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.25,850);
  camera.layers.enable(1);
  const sky=atmosphere(scene),boat=ferry(scene),trail=wake(scene,boat.scale.x,ferryDimensions.stern);
  const harbor=new T.Group();harbor.name='Expanded island and ferry terminal';
  harbor.scale.setScalar(1.12);
  harbor.position.set(-4.84,0,12.84); // Scale about the shoreline, keeping its depth.
  scene.add(harbor);
  const port=island(harbor),water=sea(scene);
  harbor.updateMatrixWorld(true);
  // Preserve each pool of light when enlarging its modeled surroundings.
  const lightScale=new T.Vector3();
  harbor.traverse(light=>{
    if(!light.isPointLight&&!light.isSpotLight)return;
    const scale=light.getWorldScale(lightScale).x;
    light.intensity*=scale*scale;
    light.distance*=scale;
  });
  water.material.uniforms.quayPosition.value.copy(harbor.localToWorld(new T.Vector3(30.4,0,-102.2)));
  port.reflectionLights.forEach((lamp,i)=>lamp.getWorldPosition(water.material.uniforms.dockLights.value[i]));
  const optics=film(renderer,scene,camera,sky.mist);
  let lateral=0,lateralSpeed=0,follow=0,heading=Math.PI/2-courseAngle;
  let lensOffset=0,horizontalOffset=0,portrait=0;
  let previousWidth=0,previousHeight=0,previousRatio=0;
  const orbit={value:0,velocity:0},elevation={value:0,velocity:0},lens={value:defaultZoom,velocity:0};
  const pivot=new T.Vector3(),liftPivot=new T.Vector3(),up=new T.Vector3(0,1,0),right=new T.Vector3();
  function projection(){
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9]=lensOffset;
    camera.projectionMatrix.elements[8]=horizontalOffset;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  function reset(){
    lateral=0;lateralSpeed=0;follow=0;heading=Math.PI/2-courseAngle;
    trail.reset(startX,startZ,heading,speed);
  }
  function resize(width,height,ratio) {
    if(width===previousWidth&&height===previousHeight&&ratio===previousRatio)return;
    previousWidth=width;previousHeight=height;previousRatio=ratio;
    const aspect=width/height;
    const narrow=T.MathUtils.smoothstep(1.25-aspect,0,.85);
    portrait=T.MathUtils.smoothstep(.95-aspect,0,.45);
    const aperture=plate.width-252*narrow-100*portrait;
    const lowPower=matchMedia('(pointer: coarse)').matches||Math.min(width,height)<650;
    // Retain native phone detail: the old 1.5x cap undersampled 3x displays.
    // Bound total pixels rather than halving every mobile silhouette's resolution.
    const pixelBudget=lowPower?3000000:4200000;
    const renderRatio=Math.min(ratio,lowPower?3:2,Math.sqrt(pixelBudget/(width*height)));
    renderer.setPixelRatio(renderRatio);renderer.setSize(width,height,false);
    horizontalOffset=2*34*portrait/aperture;
    const focal=width*plate.focal/aperture;
    camera.aspect=aspect;
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(height/(2*focal)));
    lensOffset=2*(plate.horizon+20-plate.height/2)*width/(aperture*height);
    projection();
    optics.resize(canvas.width,canvas.height);
    const rw=Math.min(lowPower?1024:1536,canvas.width);
    water.getRenderTarget().setSize(rw,Math.min(lowPower?1536:1120,Math.round(rw/aspect)));
  }
  function frame(t,dt,helm,look=0,zoom=defaultZoom,cameraDt=dt,lift=0,lightTime=t,touchReturning=false) {
    lateralSpeed=T.MathUtils.damp(lateralSpeed,helm*.30,1.65,dt);
    const next=lateral+lateralSpeed*dt;lateral=T.MathUtils.clamp(next,-3.0,3.0);
    if(lateral!==next)lateralSpeed=0;
    heading=T.MathUtils.damp(heading,Math.atan2(advance,drift+lateralSpeed),2.0,dt);
    const x=startX+drift*t+lateral,z=startZ-advance*t;
    // Sample the same water under the bow, stern and sides, then add slow inertial rocking.
    const c=Math.cos(heading),s=Math.sin(heading),motion=lightTime;
    const bow=swellHeight(x+3*c,z-3*s,t),stern=swellHeight(x-3*c,z+3*s,t);
    const portHeight=swellHeight(x-s,z-c,t),starboard=swellHeight(x+s,z+c,t);
    const heave=.037*Math.sin(motion*.88+.4)+.014*Math.sin(motion*1.49);
    boat.position.set(x,(bow+stern+portHeight+starboard)*.25-.046+heave,z);
    const roll=Math.atan2(portHeight-starboard,2)+.022*Math.sin(motion*.76+.6)+.006*Math.sin(motion*1.43);
    const boatPitch=Math.atan2(bow-stern,6)+.014*Math.sin(motion*.94-1.1);
    boat.rotation.set(roll+lateralSpeed*.026,heading,boatPitch,'YXZ');
    trail.update(x,z,heading,t,dt);
    const uniforms=water.material.uniforms;
    uniforms.time.value=t;
    uniforms.boatPosition.value.copy(boat.position);
    boat.updateMatrixWorld(true);
    uniforms.lanternPosition.value.fromArray(ferryDimensions.lantern);
    boat.localToWorld(uniforms.lanternPosition.value);
    uniforms.cabinPosition.value.fromArray(ferryDimensions.cabin);
    boat.localToWorld(uniforms.cabinPosition.value);
    sky.value=lightTime;port.update(t,lightTime);
    follow=T.MathUtils.damp(follow,lateral,.65,dt);
    // The boat-to-eye bearing and the reverse course differ by 45 degrees on the hero mark.
    camera.position.set(drift*(t-heroTime)+follow*.67,plate.eye-.65+.024*Math.sin((t-heroTime)*.6),-advance*(t-heroTime)+offshoreOffset);
    const desiredOrbit=T.MathUtils.clamp(look*T.MathUtils.degToRad(12),-Math.PI/12,Math.PI/12);
    const response=touchReturning?touchReleaseResponse:lookResponse;
    const orbitAngle=easeCamera(orbit,desiredOrbit,response,cameraDt);
    const magnification=Math.exp(easeCamera(lens,clampZoom(zoom),4.8,cameraDt));
    if(Math.abs(camera.zoom-magnification)>.00001){camera.zoom=magnification;projection();}
    const arc=T.MathUtils.degToRad(2.1)*Math.sin((t-heroTime)*.15);
    const arcLimit=Math.PI/12/Math.max(1,magnification*magnification)*(1-portrait*.50);
    const angle=T.MathUtils.clamp(orbitAngle+arc,-arcLimit,arcLimit);
    const desiredElevation=T.MathUtils.clamp(lift*T.MathUtils.degToRad(4.5),T.MathUtils.degToRad(-3.5),T.MathUtils.degToRad(4.5))/Math.max(1,magnification);
    const pitch=easeCamera(elevation,desiredElevation,response,cameraDt);
    pivot.set(x*.35,plate.eye-.65,z-30);
    right.set(Math.cos(angle),0,-Math.sin(angle));
    camera.position.sub(pivot).applyAxisAngle(up,angle).add(pivot);
    // Elevate around the ferry itself so it remains in frame while roofs and
    // water reveal genuine parallax against the farther island.
    liftPivot.set(x,1.3,z);
    camera.position.sub(liftPivot).applyAxisAngle(right,-pitch).add(liftPivot);
    camera.position.y=Math.max(1.8,camera.position.y);
    camera.rotation.set(-pitch,angle-follow*.0017,0,'YXZ');
    optics.render();
    return T.MathUtils.smoothstep(t,0,fadeInEnd)*(1-T.MathUtils.smoothstep(t,fadeOutStart,fadeOutEnd));
  }
  reset();return {frame,resize,reset};
}
