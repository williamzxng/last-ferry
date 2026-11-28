import * as T from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import typeface from 'three/examples/fonts/helvetiker_regular.typeface.json';
import { Model, halo, seeded, triangles } from './model.js';
import { fromPainting } from './staging.js';
import { paintedLight, lightHaze } from './light-paint.js';
import { landing } from './dock.js';
import { referencePine } from './trees.js';

const random = seeded(813);
const between = (a, b) => T.MathUtils.lerp(a, b, random());
const needles = new T.IcosahedronGeometry(1, 0);

// The landscape is a closed, faceted landform with a crest, sloping foreshore,
// back slope and submerged base. Reference pixels establish only its crest.
function landform(model, outline, depth, front, back, color) {
  // Break long ridges with small shelves and notches, keeping the painted outline.
  const shaped=[];
  for(let i=0;i<outline.length;i++){
    const p=outline[i];shaped.push(p);
    const q=outline[i+1];
    if(q && Math.abs(q[1]-p[1])<18 && Math.abs(q[0]-p[0])>42){
      shaped.push([T.MathUtils.lerp(p[0],q[0],.43),T.MathUtils.lerp(p[1],q[1],.43)-2.8]);
      shaped.push([T.MathUtils.lerp(p[0],q[0],.56),T.MathUtils.lerp(p[1],q[1],.56)+1.6]);
    }
  }
  const crest = shaped.map(([x, y]) => fromPainting(x, y, depth));
  const rows = [[front,0],[front*.92,.08],[front*.79,.25],[front*.72,.31],[front*.69,.49],[front*.48,.60],[front*.34,.81],[0,1],[-back*.30,.89],[-back*.64,.54],[-back,0]];
  const rings = rows.map(([zOffset, height], row) => crest.map((p, i) => {
    const edge = i === 0 || i === crest.length - 1;
    let elevation=height ? Math.max(-.2, p.y * height + (edge ? -.4 : Math.sin(i * 2.1) * (.17+.15*height))) : -1.8;
    const z=p.z + zOffset + (row === 7 ? 0 : Math.cos(i * 1.6) * 1.2+Math.sin(row*1.7+i*.4)*.45);
    if(depth===127 && p.x>13 && p.x<49 && z>-120) elevation=Math.min(elevation,2.4);
    return new T.Vector3(p.x + (row === 7 ? 0 : Math.sin(i * 2.3) * .70+1.25*Math.sin(i*.65+row*.7)*(1-height)),
      elevation, z);
  }));
  const light = new T.Vector3(-.5, .45, .28).normalize();
  const a = new T.Vector3(), b = new T.Vector3(), normal = new T.Vector3();
  function facet(p, q, r, index) {
    normal.crossVectors(a.subVectors(q, p), b.subVectors(r, p)).normalize();
    const shade = .64 + .33 * Math.floor(Math.max(0, normal.dot(light))*3.0)/3.0;
    const tone=new T.Color(color).multiplyScalar(shade);
    const center=p.clone().add(q).add(r).multiplyScalar(1/3);
    // Broad, quiet face colours and a little copper bounce at the inhabited shore.
    const shore=Math.exp(-((center.x-22)**2/650+(center.z+105)**2/220));
    const low=1-T.MathUtils.smoothstep(center.y,2,12);
    tone.lerp(new T.Color('#8b4f39'),shore*low*Math.max(0,normal.y*.6+normal.z*.4)*.23);
    // Contact darkening remains on the landform beneath the atmospheric layer.
    const wetFoot=1-T.MathUtils.smoothstep(center.y,.15,3.4);
    tone.multiplyScalar(1-.22*wetFoot);
    model.add(triangles([...p, ...q, ...r]), tone, [0, 0, 0], undefined, undefined, true);
  }
  let face = 0;
  for (let row = 1; row < rings.length; row++) {
    for (let i = 1; i < crest.length; i++) {
      const p = rings[row - 1][i - 1], q = rings[row - 1][i];
      const r = rings[row][i], s = rings[row][i - 1];
      facet(p, q, r, face++);
      facet(p, r, s, face++);
    }
  }
  for (const i of [0, crest.length - 1]) {
    const bottom = new T.Vector3(crest[i].x, -2, -depth);
    for (let row = 1; row < rings.length; row++) facet(bottom, rings[row - 1][i], rings[row][i], face++);
  }
  model.box((crest[0].x + crest.at(-1).x) / 2, -2, -depth,
    crest.at(-1).x - crest[0].x, 1, front + back, color, undefined, true);
}


function boulder(model,x,y,z,size,color='#1c2730') {
  const rng=seeded(Math.round((x+500)*271+(z+300)*97+size*13));
  const count=11,turn=between(-.45,.45),footprint=[];
  const crown=.22+rng()*.23,tilt=-.13-rng()*.22;
  for(let i=0;i<count;i++)footprint.push(.81+rng()*.23);
  const rows=[[-.57,1.02,0],[-.14,1.0,.02],[.30,.88,-.07],[.71,.68,tilt*.8],[.91,crown,tilt]];
  const rings=rows.map(([h,radius,lean],row)=>footprint.map((rad,i)=>{
    const angle=i/count*Math.PI*2+turn;
    const fault=(i===2 || i===3) && row>0 && row<4?.72:1;
    return new T.Vector3((Math.cos(angle)*rad*radius*1.18+lean)*size+x,
      (h+.055*Math.sin(i*2.3+row*.7)+Math.max(h,0)*.11*Math.sin(i*1.7+turn))*size+y,
      (Math.sin(angle)*rad*radius*fault*.90+.06*row)*size+z);
  }));
  const key=new T.Vector3(-.5,.7,.6).normalize();
  function face(a,b,c,d){
    const normal=new T.Vector3().crossVectors(b.clone().sub(a),c.clone().sub(a)).normalize();
    const center=a.clone().add(b).add(c).multiplyScalar(1/3);
    if(normal.dot(center.clone().sub(new T.Vector3(x,y,z)))<0)normal.negate();
    const lit=Math.max(0,normal.dot(key));
    const tone=new T.Color(color).multiplyScalar(.44+.85*lit);
    for(const [lx,ly,lz,reach,strength] of [[-1,8,-97,340,.65],[33,10,-82,250,.78]]){
      const toLamp=new T.Vector3(lx,ly,lz).sub(center).normalize();
      const facing=Math.max(0,normal.dot(toLamp))*(lx>20?T.MathUtils.smoothstep(-normal.x,.12,.75):1);
      const falloff=Math.exp(-((center.x-lx)**2+(center.z-lz)**2)/reach);
      const bounce=Math.floor(facing*3.99)/3*falloff*strength;
      tone.lerp(new T.Color('#ba7054'),Math.min(.67,bounce));
    }
    const foot=1-T.MathUtils.smoothstep((center.y-y)/size,-.20,.38);
    const cleft=Math.exp(-(((center.z-z)/size-.23)**2)/.055)*Math.max(-normal.y,0);
    tone.multiplyScalar(1-.25*foot-.15*cleft);
    const points=[...a,...b,...c];if(d)points.push(...a,...c,...d);
    model.add(triangles(points),tone,[0,0,0],undefined,undefined,true);
  }
  for(let row=1;row<rings.length;row++)for(let i=0;i<count;i++){
    const j=(i+1)%count;face(rings[row-1][i],rings[row-1][j],rings[row][j],rings[row][i]);
  }
  for(const row of [0,rings.length-1]){
    const center=rings[row].reduce((sum,p)=>sum.add(p),new T.Vector3()).multiplyScalar(1/count);
    for(let i=0;i<count;i++)face(center,rings[row][i],rings[row][(i+1)%count]);
  }
}

function shrub(model,x,y,z,height,seed){
  const rng=seeded(seed*31),width=height*1.65;
  for(let i=0;i<7;i++){
    const angle=i*2.4,reach=width*(.12+.30*rng());
    const px=x+Math.cos(angle)*reach,pz=z+Math.sin(angle)*reach*.66;
    const h=height*(.30+.32*rng());
    model.rod([x,y-.15,z],[px,y+h*.70,pz],.035,'#26313a',4);
    model.add(needles,i%3?'#25333c':'#2b3941',[px,y+h*.54,pz],
      [height*(.40+.18*rng()),h*.60,height*(.28+.16*rng())],
      [.1,rng()*3,.12],true);
  }
}

function terminal(scene) {
  const shell = new Model();
  const interior = new Model();
  const roof = new Model();
  const porchBox = new Model();
  const porchPosts = new Model();
  const floor = 3.7, eave = 9.15, width = 21.5, depth = 7.6;
  // Build in the station's local frame. The turned facade exposes its right end wall.
  const group = new T.Group();
  group.name = 'Ferry terminal — solid walls, interior, roof and canopy';
  group.position.set(30.4, -.016+(1.0044-1.134972)*floor, -102.2);
  group.scale.set(1.1448,1.134972,1.1448);
  group.rotation.y = T.MathUtils.degToRad(-40);
  scene.add(group);
  shell.box(0, floor - .20, -depth / 2, width + .5, .4, depth + .4, '#3a3b3a');
  interior.box(0, floor + .02, -depth / 2, width - .4, .10, depth - .3, '#c47b4e', undefined, true);
  interior.box(0, 6.36, -depth + .15, width - .2, 5.2, .22, '#df8853', undefined, true);
  interior.box(-10.55, 6.35, -depth / 2, .16, 5.2, depth, '#b9653e', undefined, true);
  interior.box(10.54, 6.35, -depth / 2, .16, 5.2, depth, '#a65537', undefined, true);
  interior.box(0, eave - .18, -depth / 2, width, .18, depth, '#a35a3c', undefined, true);
  // Hard-edged pools on the plaster are geometry, including the timber framing.
  for (const [x, w, tint] of [[-7.9, 3.8, '#c77347'], [-3.6, 4.7, '#ed985f'], [1.0, 4.4, '#efa36b'], [5.1, 3.4, '#e38b53']]) {
    interior.box(x, 6.6, -depth + .29, w, 4.35, .035, tint, undefined, true);
  }
  for (const x of [-9.9, -5.4, -.7, 4.0, 8.4]) interior.box(x, 6.3, -depth + .32, .075, 5.1, .08, '#b66d45', undefined, true);
  interior.box(-8.7, 5.3, -depth + .40, 1.25, 2.9, .12, '#945338', undefined, true);
  interior.box(-8.7, 5.45, -depth + .48, 1.03, 2.55, .10, '#b9744a', undefined, true);
  interior.box(-7.1, 6.55, -depth + .45, .75, .96, .05, '#d7a17d', undefined, true);
  interior.box(-8.0, floor + .03, .78, 11.4, .10, 2.7, '#b8794c', undefined, true);
  interior.box(-12.8, 4.5, -.3, .75, 1.5, 1.1, '#885938', undefined, true);
  // Facade with two doors, a broad glazed room and a separate narrow window.
  shell.box(0, 8.91, .02, width, .49, .28, '#252f35');
  shell.box(0, 3.89, .02, width, .36, .28, '#3b3834');
  for (const [x, w] of [[-10.20, 1.1], [-8.0, 1.1], [-4.7, .68], [6.8, 1.48], [10.1, 1.3]]) {
    shell.box(x, 6.4, .02, w, 5.25, .28, x < -4 ? '#7d5540' : '#2e373a', undefined, x < -4);
  }
  // The left bay is a solid plaster vestibule, with a small inset door window.
  // Keeping this wall opaque lets the porch light describe one clear diagonal.
  shell.box(-6.65,6.4,.04,8.2,5.25,.30,'#b17b55',undefined,true);
  shell.box(-8.6,5.92,.22,1.62,4.23,.12,'#8c644b',undefined,true);
  shell.box(-8.6,6.40,.30,1.15,1.55,.07,'#ab9175',undefined,true);
  shell.box(-8.6,6.40,.35,.98,1.38,.04,'#9b7955',undefined,true);
  shell.box(-9.19,5.35,.34,.06,.22,.05,'#c69a69',undefined,true);
  shell.box(-5.0,6.4,.22,.055,5.18,.07,'#6f5240',undefined,true);
  shell.box(8.5, 4.69, .02, 1.9, 1.25, .28, '#303a3c');
  shell.box(8.5, 8.48, .02, 1.9, .37, .28, '#303a3c');
  for (const x of [-9.42, -8.65, -7.4, -4.37, -.16, 2.40, 7.55, 8.50, 9.43]) {
    shell.box(x, 6.4, .19, .10, 5.2, .16, '#392f29');
  }
  shell.box(.1, 8.04, .17, 20.9, .065, .12, '#6d4932');
  shell.box(8.5, 6.62, .18, 1.91, .085, .16, '#514030');
  // Right wall has a real recessed door and vertical boards.
  shell.box(10.75, 6.4, -5.15, .27, 5.3, 4.9, '#2c373e');
  shell.box(10.75, 8.31, -1.4, .27, 1.53, 2.9, '#303b41');
  shell.box(10.75, 6.35, -.41, .27, 5.3, .82, '#303b41');
  shell.box(10.75,6.35,-2.49,.27,5.3,.43,'#303b41');
  interior.box(10.65,5.74,-1.55,.08,3.6,1.45,'#d9753c',undefined,true);
  for (let z = -7.2; z < -2.75; z += .45) shell.box(10.90, 6.4, z, .024, 5.2, .028, '#263139');
  // Roof is a closed gable, with a deep left porch and thin projecting eaves.
  const left = -14.1, right = 11.35, front = 1.35, rear = -8.4, ridge = -3.5, roofRise=1.60;
  const a = [left, eave, front], b = [right, eave, front];
  const c = [right, eave + roofRise, ridge], d = [left, eave + roofRise, ridge];
  const e = [left, eave, rear], f = [right, eave, rear];
  roof.add(triangles([...a, ...b, ...c, ...a, ...c, ...d]), '#303b45', [0, 0, 0], undefined, undefined, true);
  roof.add(triangles([...d, ...c, ...f, ...d, ...f, ...e]), '#202a34', [0, 0, 0], undefined, undefined, true);
  roof.add(triangles([...b, ...f, ...c, ...a, ...d, ...e]), '#18232c', [0, 0, 0], undefined, undefined, true);
  // Solid soffit, exposed rafter tails and a ridge cap give the thin roof real depth.
  roof.box((left+right)/2,eave-.13,(front+rear)/2,right-left,.16,front-rear,'#563a2c',undefined,true);
  roof.box((left+right)/2,eave+roofRise+.025,ridge,right-left,.10,.19,'#3a444d',undefined,true);
  for(let x=left+.45;x<right-.35;x+=2.1){
    roof.box(x,eave-.26,.48,.15,.22,1.68,'#3c3028',undefined,true);
    roof.box(x,eave-.365,1.19,.17,.035,.28,'#ac743f',undefined,true);
  }
  roof.box((left+right)/2,eave-.29,front+.03,right-left,.055,.07,'#b77e48',undefined,true);
  shell.box((left + right) / 2, eave - .09, front, right - left, .20, .15, '#202c34');
  shell.box((left + right) / 2, eave - .205, front + .02, right - left, .045, .055, '#ac6a41', undefined, true);
  for (let x = left + .5; x < right; x += 1.18) {
    shell.rod([x, eave + .025, front], [x, eave + roofRise+.025, ridge], .025, '#263039', 4);
  }
  // Keep the freestanding supports out of the plaster light treatment.
  for (const x of [-13.5, -10.05, -6.6]) porchPosts.box(x, 6.39, 1.14, .095, 5.49, .095, '#1e2b32', undefined, true);
  const posts=porchPosts.finish(group);posts.name='Dark porch supports with restrained amber side light';
  for(const mesh of posts.children){
    mesh.material=paintedLight(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),'porch-post-dark-faces',`
      outgoingLight*=.77+.23*max(n.z,0.);
      float side=max(n.x,0.);
      float bounce=.45+.55*exp(-pow((p.y-5.1)/2.2,2.));
      outgoingLight+=vec3(.018,.007,.002)*side*bounce;
      outgoingLight*=1.-.16*exp(-pow((p.y-8.95)/.35,2.));
    `);
    mesh.castShadow=true;
  }
  // Empty waiting room with moulded chairs, steel legs and handrails.
  for (const x of [-2.4, -.95, .50, 3.7, 5.15]) {
    interior.box(x, 4.42, -2.0, 1.03, .13, .86, '#503c31', undefined, true);
    interior.box(x, 4.93, -2.38, 1.03, .96, .16, '#73513a', [-.16, 0, 0], true);
    for (const dx of [-.39, .39]) {
      interior.rod([x + dx, floor, -1.65], [x + dx, 4.44, -1.77], .038, '#514235');
      interior.rod([x + dx, floor, -2.45], [x + dx, 4.44, -2.24], .038, '#514235');
    }
  }
  // The larger box sits forward of the porch posts, still resting on the quay.
  for (const [x, z, w, h, d] of [[-4.9, 1.70, 1.98, 1.45, 1.05], [12.2, -1, 1.2, 1.1, .9]]) {
    const target=x<0?porchBox:shell;
    target.box(x, floor + h / 2, z, w, h, d, x<0?'#26333a':'#343a3b');
    target.box(x, floor + h + .04, z, w + .12, .09, d + .1, x<0?'#3b4242':'#434641');
  }
  // The porch box keeps its dark paint instead of inheriting the wall's amber
  // plaster shader. Warm reflected light is confined to its lid and upper edges.
  const box=porchBox.finish(group);box.name='Dark porch box with a warm lid edge';
  for(const mesh of box.children){
    mesh.material=paintedLight(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),'porch-box-contrast',`
      outgoingLight*=.68+.32*max(dot(n,normalize(vec3(-.3,.8,.5))),0.);
      float top=max(n.y,0.);
      float rim=exp(-pow((p.y-5.18)/.055,2.))*max(n.z,0.);
      outgoingLight+=vec3(.020,.009,.003)*top+vec3(.035,.016,.005)*rim;
    `);
    mesh.castShadow=true;
  }
  const font = new FontLoader().parse(typeface);
  for(const [index,letter] of [...'FERRY'].entries()){
    const shape=new TextGeometry(letter,{font,size:1.92,depth:.26,curveSegments:3,bevelEnabled:true,bevelSize:.014,bevelThickness:.018,bevelSegments:1});
    shape.computeBoundingBox();
    const text=new T.Mesh(shape,[
      paintedLight(new T.MeshBasicMaterial({color:new T.Color('#ff883c').multiplyScalar(1.12)}),'sign-orange-gold-face',`
        float highlight=exp(-pow((p.y-1.38)/.53,2.));
        outgoingLight=mix(outgoingLight,vec3(1.24,.60,.15),highlight*.42);
      `),
      new T.MeshLambertMaterial({color:'#733c2a',emissive:'#3d190b'})
    ]);
    text.name='Illuminated channel letter '+letter;
    text.layers.set(1); // Fine lettering is below the water's reflection detail.
    text.scale.x=.98/shape.boundingBox.max.x;
    text.position.set(-2.98+index*1.42,10.95,-2.9);
    group.add(text);
    halo(group,text.position.x+.42,11.78,-2.61,1.08,'#ff7e32',.16).layers.set(1);
  }
  for(const x of [-1.9,2.5]) shell.rod([x,10.45,-2.9],[x,11.05,-2.9],.032,'#363533');
  for (const x of [-6.5, -.1, 6.5]) shell.box(x, 8.78, -3.8, .16, .30, 7.8, '#413c36');
  const outside = shell.finish(group);
  const room = interior.finish(group);
  const roofing = roof.finish(group);
  for (const mesh of roofing.children) {
    mesh.material = paintedLight(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),'sign-roof-bounce',`
      float pool=exp(-pow(p.x/4.0,2.)-pow((p.z+2.8)/1.5,2.))*max(n.y,0.);
      float top=max(n.y,0.);
      outgoingLight*=1.-top*.22;
      outgoingLight+=vec3(.026,.009,.003)*pool;
      float under=max(-n.y,0.)*exp(-pow((p.z-.75)/1.3,2.));
      float windowBounce=.25+.75*exp(-pow((p.x-.5)/9.0,2.));
      outgoingLight+=vec3(.25,.120,.027)*under*windowBounce;
      float lip=smoothstep(8.72,8.86,p.y)*(1.-smoothstep(8.90,9.02,p.y))*max(n.z,0.);
      outgoingLight+=vec3(.17,.076,.016)*lip*windowBounce;
    `);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  for (const mesh of outside.children) {
    mesh.material = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:'#1e2b34'});
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  for (const mesh of room.children) {
    mesh.material = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:'#180c08'});
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }

  for(const mesh of outside.children){
    paintedLight(mesh.material,'terminal-painted-spill-v3',`
      float front=max(n.z,0.)*smoothstep(-.1,.1,p.z);
      float wall=smoothstep(-11.0,-10.5,p.x)*(1.-smoothstep(-2.7,-2.4,p.x));
      float height=smoothstep(3.7,4.1,p.y)*(1.-smoothstep(8.7,9.1,p.y));
      float edge=p.y-(5.35+.35*(p.x+10.5));
      float shaft=(1.-smoothstep(-.55,.72,edge))*wall*height*front;
      float gradient=.34+.66*smoothstep(-10.5,-3.0,p.x);
      float posts=exp(-pow((p.z-1.15)/.30,2.))*height*max(n.x*.5+.5,0.)*wall;
      // Warm bounced fill carries the unlit upper wall, while a defined, soft
      // wedge from the waiting room gives the lower plaster a deliberate shape.
      outgoingLight=mix(outgoingLight,vec3(.105,.047,.027)+outgoingLight*.44,wall*height*front*.68);
      vec3 warmPlaster=vec3(.66,.231,.067)*(.74+.26*gradient);
      outgoingLight=mix(outgoingLight,warmPlaster+outgoingLight*.12,shaft*.91);
      outgoingLight+=vec3(.115,.030,.008)*posts;
      // Broad reflected light on plaster, with no bright diagonal contour.
      float bounce=exp(-pow((p.x+5.9)/4.2,2.)-pow((p.y-5.0)/1.65,2.))*wall*front;
      outgoingLight+=vec3(.073,.039,.012)*bounce;
      // Lift the shaded plaster and compress its warm peaks locally.
      outgoingLight=outgoingLight*.90+vec3(.008,.011,.013);
      float warmth=smoothstep(.035,.18,outgoingLight.r-outgoingLight.b);
      float tone=dot(outgoingLight,vec3(.2126,.7152,.0722));
      outgoingLight=mix(outgoingLight,mix(outgoingLight,vec3(tone),.09)*.88,warmth);
      float eaveContact=exp(-pow((p.y-8.92)/.28,2.))*front;
      float sillContact=exp(-pow((p.y-3.92)/.20,2.))*front;
      outgoingLight*=1.-.24*eaveContact-.18*sillContact;
    `);
  }
  for(const mesh of room.children){
    paintedLight(mesh.material,'terminal-interior-bounce-v1',`
      float back=smoothstep(4.0,5.0,p.y)*(1.-smoothstep(8.0,9.0,p.y))*max(n.z,0.);
      float pool=exp(-pow((p.x-1.0)/9.0,2.))*back;
      outgoingLight+=vec3(.18,.043,.006)*pool;
      float hot=exp(-pow((p.x-1.2)/3.3,2.)-pow((p.y-6.8)/1.8,2.))*back;
      outgoingLight+=vec3(.39,.37,.12)*hot;
      float header=exp(-pow((p.y-7.65)/.64,2.)-pow((p.x-.8)/7.8,2.))*back;
      outgoingLight+=vec3(.36,.28,.070)*header;
      outgoingLight=outgoingLight*.83+vec3(.010,.006,.004);
      float tone=dot(outgoingLight,vec3(.2126,.7152,.0722));
      outgoingLight=mix(outgoingLight,vec3(tone),.06)*.94;
      float wallFoot=exp(-pow((p.y-3.83)/.27,2.))*max(n.z,0.);
      float roomCorner=exp(-pow((abs(p.x)-10.38)/.32,2.));
      outgoingLight*=1.-.24*wallFoot-.17*roomCorner;
    `);
  }
  lightHaze(group,[.7,6.45,-2.7],[11.8,5.0,7.0],.22);
  lightHaze(group,[-1.3,6.05,1.55],[12.5,4.8,3.8],.22);
  const key = new T.SpotLight('#ffc16b', 225, 23, 1.06, .12, 2);
  key.position.set(2.6, 8.35, -1.6);
  key.target.position.set(.5, 5.4, -7.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.normalBias = .035;
  key.shadow.bias = -.0002;
  group.add(key,key.target);
  const fill = new T.PointLight('#f7b56b', 32, 14, 2);
  fill.position.set(-5.8, 7.2, -4.0);
  group.add(fill);
  const porch = new T.SpotLight('#ff995e', 105, 26, .88, .48, 2);
  porch.position.set(-1.5, 7.8, 3.8);
  porch.target.position.set(-8.3, 5.0, .0);
  porch.castShadow = true;
  porch.shadow.mapSize.set(1024,1024);
  porch.shadow.normalBias = .035;
  porch.shadow.bias = -.0002;
  group.add(porch,porch.target);
  const windowSpill = new T.SpotLight('#ff914c', 185, 23, .63, .42, 2);
  windowSpill.position.set(.3, 6.9, .8);
  windowSpill.target.position.set(-7.3, 3.7, 1.0);
  windowSpill.castShadow = true;
  windowSpill.shadow.mapSize.set(1024,1024);
  windowSpill.shadow.normalBias = .035;
  windowSpill.shadow.bias = -.0002;
  group.add(windowSpill,windowSpill.target);
  const porchBounce = new T.PointLight('#ffad60', 25, 13, 2);
  porchBounce.position.set(-9.1,5.8,1.8);
  group.add(porchBounce);
  const opening=new T.Mesh(new T.BoxGeometry(.065,3.6,1.45),new T.MeshBasicMaterial({color:'#ffb46a'}));
  opening.position.set(10.84,5.74,-1.55);group.add(opening);
  const hinge=new T.Group();hinge.position.set(10.93,5.74,-2.275);hinge.rotation.y=.55;
  hinge.name='Open side door with illuminated reveal';group.add(hinge);
  const leaf=new T.Mesh(new T.BoxGeometry(.10,3.6,1.45),paintedLight(
    new T.MeshBasicMaterial({color:'#dc8148'}),'warm-side-door',`
      float core=exp(-pow((p.y-.35)/1.8,2.));
      outgoingLight+=vec3(.19,.075,.012)*core;
      outgoingLight*=.88+.12*abs(n.x);
    `));
  leaf.position.z=.725;hinge.add(leaf);
  const handle=new T.Mesh(new T.BoxGeometry(.09,.25,.055),new T.MeshBasicMaterial({color:'#f1b876'}));
  handle.position.set(.08,-.15,1.21);hinge.add(handle);
  const reveal=new Model();
  reveal.box(10.95,7.59,-1.55,.14,.13,1.66,'#bb6c3b',undefined,true);
  for(const z of [-2.33,-.77])reveal.box(10.95,5.74,z,.14,3.68,.12,'#df9255',undefined,true);
  reveal.box(11.03,3.92,-1.55,.65,.15,1.75,'#c9804b',undefined,true);
  reveal.finish(group);
  lightHaze(group,[11.3,5.8,-1.1],[2.4,3.8,2.8],.22);
  const sideDoor = new T.PointLight('#ffab58',9,5,2);
  sideDoor.position.set(11.35,6.3,-1.2);
  group.add(sideDoor);
  return group;
}

function beam(parent, position, length, radius, strength, distanceFade=false) {
  const geometry = new T.CylinderGeometry(radius, .12, length, 40, 1, true);
  geometry.translate(0, length / 2, 0);
  geometry.rotateZ(Math.PI / 2);
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.FrontSide, blending: T.AdditiveBlending,
    uniforms: {range: {value: length}, strength: {value: strength},distanceFade:{value:distanceFade?1:0}},
    vertexShader: `varying vec3 wp,n; varying float along;
      void main(){vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;n=mat3(modelMatrix)*normal;along=-position.x;
      gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 wp,n;varying float along;uniform float range,strength,distanceFade;
      void main(){float edge=abs(dot(normalize(n),normalize(cameraPosition-wp)));
        float travel=clamp(along/range,0.,1.);
        float falloff=mix(pow(1.-travel,1.8),exp(-travel*4.8)*(1.-smoothstep(.55,1.,travel)),distanceFade);
        float rim=mix(.05+.25*pow(edge,.6),.32*smoothstep(.02,.48,edge),distanceFade);
        float alpha=falloff*rim*strength;
        gl_FragColor=vec4(.64,.245,.13,alpha);
        #include <colorspace_fragment>
      }`
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.position.copy(position);
  mesh.layers.set(1);
  parent.add(mesh);
  return mesh;
}

function lighthouse(scene) {
  // A substantial masonry tower on a second, farther ridge. Width grows slightly
  // more than height so its silhouette has the weight of the painted reference.
  const group=new T.Group();
  group.name='Lighthouse on the distant headland';
  group.position.copy(fromPainting(1190,230,225));
  group.scale.set(225/127*1.45,225/127*1.30,225/127*1.45);
  scene.add(group);
  const model=new Model(),x=0,y=0,z=0;
  model.cylinder(x, y + 2.55, z, 1.28, 1.70, 5.1, '#192630', 12);
  model.cylinder(x, y + 5.25, z, 1.96, 1.49, .48, '#17232c', 12);
  const glazing=new T.Mesh(new T.CylinderGeometry(1.12,1.12,2.12,10),
    paintedLight(new T.MeshBasicMaterial({color:'#ff8b40'}),'lighthouse-gold-core',`
      float hot=exp(-pow((p.y-.05)/.61,2.))*(.35+.65*pow(max(n.z,0.),3.));
      outgoingLight=mix(outgoingLight,vec3(1.28,.83,.31),hot*.76);
    `));
  glazing.position.set(x,y+6.53,z);group.add(glazing);
  model.cylinder(x,y+6.53,z,.38,.38,1.8,'#ffdb88',12,true);
  model.cylinder(x, y + 7.64, z, 1.63, 1.63, .16, '#16232d', 10);
  model.cylinder(x, y + 8.21, z, .02, 1.80, 1.12, '#1b2832', 10);
  model.cylinder(x, y + 8.92, z, .12, .16, .33, '#111c25', 7);
  for (let j = 0; j < 10; j++) {
    const a = j * Math.PI / 5, b = (j + 1) * Math.PI / 5;
    const c = Math.cos(a), s = Math.sin(a);
    model.rod([x + 1.13 * c, y + 5.45, z + 1.13 * s], [x + 1.13 * c, y + 7.6, z + 1.13 * s], .052, '#473c32', 5);
    model.rod([x + 1.78 * c, y + 5.44, z + 1.78 * s], [x + 1.78 * c, y + 6.1, z + 1.78 * s], .032, '#27343c', 5);
    model.rod([x + 1.78 * c, y + 6.1, z + 1.78 * s], [x + 1.78 * Math.cos(b), y + 6.1, z + 1.78 * Math.sin(b)], .035, '#27343c', 5);
  }
  const lamp = new T.Vector3(x, y + 6.53, z);
  const masonry=model.finish(group);
  for(const mesh of masonry.children)mesh.material=paintedLight(
    new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide}),'lighthouse-dark-masonry',`
      outgoingLight*=.82+.18*max(dot(n,normalize(vec3(-.4,.6,.6))),0.);
    `);
  halo(group, lamp.x, lamp.y, lamp.z, 5.8, '#ff8b3e', .66).layers.set(1);
  halo(group,lamp.x,lamp.y,lamp.z,1.8,'#ffe09b',.50).layers.set(1);
  lightHaze(group,[0,6.5,0],[4.2,3.2,4.2],.34);
  return beam(group, lamp, 58, 6.8, 1.12, true);
}

export function island(scene) {
  const model = new Model(),forest = new Model(),shoreRocks = new Model();
  const windTime={value:0};
  function plant(draw,x,y,z,height){
    const starts=forest.parts.map(parts=>parts.length);
    draw();
    forest.parts.forEach((parts,bucket)=>parts.slice(starts[bucket]).forEach(g=>{
      const anchors=new Float32Array(g.attributes.position.count*4);
      for(let i=0;i<anchors.length;i+=4)anchors.set([x,y,z,height],i);
      g.setAttribute('windRoot',new T.BufferAttribute(anchors,4));
    }));
  }
  landform(model, [[287,461],[290,389],[314,352],[367,328],[399,309],[456,305],[523,313],[550,345],[573,405],[593,461]], 151, 17, 40, '#202d36');
  landform(model, [[537,461],[578,365],[595,329],[653,310],[706,301],[750,286],[775,285],[791,304],[846,306],[881,331],[903,353],[941,360],[980,453]], 133, 22, 36, '#192831');
  landform(model, [[897,459],[938,377],[982,336],[1014,293],[1047,252],[1097,228],[1141,217],[1218,217],[1269,238],[1310,211],[1362,183],[1424,179],[1470,188],[1519,209],[1536,220],[1556,250],[1586,263],[1605,282],[1616,313],[1650,327],[1658,350],[1694,350],[1744,338],[1792,352],[1842,375],[1895,464]], 127, 22, 45, '#172731');
  landform(model, [[864,443],[887,357],[912,335],[930,339],[952,335],[984,331],[1017,353],[1030,447]], 139, 12, 18, '#23323b');
  landform(model, [[109,465],[146,412],[185,396],[205,404],[214,461]], 158, 6, 12, '#25333e');
  landform(model, [[995,455],[1060,265],[1140,218],[1216,216],[1272,244],[1336,338],[1400,455]], 175, 36, 32, '#23313b');
  landform(model, [[1020,459],[1070,296],[1152,230],[1230,230],[1290,278],[1410,459]],225,46,42,'#293742');
  const terrain=model.finish(scene);terrain.name='Closed island terrain supporting the forest';
  scene.updateMatrixWorld(true);
  const groundRay=new T.Raycaster(),down=new T.Vector3(0,-1,0),rootContacts=[];
  function groundRoot(p){
    const requested=p.clone();let support=null;
    // Edge trees formerly stood beyond the ridge footprint. Find the nearest
    // real shelf for those roots instead of leaving a trunk suspended in space.
    for(const radius of [0,1.5,3,5,8,12]){
      let best=Infinity;
      for(let i=0;i<(radius?12:1);i++){
        const angle=i*Math.PI/6;
        const origin=scene.localToWorld(new T.Vector3(requested.x+radius*Math.cos(angle),0,requested.z+radius*Math.sin(angle)));
        origin.y=180;groundRay.set(origin,down);
        const hit=groundRay.intersectObject(terrain,true)[0];if(!hit)continue;
        const point=scene.worldToLocal(hit.point.clone());if(point.y<.5)continue;
        const score=Math.abs(point.y-requested.y);
        if(score<best){best=score;support=point;}
      }
      if(support)break;
    }
    if(!support)throw new Error('Tree root has no supporting island surface');
    const ground=support.y,adjustment=requested.y-ground;
    p.copy(support);p.y=ground-.07;
    rootContacts.push({x:p.x,z:p.z,height:p.y,ground,adjustment});
    return adjustment;
  }
  // Calibrate tree roots in the hero view, then build solid trees in local space.
  // This accounts for the enlarged harbor and offshore camera, rather than moving
  // the trunks away from the painted positions when the island is scaled.
  scene.updateWorldMatrix(true,false);
  function treeRoot(px,py,depth){
    const p=scene.localToWorld(new T.Vector3(0,0,-depth));
    const distance=8-p.z;
    p.x=(px-836)*distance/1480;
    p.y=5.15+(413-py)*distance/1480;
    return scene.worldToLocal(p);
  }
  for(const [px,py,depth,height,lean,kind] of [
    [653,305,135,11.6,-.42,'coastal'],[680,299,139,15.7,2.65,'sentinel'],
    [666,304,142,8.3,-.25,'snag'],
    [1393,181,130,21.0,-.35,'grove'],[1424,174,143,14.5,-.30,'grove'],
    [1537,222,140,18.4,-.18,'grove'],[1583,258,138,18.0,-.38,'grove'],
    [1632,298,138,12.0,-.25,'grove'],[1680,338,140,10.0,.15,'grove'],
    // The outer grove continues beyond the widest frame. Staggered crowns and
    // low coastal pines fill the edge without a uniform row of silhouettes.
    [1727,350,131,17.0,-.48,'grove'],[1810,377,134,16.2,-.30,'grove'],
    [1693,345,146,8.8,-.42,'coastal'],[1772,366,142,10.4,-.18,'coastal'],
    // Smaller rooted crowns overlap the open lower grove behind the flag.
    [1475,246,131,6.2,-.20,'coastal'],[1612,315,132,6.4,-.25,'coastal'],
    [1323,208,135,8.2,.12,'snag'],[1343,197,137,6.5,-.30,'coastal'],
    [913,335,129,3.5,.12,'snag'],[946,338,133,2.2,-.08,'snag'],
    [1026,281,129,3.0,-.1,'coastal']
  ]){
    const p=treeRoot(px,py,depth),drop=groundRoot(p);
    const h=Math.max(height*.75,height+drop);
    const fillLower=kind==='grove' && px>=1393 && px<=1680;
    plant(()=>referencePine(forest,p.x,p.y,p.z,h,lean,kind,height,fillLower),p.x,p.y,p.z,h);
  }
  // Small wind-shaped pines and scrub articulate the lighthouse headland.
  for(const [px,py,depth,h,kind] of [
    [1067,257,175,2.4,'coastal'],[1104,237,175,3.1,'coastal'],
    [1151,229,225,2.2,'grove'],[1267,237,127,7.2,'snag'],
    [1291,229,127,3.0,'coastal'],[1303,217,165,2.6,'grove'],
    [1320,213,143,2.1,'coastal']
  ]){
    const p=treeRoot(px,py,depth);groundRoot(p);
    plant(()=>referencePine(forest,p.x,p.y,p.z,h,-h*.035,kind),p.x,p.y,p.z,h);
  }
  // Low, irregular scrub fills the ridge feet while leaving the lighthouse clear.
  for(const [px,py,depth,height] of [
    [600,330,133,1.25],[620,322,133,1.15],[662,311,134,1.30],
    [716,301,134,1.45],[786,308,133,1.10],[1328,207,127,.95],[1356,191,127,1.10]
  ]){
    const p=fromPainting(px,py,depth);groundRoot(p);
    plant(()=>shrub(forest,p.x,p.y,p.z,height,px),p.x,p.y,p.z,height);
  }
  for(const [px,py,depth,h] of [[1058,276,175,1.1],[1092,251,175,.8],[1130,234,175,1.2],
    [1208,242,225,1.0],[1260,247,175,1.3],[1290,228,165,.9],
    [1660,348,129,1.8],[1716,359,128,2.1],[1760,368,130,1.6],[1820,386,130,2.0]]){
    const p=treeRoot(px,py,depth);groundRoot(p);
    plant(()=>shrub(forest,p.x,p.y,p.z,h,px),p.x,p.y,p.z,h);
  }
  for (const [px, py, depth, size] of [
    [94,465,151,.85],[230,463,148,1.1],[258,460,145,.75],
    [488,446,126,3.8],[534,444,129,2.9],[678,438,117,2.4],[640,465,104,1.3],[667,464,107,2.0],[728,459,104,3.4],[775,472,100,1.7],
    [1054,477,98,1.7],[1091,477,99,.65],[1448,466,96,2.5],
    [1497,462,94,4.0],[1554,450,98,6.0],[1596,477,99,2.2]
  ]) {
    const p = fromPainting(px, py, depth);
    boulder(shoreRocks, p.x, .2 + size * .27, p.z, size);
  }
  for(const [x,z,size] of [[13,-95,1.5],[16,-93.8,.7],[26,-94,1.2],[38.7,-95,2.2],[42.1,-96,3.2],[45.0,-98,2.6]]) {
    boulder(shoreRocks,x,size*.22,z,size);
  }
  const dock=new T.Group();dock.position.x=4;scene.add(dock);
  const reflectionLights=landing(new Model(), dock, beam);
  terminal(scene);
  const sweep = lighthouse(scene);
  const pole = fromPainting(1499, 425, 94);
  model.box(pole.x,4.75,pole.z,1.25,1.25,1.3,'#a85b35',undefined,true);
  model.box(pole.x,5.425,pole.z,1.38,.10,1.43,'#c77b48',undefined,true);
  model.cylinder(pole.x, 11.625, pole.z, .042, .075, 12.45, '#60534b', 10, true);
  model.cylinder(pole.x-.025,8.25,pole.z+.065,.013,.018,5.7,'#be7545',6,true);
  model.cylinder(pole.x,5.48,pole.z,.18,.22,.20,'#5e4433',10,true);
  model.add(new T.SphereGeometry(.10,8,5),'#947356',[pole.x,17.91,pole.z],undefined,undefined,true);
  model.cable([pole.x+.10,17.75,pole.z],[pole.x+.10,5.6,pole.z],.06,.009,'#61503c',10);
  const clothGeometry = new T.PlaneGeometry(3.5, 2.0, 25, 9);
  clothGeometry.translate(1.75, -1, 0);
  const cloth = clothGeometry.attributes.position, rest = cloth.array.slice();
  const flag = new T.Mesh(clothGeometry, paintedLight(new T.MeshLambertMaterial({color:'#b65a3b',emissive:'#522012',side:T.DoubleSide}),'flag-orange-bounce',`outgoingLight+=vec3(.10,.025,.007)*(.55+.45*max(n.z,0.));`));
  flag.position.set(pole.x, 17.75, pole.z);
  scene.add(flag);
  model.finish(scene);
  const stone=shoreRocks.finish(scene);stone.name='Sculpted shore rocks with dark clefts and orange faces';
  for(const mesh of stone.children)mesh.material=new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide});
  const silhouettes=forest.finish(scene);silhouettes.name='Wind-shaped three-dimensional pine silhouettes';
  silhouettes.userData.rootContacts=rootContacts;
  for(const mesh of silhouettes.children)mesh.material=paintedLight(
    new T.MeshBasicMaterial({vertexColors:true,fog:false,color:'#eef1f3'}),'soft-blue-pine-silhouettes',`
      outgoingLight=mix(outgoingLight,vec3(.023,.034,.044),.25);
    `);
  for(const mesh of silhouettes.children){
    const paint=mesh.material.onBeforeCompile;
    mesh.material.onBeforeCompile=shader=>{
      paint(shader);
      shader.uniforms.windTime=windTime;
      shader.vertexShader=shader.vertexShader.replace('#include <common>',
        '#include <common>\nattribute vec4 windRoot;uniform float windTime;');
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 relative=position-windRoot.xyz;
        float height=clamp(relative.y/windRoot.w,0.,1.);
        float phase=windRoot.x*.21+windRoot.z*.13;
        float gust=sin(windTime*.62+phase)*.70+sin(windTime*.99+phase*1.7)*.30;
        float flex=height*height;
        transformed.x+=gust*windRoot.w*.0085*flex;
        transformed.z+=sin(windTime*.53+phase+.8)*windRoot.w*.0032*flex;
        float twig=smoothstep(.03,.18,length(relative.xz)/windRoot.w)*height;
        transformed.y+=sin(windTime*1.35+position.x*.81+position.z*.51)*.038*twig;
      `);
    };
    mesh.material.customProgramCacheKey=()=> 'soft-pine-silhouettes-with-wind';
  }
  return {reflectionLights,update(time,lightTime=time) {
    windTime.value=lightTime;
    // Continue the slow rotation across the boat's shorter fade/restart cycle.
    sweep.rotation.y = (lightTime-2.8)*Math.PI*2/32;
    for (let i = 0; i < cloth.count; i++) {
      const k = i * 3, u = rest[k] / 3.5, v = -rest[k + 1] / 2;
      const phase = u * 7.8 - time * 2.1 + v * .75;
      cloth.setXYZ(i, rest[k] - .20 * u * (1 - Math.cos(phase)),
        rest[k + 1] + u * (.17 * Math.sin(phase) - .1),
        u * (.57 * Math.sin(phase) + .13 * Math.sin(phase * 1.9)));
    }
    cloth.needsUpdate = true;
    clothGeometry.computeVertexNormals();
  }};
}
