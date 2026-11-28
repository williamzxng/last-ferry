import { clampZoom } from './camera-motion.js';

// Touch follows the same inverted view directions as mouse hover. The ferry
// keeps its course; a second finger adds pinch zoom without a camera jump.
export function touchControls(readView,writeView,dimensions){
  const fingers=new Map();
  let base=null;
  function rebase(){
    const points=[...fingers.values()],view=readView();
    if(!points.length){base=null;writeView({...view,look:0,lift:0,steer:0,returning:true});return;}
    const a=points[0],b=points[1];
    base={...view,x:a.x,y:a.y,cx:b?(a.x+b.x)/2:a.x,cy:b?(a.y+b.y)/2:a.y,
      distance:b?Math.max(8,Math.hypot(b.x-a.x,b.y-a.y)):0};
    writeView({...view,steer:0,returning:false});
  }
  return {
    start(id,x,y){
      if(!fingers.size){
        const {width,height}=dimensions(),view=readView();
        writeView({...view,steer:0,look:(.5-x/width)*.72,lift:(y/height-.5)*1.4,returning:false});
      }
      fingers.set(id,{x,y});rebase();
    },
    move(id,x,y){
      if(!fingers.has(id)||!base)return;
      fingers.set(id,{x,y});
      const [a,b]=[...fingers.values()],{width,height}=dimensions();
      const bound=(v,min,max)=>Math.max(min,Math.min(max,v));
      if(b){
        const distance=Math.max(8,Math.hypot(b.x-a.x,b.y-a.y));
        writeView({steer:0,returning:false,
          look:bound(base.look-((a.x+b.x)/2-base.cx)/width*.72,-1,1),
          lift:bound(base.lift+((a.y+b.y)/2-base.cy)/height*1.4,-1,1),
          zoom:clampZoom(base.zoom+Math.log(distance/base.distance))});
      }else{
        writeView({steer:0,returning:false,
          look:bound(base.look-(a.x-base.x)/width*.72,-1,1),
          lift:bound(base.lift+(a.y-base.y)/height*1.4,-1,1),zoom:base.zoom});
      }
    },
    end(id){if(fingers.delete(id))rebase();},
    reset(){fingers.clear();rebase();}
  };
}
