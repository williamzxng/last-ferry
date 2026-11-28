import './style.css';
import { createPassage, duration, fadeInEnd, fadeOutStart, fadeOutEnd } from './passage.js';
import { clampZoom, defaultZoom } from './camera-motion.js';
import { touchControls } from './touch-controls.js';

const canvas=document.querySelector('#view'),shutter=document.querySelector('#shutter');
async function start() {
  const passage=await createPassage(canvas), keys=new Set();
  let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Put the shutter on the compositor so its timing is independent of WebGL frame cost.
  const crossing=shutter.animate([
    {opacity:1,offset:0,easing:'ease-in-out'},
    {opacity:0,offset:fadeInEnd/duration},
    {opacity:0,offset:fadeOutStart/duration,easing:'ease-in-out'},
    {opacity:1,offset:fadeOutEnd/duration},
    {opacity:1,offset:1}
  ],{duration:duration*1000,iterations:Infinity,fill:'both'});
  function updatePlayback(){
    if(paused||document.hidden) crossing.pause();
    else crossing.play();
  }
  if(paused)crossing.currentTime=1300;
  updatePlayback();
  let cycle=0, last=performance.now(), pointer=null, anchor=0, drag=0, look=0, lift=0, zoom=defaultZoom;
  let touchReturning=false;
  const resize=()=>passage.resize(canvas.clientWidth,canvas.clientHeight,devicePixelRatio);
  resize();
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  addEventListener('resize',resize);
  const touch=touchControls(()=>({look,lift,zoom}),view=>{
    drag=view.steer;look=view.look;lift=view.lift;zoom=view.zoom;
    touchReturning=view.returning;
  },()=>({width:canvas.clientWidth,height:canvas.clientHeight}));
  const left=k=>k==='KeyA'||k==='ArrowLeft';
  const right=k=>k==='KeyD'||k==='ArrowRight';
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(left(e.code)||right(e.code)||['KeyQ','KeyE','KeyW','KeyS','ArrowUp','ArrowDown'].includes(e.code)){ e.preventDefault();keys.add(e.code); }
    if(['KeyQ','KeyE','KeyW','KeyS','ArrowUp','ArrowDown'].includes(e.code))touchReturning=false;
    if(['Equal','NumpadAdd','Minus','NumpadSubtract','Digit0','Numpad0'].includes(e.code)){
      e.preventDefault();
      if(e.code==='Digit0'||e.code==='Numpad0')zoom=defaultZoom;
      else zoom=clampZoom(zoom+(['Equal','NumpadAdd'].includes(e.code)?.055:-.055));
    }
    if(e.repeat)return;
    if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();paused=!paused;updatePlayback();}
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  canvas.onpointerdown=e=>{
    if(e.pointerType!=='mouse'){
      touch.start(e.pointerId,e.clientX,e.clientY);
      canvas.setPointerCapture(e.pointerId);return;
    }
    if(pointer!==null||e.button!==0)return;
    pointer=e.pointerId; anchor=e.clientX; drag=0;
    canvas.focus({preventScroll:true}); canvas.setPointerCapture(pointer);
  };
  canvas.onpointermove=e=>{
    if(e.pointerType!=='mouse'){touch.move(e.pointerId,e.clientX,e.clientY);return;}
    touchReturning=false;
    if(pointer===null&&e.pointerType==='mouse'){
      look=(.5-e.clientX/innerWidth)*.72;
      lift=(e.clientY/innerHeight-.5)*1.4;
    }
    if(e.pointerId===pointer)drag=Math.max(-1,Math.min(1,(e.clientX-anchor)/Math.min(96,innerWidth*.17)));
  };
  canvas.onpointerleave=e=>{if(e.pointerType==='mouse'&&pointer===null){look=0;lift=0;}};
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
    zoom=clampZoom(zoom-Math.max(-240,Math.min(240,pixels))*.0007);
  },{passive:false});
  function release(){pointer=null;drag=0;touch.reset();}
  canvas.onpointerup=e=>{
    if(e.pointerType!=='mouse')touch.end(e.pointerId);
    else if(e.pointerId===pointer)release();
  };
  canvas.onpointercancel=canvas.onpointerup;
  canvas.onlostpointercapture=e=>{
    if(e.pointerType!=='mouse')touch.end(e.pointerId);
    else if(e.pointerId===pointer)release();
  };
  addEventListener('blur',()=>{keys.clear();release();});
  document.addEventListener('visibilitychange',()=>{last=performance.now();keys.clear();release();updatePlayback();});
  function animate(now){
    const elapsed=Math.max(0,(now-last)*.001);
    last=now;
    if(!document.hidden){
      const playhead=Number(crossing.currentTime)*.001;
      const nextCycle=Math.floor(playhead/duration);
      if(nextCycle!==cycle){cycle=nextCycle;passage.reset();}
      const time=playhead%duration;
      const port=keys.has('KeyA')||keys.has('ArrowLeft');
      const starboard=keys.has('KeyD')||keys.has('ArrowRight');
      const steer=Math.max(-1,Math.min(1,Number(starboard)-Number(port)+drag));
      const orbitInput=keys.has('KeyQ')?-1:keys.has('KeyE')?1:look;
      const liftInput=keys.has('KeyW')||keys.has('ArrowUp')?1:keys.has('KeyS')||keys.has('ArrowDown')?-1:lift;
      passage.frame(time,paused?0:Math.min(elapsed,.10),steer,orbitInput,zoom,Math.min(elapsed,.10),liftInput,playhead,touchReturning);
    }
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}
start().catch(error=>{
  console.error(error);
  const message=document.querySelector('#failure');message.hidden=false;
  message.textContent='This crossing needs WebGL 2. Enable graphics acceleration in your browser and reload.';
});
