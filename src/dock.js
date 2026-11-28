import * as T from 'three';
import {Model,triangles,halo} from './model.js';
import {paintedLight,lightHaze} from './light-paint.js';

// Timber pier set out in plan, with visible depth, framing and open-riser stairs.
export function landing(model,scene,beam){
  const lamps=[];
  const rails=new Model();
  // The terminal's solid promenade reaches left to meet a shorter timber landing.
  const quay=new Model();
  const outline=[[7.8,-97.9],[41,-96.2],[43,-104],[36,-116],[9,-111],[-2.5,-105],[-2.5,-100.6],[3,-101.7],[7.8,-100.2]];
  const top=outline.map(([x,z])=>[x,3.64,z]);
  const faces=T.ShapeUtils.triangulateShape(outline.map(([x,z])=>new T.Vector2(x,z)),[]);
  quay.add(triangles(faces.flatMap(face=>face.flatMap(i=>top[i]))),'#80644d',[0,0,0],undefined,undefined,true);
  for(let i=0;i<top.length;i++){
    const p=top[i],q=top[(i+1)%top.length];
    quay.add(triangles([...p,p[0],-.7,p[2],q[0],-.7,q[2],...p,q[0],-.7,q[2],...q]),'#202d35',[0,0,0],undefined,undefined,true);
    quay.rod(p,q,.065,'#805034');
  }
  const stonework=quay.finish(scene);stonework.name='Extended solid terminal promenade and blue-gray tidal face';
  for(const mesh of stonework.children){
    mesh.material=paintedLight(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),'tidal-quay-bounce',`
      float foot=smoothstep(-.5,2.5,p.y);
      outgoingLight*=.87+.13*foot;
      float houseBase=smoothstep(9.,18.,p.x)*(1.-smoothstep(3.3,3.64,p.y))*max(n.z,0.);
      outgoingLight*=1.-.28*houseBase;
      float bounce=exp(-pow((p.x-18.)/15.,2.))*max(n.z,0.)*foot;
      outgoingLight+=vec3(.008,.005,.002)*bounce*(1.-.55*houseBase);
    `);
    mesh.castShadow=true;
  }

  const wall=new Model();
  function wallSection(a,b,frontColor='#bc7045',topY=4.98){
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),nx=-dz/length,nz=dx/length;
    const point=(p,y,w)=>[p[0]+nx*w,y,p[1]+nz*w];
    const quad=(a,b,c,d,color)=>wall.add(triangles([...a,...b,...c,...a,...c,...d]),color,[0,0,0],undefined,undefined,true);
    const af=point(a,3.64,.48),bf=point(b,3.64,.48),ab=point(a,3.64,-.48),bb=point(b,3.64,-.48);
    const at=point(a,topY,.29),bt=point(b,topY,.29),ar=point(a,topY,-.29),br=point(b,topY,-.29);
    quad(af,bf,bt,at,frontColor);quad(bb,ab,ar,br,'#6f402b');
    quad(ab,af,at,ar,'#82482c');quad(bf,bb,br,bt,'#9e522e');
    quad(at,bt,br,ar,'#cd8245');quad(ab,bb,bf,af,'#61402c');
    const ca=point(a,topY+.12,.40),cb=point(b,topY+.12,.40),cc=point(b,topY+.12,-.40),cd=point(a,topY+.12,-.40);
    quad(ca,cb,cc,cd,'#dfa05a');
    quad(point(a,topY,.40),point(b,topY,.40),cb,ca,'#a76235');
    quad(point(b,topY,-.40),point(a,topY,-.40),cd,cc,'#80502f');
    quad(point(a,topY,-.40),point(a,topY,.40),ca,cd,'#a36c3e');
    quad(point(b,topY,.40),point(b,topY,-.40),cc,cb,'#a36c3e');
    // The orange coping belongs to the raised walkway. Its underwater support
    // shares the quay's stone tone instead of reading as a freestanding orange box.
    const al=point(a,2.75,.53),bl=point(b,2.75,.53);
    quad(al,bl,bf,af,frontColor);
    quad(point(a,.10,.66),point(b,.10,.66),bl,al,'#26353d');
    quad(point(b,.10,-.50),point(a,.10,-.50),ab,bb,'#342f29');
    quad(point(a,.10,-.50),point(a,.10,.66),af,ab,'#49382c');
    quad(point(b,.10,.66),point(b,.10,-.50),bb,bf,'#49382c');
  }
  // A solid, lit landing wall joins the porch parapet, behind the stair landing.
  // Its golden coping and orange face are actual masonry, including the return.
  wallSection([6.0,-104.7],[15.5,-106.8],'#ce743f',5.65);
  wallSection([6.0,-107.0],[6.0,-104.7],'#a85731',5.65);
  wallSection([15.5,-106.8],[19.5,-106.9],'#bd683b');
  wallSection([19.5,-106.9],[22.6,-104.4],'#bd683b');
  // Short masonry piers and projecting caps make the lit wall read as a built
  // part of the quay. Their returns remain visible as the camera moves.
  for(const [x,z] of [[6.16,-104.22],[14.05,-105.96]]){
    wall.box(x,4.65,z,.45,2.02,.40,'#b9663b',[0,.217,0],true);
    wall.box(x,5.70,z,.60,.15,.58,'#d79151',[0,.217,0],true);
  }
  const masonry=wall.finish(scene);masonry.name='Angled quay parapet with sloped faces and deep stone coping';
  for(const mesh of masonry.children){
    mesh.material=paintedLight(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),'angled-quay-light-v2',`
      float front=max(n.z,0.);
      outgoingLight*=.96+.04*front;
      float landing=1.-smoothstep(11.5,17.5,p.x);
      float gold=exp(-pow((p.x-10.5)/5.8,2.))*smoothstep(3.5,4.9,p.y);
      outgoingLight+=vec3(.045,.012,.003)*front;
      outgoingLight+=vec3(.105,.035,.006)*gold*front*landing;
      float upper=smoothstep(3.5,3.8,p.y);
      float facing=.72+.28*max(dot(n,normalize(vec3(-.35,.75,.6))),0.);
      float foot=1.-smoothstep(3.64,4.55,p.y);
      float coping=exp(-pow((p.y-5.53)/.11,2.))*landing*front;
      float variation=.97+.03*sin(p.x*1.7+p.y*.7)*sin(p.y*2.6-p.x*.38);
      outgoingLight*=mix(1.,facing*(1.-.18*foot)*variation,upper);
      outgoingLight*=1.-.25*coping;
    `);
    mesh.castShadow=true;
  }
  model.cylinder(16.6,3.85,-107.3,.13,.18,.42,'#5a4b34',7);

  const start=new T.Vector2(-8.2,-88.8),end=new T.Vector2(2.5,-93.0);
  const direction=end.clone().sub(start),length=direction.length();direction.normalize();
  const across=new T.Vector2(-direction.y,direction.x);
  const yaw=Math.atan2(direction.x,direction.y),deck=1.55,width=3.15;
  function at(s,side=0,y=deck){
    return [start.x+direction.x*s+across.x*side,y,start.y+direction.y*s+across.y*side];
  }
  const boards=Math.ceil(length/.31);
  for(let i=0;i<boards;i++){
    const s=(i+.5)*length/boards,[x,y,z]=at(s);
    const grain=.90+.10*Math.sin(i*2.37);
    const tint=new T.Color('#9a704f').multiplyScalar(grain);
    model.box(x,y-.09,z,width,.18,length/boards-.016,tint,[0,yaw,0],true);
    if(i%3===0){
      const q=at(s,.17,.035+deck);
      model.box(q[0],q[1],q[2],1.15,.009,.012,'#5c4c3d',[0,yaw,0],true);
    }
  }
  for(const side of [-1.17,1.17]){
    const p=at(length/2,side,1.18);
    model.box(p[0],p[1],p[2],.22,.42,length+.22,'#293d48',[0,yaw,0],true);
  }
  for(const side of [-1.69,1.69]){
    let previous;
    const bays=Math.ceil(length/2.8);
    for(let i=0;i<=bays;i++){
      const s=i*length/bays,p=at(s,side),cap=2.45+(i%2)*.05;
      model.cylinder(p[0],(cap-1.25)/2,p[2],.17,.23,cap+1.25,'#283a45',8);
      model.cylinder(p[0],cap+.035,p[2],.205,.205,.07,'#c58c55',8,true);
      model.box(p[0]+.13,1.45,p[2]+.10,.105,1.75,.09,'#bf8554',undefined,true);
      const cross=at(s,0,1.09);
      model.box(cross[0],cross[1],cross[2],3.62,.27,.24,'#2a3e47',[0,yaw,0],true);
      if(previous){
        model.rod([previous[0],.22,previous[2]],[p[0],1.25,p[2]],.075,'#30434a',4);
        if(i===2||i===5)model.rod([previous[0],1.25,previous[2]],[p[0],.22,p[2]],.075,'#293d48',4);
      }
      previous=p;
    }
  }
  // A short open-riser stair flight climbs from the timber deck onto the quay.
  const stairStart=new T.Vector2(end.x,end.y),stairEnd=new T.Vector2(8.9,-99.6);
  const stairDir=stairEnd.clone().sub(stairStart),run=stairDir.length();stairDir.normalize();
  const stairAcross=new T.Vector2(-stairDir.y,stairDir.x),angle=Math.atan2(stairDir.x,stairDir.y);
  const steps=7,rise=(3.64-deck)/steps;
  for(let i=0;i<steps;i++){
    const d=(i+.5)*run/steps,x=stairStart.x+stairDir.x*d,z=stairStart.y+stairDir.y*d;
    const y=deck+(i+1)*rise;
    model.box(x,y-.095,z,3.05,.19,run/steps+.07,'#b98050',[0,angle,0],true);
    model.box(x-stairDir.x*.30,y+.012,z-stairDir.y*.30,3.08,.025,.07,'#e2a766',[0,angle,0],true);
  }
  for(const side of [-1.15,1.15]){
    model.rod([stairStart.x+stairAcross.x*side,deck-.30,stairStart.y+stairAcross.y*side],
      [stairEnd.x+stairAcross.x*side,3.36,stairEnd.y+stairAcross.y*side],.17,'#293d48',4);
  }
  // Simple handrails only at the stairs, leaving the landing open for mooring.
  for(const side of [-1.58,1.58]){
    for(const f of [0,.5,1]){
      const x=T.MathUtils.lerp(stairStart.x,stairEnd.x,f)+stairAcross.x*side;
      const z=T.MathUtils.lerp(stairStart.y,stairEnd.y,f)+stairAcross.y*side;
      const y=T.MathUtils.lerp(deck,3.64,f);
      rails.box(x,y+.48,z,.12,1.04,.12,'#1c2a30',undefined,true);
    }
    rails.rod([stairStart.x+stairAcross.x*side,deck+.98,stairStart.y+stairAcross.y*side],
      [stairEnd.x+stairAcross.x*side,4.62,stairEnd.y+stairAcross.y*side],.066,'#243138',6);
  }
  // Low rear railing gives the extended walkway depth while its front stays open.
  for(const x of [9.5,12.0,14.5,17.0])rails.box(x,4.15,-103.7,.12,1.02,.12,'#1c2a30',undefined,true);
  rails.rod([9.5,4.65,-103.7],[17.0,4.65,-103.7],.065,'#243138',6);
  const railing=rails.finish(scene);railing.name='Dark landing rails with narrow warm top edges';
  for(const mesh of railing.children){
    mesh.material=paintedLight(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),'dock-rail-dark-edges',`
      outgoingLight*=.72+.28*max(n.z,0.);
      outgoingLight=max(outgoingLight,vec3(.011,.021,.031));
      float edge=pow(max(dot(n,normalize(vec3(-.25,.95,.18))),0.),8.);
      outgoingLight+=vec3(.065,.027,.008)*edge;
    `);
    mesh.castShadow=true;
  }
  for(const s of [1.4,length-1.1]){
    const p=at(s,1.17,deck);
    model.cylinder(p[0],deck+.16,p[2],.15,.19,.32,'#293132',7);
    model.rod([p[0]-.25,deck+.26,p[2]],[p[0]+.25,deck+.26,p[2]],.075,'#72513a',6);
  }
  const ropeA=at(.0,-1.69,2.15),ropeB=at(2.8,-1.69,2.15);
  model.cable(ropeA,ropeB,.28,.028,'#625142',10);
  for(const [x,y,z,base] of [[-5.15,8.3,-90.3,deck],[9.0,8.9,-100.6,3.64]]){
    const p=new T.Vector3(x,y,z);
    model.cylinder(x+.52,(y+base)/2,z-.16,.055,.085,y-base+.62,'#795037',8);
    model.rod([x+.52,y+.55,z-.16],[x,y+.55,z],.043,'#92603c');
    model.cylinder(x,y+.23,z,.11,.38,.36,'#463629',12);
    const bulb=new T.Mesh(new T.SphereGeometry(.42,12,8),paintedLight(new T.MeshBasicMaterial({color:new T.Color('#ff963e').multiplyScalar(1.3)}),'dock-lamp-gold-core',`
      float core=1.-smoothstep(.08,.34,abs(p.y+.07));
      outgoingLight=mix(outgoingLight,vec3(1.10,.68,.26),core*.62);
    `));
    bulb.position.copy(p);bulb.scale.y=.46;scene.add(bulb);lamps.push(bulb);
    halo(scene,x,y,z,4.4,'#ff7d2d',.78).layers.set(1);
    halo(scene,x,y-.05,z,.75,'#ffe4a1',.32).layers.set(1);
    lightHaze(scene,[x,y-.5,z],[2.6,4.3,2.6],.22);
    const spill=beam(scene,p,10.5,4.8,.85);spill.rotation.z=.93;
    const light=new T.SpotLight('#ffa444',980,29,.94,.20,2);
    light.position.copy(p);light.target.position.set(x+.6,base,z+1.1);
    light.castShadow=true;light.shadow.mapSize.set(1024,1024);
    light.shadow.normalBias=.035;light.shadow.bias=-.0002;
    scene.add(light,light.target);
    const bounce=new T.PointLight('#ff8f46',31,11,2);
    bounce.position.set(x,base+2.2,z+.8);scene.add(bounce);
  }
  const platform=model.finish(scene);platform.name='Planked pier, timber framing and open stair flight';
  for(const mesh of platform.children){
    mesh.material=paintedLight(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:'#172a36'}),'dock-blue-shadow-bounce',`
      // Hold a blue-gray floor in the timber shadows while retaining warm caps.
      float timber=1.-smoothstep(3.65,4.4,p.y);
      float shade=1.-smoothstep(.018,.09,dot(outgoingLight,vec3(.2126,.7152,.0722)));
      outgoingLight=mix(outgoingLight,max(outgoingLight,vec3(.014,.026,.038)),timber*shade*.78);
      float landing=exp(-pow((p.x-5.8)/4.8,2.)-pow((p.z+96.5)/4.8,2.));
      float steps=smoothstep(1.3,1.6,p.y)*(1.-smoothstep(3.7,4.1,p.y));
      outgoingLight+=vec3(.065,.034,.014)*landing*steps*max(n.y,0.);
    `);
    mesh.castShadow=true;mesh.receiveShadow=true;
  }
  return lamps;
}
