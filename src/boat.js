import * as T from 'three';
import {Model,triangles,halo} from './model.js';
import {paintedLight,lightHaze} from './light-paint.js';

export const ferryDimensions={
  stern:3.7,scale:.93,lantern:[.64,4.42,-.10],cabin:[.40,1.78,.95]
};

// A small working launch: long sheered hull, flared bow, open aft deck and
// a narrow wheelhouse. All panels, windows, coamings and fittings are geometry.
export function ferry(scene){
  const hull=new Model(),wood=new Model(),metal=new Model(),cabin=new Model();
  const group=new T.Group();group.name='Ferry — tapered working hull and framed wheelhouse';scene.add(group);
  const stations=[
    [-3.70,.75,1.20],[-3.35,.91,1.15],[-2.65,1.04,1.10],[-1.5,1.10,1.06],
    [0,1.12,1.05],[1.40,1.10,1.09],[2.5,.88,1.18],[3.35,.48,1.32],[4.00,.035,1.44]
  ];
  const rings=stations.map(([x,w,h])=>{
    const rake=x>2?(x-2)*.35:x< -3?(x+3)*.20:0;
    return [[x-rake,-.24,-w*.40],[x-rake*.72,.06,-w*.72],[x-rake*.28,.42,-w*.94],
      [x,h,-w],[x,h,w],[x-rake*.28,.42,w*.94],[x-rake*.72,.06,w*.72],[x-rake,-.24,w*.40]];
  });
  const quad=(model,a,b,c,d,color)=>model.add(triangles([a,b,c,a,c,d].flat()),color,[0,0,0],undefined,undefined,true);
  for(let i=0;i<rings.length-1;i++){
    const a=rings[i],b=rings[i+1];
    for(let side=0;side<8;side++){
      if(side===3)continue;
      const tone=side===4?'#18262e':side===5?'#142129':side===2?'#243039':'#17232a';
      quad(hull,a[side],a[(side+1)%8],b[(side+1)%8],b[side],tone);
    }
    const inset=p=>[p[0],.81+Math.max(0,p[0]-2.0)*.10,p[2]*.84];
    // Recess the deck below the gunwale instead of stretching a bright lid across it.
    quad(wood,inset(a[3]),inset(a[4]),inset(b[4]),inset(b[3]),'#3d3930');
    quad(wood,a[3],inset(a[3]),inset(b[3]),b[3],'#424036');
    quad(wood,a[4],b[4],inset(b[4]),inset(a[4]),'#513e2d');
    for(const side of [3,4]){
      const edge=side===4;
      wood.rod(a[side],b[side],.037,edge?'#b67546':'#5c5140',6);
      const lower=p=>[p[0],p[1]-.19,p[2]*1.006];
      wood.rod(lower(a[side]),lower(b[side]),.027,edge?'#2d3639':'#26323a',6);
    }
  }
  // Raked, chamfered transom and closed bow; the dark lower chine sits in the water.
  for(const ring of [rings[0],rings.at(-1)])for(let j=1;j<ring.length-1;j++)
    hull.add(triangles([ring[0],ring[j],ring[j+1]].flat()),'#1b282f',[0,0,0],undefined,undefined,true);
  for(let i=0;i<8;i++)wood.box(-2.0,.825,-.74+i*.21,2.75,.025,.195,i%3?'#36372f':'#423b2f',undefined,true);
  wood.box(2.92,.935,0,1.48,.035,.77,'#865032',[0,0,.105],true);
  // Solid inner bulwarks and low cockpit coaming, with an empty open aft deck.
  for(const z of [-.86,.86]){
    wood.box(-2.01,.94,z,2.64,.18,.09,z>0?'#594331':'#303a36',undefined,true);
    wood.box(-1.10,.91,z*.68,.85,.11,.29,'#3a382e',undefined,true);
  }

  const rear=-.30,front=2.05,beam=.91,base=.94,eave=2.30,cabinOffset=-.55;
  const paneMaterial=color=>paintedLight(new T.MeshBasicMaterial({color,fog:true}),'wheelhouse-glass-'+color,`
    float edge=1.-smoothstep(.27,.55,abs(p.x));
    outgoingLight*=.97+.08*edge;
    float warm=smoothstep(.12,.35,outgoingLight.r-outgoingLight.b);
    float hot=exp(-pow(p.x/.22,2.)-pow((p.y-.06)/.25,2.));
    outgoingLight=mix(outgoingLight,vec3(1.12,.73,.28),hot*warm*.45);
    float luminance=dot(outgoingLight,vec3(.2126,.7152,.0722));
    outgoingLight=mix(outgoingLight,vec3(luminance),.05)*.90;
  `);
  function wall(axis,coordinate,widths,heights,holes,color){
    for(let i=1;i<widths.length;i++)for(let j=1;j<heights.length;j++){
      const u=(widths[i-1]+widths[i])/2,y=(heights[j-1]+heights[j])/2;
      const opening=holes.find(h=>u>h[0]&&u<h[1]&&y>h[2]&&y<h[3]);
      const w=widths[i]-widths[i-1],h=heights[j]-heights[j-1];
      if(!opening){
        if(axis==='x')cabin.box(coordinate,y,u,.085,h,w,color,undefined,true);
        else cabin.box(u,y,coordinate,w,h,.085,color,undefined,true);
      }else{
        const mesh=new T.Mesh(new T.PlaneGeometry(w,h),paneMaterial(opening[4]));
        if(axis==='x'){
          mesh.rotation.y=coordinate<0?-Math.PI/2:Math.PI/2;
          mesh.position.set(coordinate+(coordinate<0?.027:-.027),y,u);
        }else{
          mesh.position.set(u,y,coordinate-Math.sign(coordinate)*.027);
          if(coordinate<0)mesh.rotation.y=Math.PI;
        }
        mesh.position.x+=cabinOffset;
        mesh.name='Recessed wheelhouse glass';group.add(mesh);
        if(axis==='x'){
          for(const z of [u-w/2,u+w/2])cabin.box(coordinate,y,z,.12,h,.024,'#5f4737',undefined,true);
          for(const yy of [y-h/2,y+h/2])cabin.box(coordinate,yy,u,.12,.022,w,'#765037',undefined,true);
        }else{
          for(const x of [u-w/2,u+w/2])cabin.box(x,y,coordinate,.028,h,.12,'#a56138',undefined,true);
          for(const yy of [y-h/2,y+h/2])cabin.box(u,yy,coordinate,w,.024,.12,'#c78049',undefined,true);
        }
      }
    }
  }
  wall('x',rear,[-beam,-.76,-.13,.07,.75,beam],[base,1.39,2.13,eave],
    [[-.76,-.13,1.39,2.13,'#46505a'],[.07,.75,1.39,2.13,'#df8e51']],'#222a30');
  for(const z of [-beam,beam])wall('z',z,[rear,-.10,.91,1.00,1.91,front],[base,1.36,2.18,eave],
    [[-.10,.91,1.36,2.18,z>0?'#ffa156':'#8c6f55'],[1.00,1.91,1.36,2.18,z>0?'#ff9448':'#b08a60']],
    z>0?'#d77739':'#303c43');
  wall('x',front,[-beam,-.77,-.05,.05,.77,beam],[base,1.37,2.17,eave],
    [[-.77,-.05,1.37,2.17,'#b67a4a'],[.05,.77,1.37,2.17,'#c58750']],'#554336');
  cabin.box(.88,base,0,front-rear,.10,beam*2,'#3c3932',undefined,true);
  cabin.box(.97,1.08,.963,.027,.26,.02,'#76492f',undefined,true);
  metal.box(.86+cabinOffset,1.22,.982,.11,.023,.025,'#df9b61',undefined,true);
  // Thin projecting roof with bevelled corners, raised vent and a short exhaust.
  const roofOutline=new T.Shape();
  roofOutline.moveTo(-.48,-.99);roofOutline.lineTo(2.15,-.99);roofOutline.lineTo(2.26,-.88);
  roofOutline.lineTo(2.26,.88);roofOutline.lineTo(2.15,.99);roofOutline.lineTo(-.48,.99);
  roofOutline.lineTo(-.56,.91);roofOutline.lineTo(-.56,-.91);roofOutline.closePath();
  const roofGeo=new T.ExtrudeGeometry(roofOutline,{depth:.09,bevelEnabled:false,steps:1});
  roofGeo.rotateX(Math.PI/2);
  wood.add(roofGeo,'#202b34',[cabinOffset,2.40,0],undefined,undefined,true);
  wood.box(.87+cabinOffset,2.31,1.0,2.72,.025,.026,'#9b603c',undefined,true);
  metal.box(.02+cabinOffset,2.56,-.24,.43,.37,.45,'#263239',undefined,true);
  metal.box(.02+cabinOffset,2.758,-.24,.48,.025,.49,'#b07643',undefined,true);
  metal.cylinder(.55+cabinOffset,2.55,-.26,.075,.075,.30,'#3a3b34',8);
  metal.cylinder(.55+cabinOffset,2.71,-.26,.105,.105,.025,'#9e6b40',8);
  for(const z of [-.68,.68]){
    metal.rod([-3.20,1.04,z],[-3.20,1.42,z],.018,'#343d3a');
    metal.rod([-3.20,1.42,z],[-2.48,1.42,z],.018,'#6a5038');
    metal.rod([-2.48,1.42,z],[-2.48,.97,z],.018,'#343d3a');
  }
  for(const x of [-2.95,2.85]){
    wood.box(x,1.05,.68,.24,.045,.12,'#253139',undefined,true);
    metal.rod([x-.14,1.11,.68],[x+.14,1.11,.68],.026,'#4f493c',6);
  }
  for(const x of [-.70,1.85]){
    metal.cable([x,1.01,.99],[x+.04,.58,1.07],.015,.012,'#51493c',4);
    metal.add(new T.CapsuleGeometry(.075,.23,3,6),'#152128',[x+.04,.47,1.07],undefined,[.05,0,.15],true);
  }
  metal.rod([-1.50,.94,-.16],[-1.56,4.98,-.16],.032,'#29332f',7);
  metal.rod([-1.48,1.01,-.14],[-1.54,4.90,-.14],.008,'#95603d',5);
  metal.rod([-2.08,4.64,-.16],[.65,4.54,-.10],.016,'#7e5639');
  metal.rod([.64,2.40,-.10],[.64,4.42,-.10],.016,'#8e5c39');
  metal.cable([-1.55,4.82,-.16],[-3.65,1.05,.65],.04,.008,'#25313a');
  metal.cable([-1.54,4.63,-.16],[.02+cabinOffset,2.78,-.24],.03,.008,'#95623e');
  metal.cable([.65,4.45,-.10],[3.7,1.22,.15],.08,.007,'#29353b');
  const parts=[hull.finish(group),wood.finish(group),cabin.finish(group),metal.finish(group)];
  parts[2].position.x=cabinOffset;
  for(const part of parts)for(const mesh of part.children){
    mesh.material=paintedLight(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),'launch-painted-volume',`
      float face=.62+.38*clamp(dot(n,normalize(vec3(.4,.6,.7))),0.,1.);
      outgoingLight*=face;
      float shaded=1.-smoothstep(.018,.055,dot(outgoingLight,vec3(.2126,.7152,.0722)));
      outgoingLight*=1.-shaded*.27;
      float roof=smoothstep(2.29,2.33,p.y)*(1.-smoothstep(2.405,2.43,p.y))*max(n.y,0.);
      float ventShadow=(1.-smoothstep(-.42,-.18,p.x))*
        (1.-smoothstep(.19,.34,abs(p.z+.24+.20*(p.x+.53))));
      float roofFalloff=.40+.60*smoothstep(-1.1,1.45,p.x);
      outgoingLight*=mix(1.,roofFalloff*(1.-.70*ventShadow),roof);
      float eaveShade=smoothstep(2.13,2.29,p.y)*(1.-smoothstep(2.31,2.36,p.y))*max(abs(n.z),abs(n.x));
      outgoingLight*=1.-eaveShade*.68;
      float warmSide=smoothstep(.84,.91,p.z)*max(n.z,0.)*smoothstep(.92,1.02,p.y)*(1.-smoothstep(2.22,2.35,p.y));
      float lamp=exp(-pow((p.x-.8)/2.2,2.))*smoothstep(1.0,2.2,p.y);
      outgoingLight+=vec3(.14,.034,.006)*warmSide*lamp;
      outgoingLight*=1.-warmSide*.17*(1.-smoothstep(1.05,1.65,p.y));
      float warmPaint=smoothstep(.025,.16,outgoingLight.r-outgoingLight.b);
      float tone=dot(outgoingLight,vec3(.2126,.7152,.0722));
      outgoingLight=mix(outgoingLight,mix(outgoingLight,vec3(tone),.06)*.94,warmPaint);
    `);
  }
  const lantern=new T.Group();lantern.position.fromArray(ferryDimensions.lantern);group.add(lantern);
  const profile=[[0,-.14],[.08,-.125],[.15,-.08],[.175,.065],[.175,.12],[0,.12]].map(p=>new T.Vector2(...p));
  lantern.add(new T.Mesh(new T.LatheGeometry(profile,14),paintedLight(new T.MeshBasicMaterial({color:new T.Color('#ff913e').multiplyScalar(1.28)}),'launch-lantern-gold-core',`
    float core=exp(-pow((p.y+.015)/.075,2.));
    outgoingLight=mix(outgoingLight,vec3(.98,.58,.22),core*.60);
  `)));
  const shade=new T.Mesh(new T.CylinderGeometry(.20,.205,.025,14),new T.MeshBasicMaterial({color:'#5c3926'}));
  shade.position.y=.135;lantern.add(shade);
  halo(lantern,0,0,0,2.8,'#ff782c',.58);
  halo(lantern,0,-.01,0,.46,'#ffe1a0',.28);
  lightHaze(lantern,[0,-.12,0],[.85,1.1,.85],.26);
  lightHaze(group,[.95+cabinOffset,1.80,1.02],[2.32,1.19,.85],.12);
  group.scale.setScalar(ferryDimensions.scale);
  return group;
}
