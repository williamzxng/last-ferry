import * as T from 'three';
import { seeded } from './model.js';

// Each spray is a closed, notched volume with front, back and edge faces.
// Its silhouette has needle tips; it is not an alpha card or a round foliage blob.
const outline=[[-1,-.10],[-.84,.10],[-.66,.02],[-.57,.36],[-.38,.18],[-.19,.49],
  [.02,.15],[.22,.35],[.39,.08],[.62,.24],[.80,.01],[1,-.08],[.65,-.25],
  [.28,-.33],[-.22,-.29],[-.65,-.23]];
const shape=new T.Shape(outline.map(p=>new T.Vector2(...p)));
const spray=new T.ExtrudeGeometry(shape,{depth:.72,steps:1,bevelEnabled:false,curveSegments:1});
spray.translate(0,0,-.36);

// Height / left reach / right reach / foliage. Deliberate gaps and shared taper
// keep the grove coherent; the central trees have individually shaped boughs.
const profiles={
  grove:[[.20,.19,.13,.65],[.29,.31,.23,1],[.36,.26,.29,1],[.43,.29,.21,.85],
    [.51,.25,.26,1],[.58,.23,.18,1],[.65,.19,.22,.85],[.73,.19,.14,1],
    [.80,.13,.15,1],[.87,.105,.075,.8],[.935,.055,.065,1],[.985,.020,.022,.7]],
  coastal:[[.13,.41,.05,1],[.34,.31,.12,.45],[.46,.29,.23,1],[.57,.33,.25,1],
    [.68,.22,.19,1],[.79,.18,.10,.8],[.89,.08,.06,.25],[.97,.03,.02,0]],
  sentinel:[[.23,.12,.13,0],[.32,.12,.23,.25],[.40,.24,.33,1],[.53,.20,.13,.8],
    [.67,.13,.09,0],[.79,.11,.07,.35],[.88,.065,.05,0],[.95,.035,.025,.25]],
  snag:[[.23,.12,.08,0],[.41,.16,.11,0],[.58,.12,.10,.12],[.76,.085,.06,0],[.91,.04,.03,0]]
};

export function referencePine(model,x,y,z,height,lean=0,kind='grove',crownHeight=height,fullLowerBoughs=false){
  const rng=seeded(Math.round((x+170)*97+height*331));
  const profile=profiles[kind],coastal=kind==='coastal',bare=kind==='snag';
  const bark='#15232b',leaf='#17272f';
  const phase=rng()*6.28,turn=(rng()-.5)*.32;
  const trunk=t=>new T.Vector3(x+lean*t*t+height*.008*Math.sin(t*4.5),y+height*t,z+.10*Math.sin(t*3.2));
  // Lengthen only the bare lower trunk when a rear slope is lower than the
  // painted crest. Grounding must not inflate the width of the entire crown.
  const crown=Math.min(crownHeight,height),branchAt=t=>trunk(1-crown/height+t*crown/height);
  const radius=crown*(bare?.016:kind==='sentinel'?.021:coastal?.027:.030);
  // A short root flare sinks below the sampled terrain; the trunk never floats.
  model.rod([x,y-.24,z],trunk(.055).toArray(),radius*1.20,bark,7);
  for(let i=0;i<12;i++)model.rod(trunk(i/12).toArray(),trunk((i+1)/12).toArray(),
    radius*(1-i/12)*.94+.012,bark,6);
  // Selected shore-facing pines have low, staggered boughs. Keep their existing
  // upper crowns and gaps intact; the added sprays are closed 3D geometry.
  const boughs=fullLowerBoughs
    ? [...profile,[.065,.25,.21,1],[.145,.29,.25,1]] : profile;
  boughs.forEach(([level,left,right,foliage],tier)=>{
    for(const side of [-1,1]){
      const reach=(side<0?left:right)*crown*(1+.09*Math.sin(tier*2.7+side+phase));
      const joint=level+.026*Math.sin(tier*2.1+phase)+side*.024*Math.sin(tier*1.7+phase);
      const base=branchAt(joint);
      const droop=crown*(coastal?.065:.045)*(1-level)*(1+.35*Math.sin(tier+phase+side));
      const angle=(side<0?Math.PI:0)+turn+(.17*Math.sin(tier*1.7+phase));
      const direction=new T.Vector3(Math.cos(angle),0,Math.sin(angle));
      const elbow=base.clone().addScaledVector(direction,reach*.48);elbow.y-=droop*.32;
      const tip=base.clone().addScaledVector(direction,reach);tip.y-=droop;
      const branchRadius=crown*.0084*(1-level*.64);
      model.rod(base.toArray(),elbow.toArray(),branchRadius,bark,5);
      model.rod(elbow.toArray(),tip.toArray(),branchRadius*.56,bark,4);
      // Bare lower trunks and sparse tips remain visible between foliage groups.
      for(const [index,t] of [.39,.61,.81,.98].entries()){
        const center=base.clone().lerp(tip,t);
        const twig=center.clone().add(new T.Vector3(side*reach*.10,crown*.018*(1-level*.5),-.08));
        model.rod(center.toArray(),twig.toArray(),Math.max(.012,branchRadius*.32),bark,4);
        if(foliage===0 || (foliage<.5 && index!==2) || (foliage<.9 && index===0))continue;
        // Omit selected inner packets, then enlarge the surviving outer groups.
        // Gaps belong to whole boughs instead of repeating evenly up the trunk.
        if(kind==='grove' && index===1 && Math.sin(tier*2.4+side+phase)>.70)continue;
        const width=reach*(index===3?.23:.29);
        const thickness=crown*(kind==='sentinel'?.045:coastal?.055:.051)*(1-level*.48);
        center.y+=thickness*.25+crown*.018*Math.sin(index*2.4+tier*3.1+side+phase);
        model.add(spray,leaf,center.toArray(),[width,thickness*3.3,Math.max(.18,width*.88)],
          [.16,angle,.23*Math.sin(tier+index+phase)],true);
        if(foliage>.8 && index>0 && index<3){
          const off=center.clone().add(new T.Vector3(-side*width*.15,thickness*.38,width*.42));
          model.add(spray,'#15252d',off.toArray(),[width*.82,thickness*3.2,width*.82],
            [-.12,angle+.30*side,-.12],true);
        }
      }
    }
    // Short rear boughs give the silhouette real depth during the camera pivot.
    if(foliage>.6 && tier%2===0){
      const base=branchAt(level),reach=crown*Math.max(left,right)*.55;
      const tip=base.clone().add(new T.Vector3(reach*.20,-crown*.014,-reach));
      model.rod(base.toArray(),tip.toArray(),crown*.0048,bark,5);
      for(const t of [.50,.82]){
        const center=base.clone().lerp(tip,t);
        model.add(spray,leaf,center.toArray(),[reach*.27,crown*.065,reach*.30],[.06,1.35,.03],true);
      }
    }
  });
}
