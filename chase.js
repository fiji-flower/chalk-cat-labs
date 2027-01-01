/* Chalk runs after the cursor on the home page. Uses the live chalk.js model and engine.js renderer. */
(() => {
"use strict";
const canvas=document.getElementById("cat");
const C=window.AngelChalk,G=window.Tuesday3D;
if(!canvas||!C||!G)return;

const FOV=.74;
const EYE=[0,1.02,-1.92],AIM=[0,.19,0];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const norm=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l];};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];

// Match the engine camera axes so a cursor position maps exactly to a point on the floor.
const fwd=norm(sub(AIM,EYE));
const right=norm(cross([0,1,0],norm(sub(EYE,AIM))));
const up=cross(norm(sub(EYE,AIM)),right);
const tan=Math.tan(FOV/2);

function resize(){
  const dpr=Math.min(2,window.devicePixelRatio||1);
  const w=clamp(Math.round(window.innerWidth*dpr),320,1600);
  const h=clamp(Math.round(window.innerHeight*dpr),240,1100);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
}

resize();
const render=G.renderer(canvas);
canvas.dataset.renderer=render.mode;

// Newest lab rig (spine + hock chains) with the game's walk timings.
const cfg=C.hindLab.defaults();
cfg.rig.chain=true;
C.hindLab.setConfig(cfg);
const hm=C.hindLab.motion();

const world=G.group();
C.build(G,world);
const rig=C.rig();
const root=rig.root;
for(const key of ["cloth","bowl","puddle","litter"])if(rig[key])rig[key].visible=false;

// Soft floor shadow that follows him.
const shadow=G.group();
shadow.dynamic=true;
G.ball(shadow,0,0,0,1,1,1,"#d98bb1",14,7).opacity=.48;
shadow.s=[.20,.010,.12];
world.children.push(shadow);
render.setRoot(world);

const pos={x:0,z:0.42};
let yaw=0,gait=0,running=false,phase=0;
const target={x:0,z:0.42};

function groundPoint(clientX,clientY){
  const w=window.innerWidth||1,h=window.innerHeight||1;
  const nx=(clientX/w)*2-1;
  const ny=1-(clientY/h)*2;
  const asp=canvas.width/Math.max(1,canvas.height);
  const ray=norm([
    fwd[0]+right[0]*nx*tan*asp+up[0]*ny*tan,
    fwd[1]+right[1]*nx*tan*asp+up[1]*ny*tan,
    fwd[2]+right[2]*nx*tan*asp+up[2]*ny*tan
  ]);
  if(ray[1]>=-1e-4)return null;
  const t=-EYE[1]/ray[1];
  return {x:clamp(EYE[0]+ray[0]*t,-1.55,1.55),z:clamp(EYE[2]+ray[2]*t,-.70,.86)};
}
function setPointer(e){
  const p=groundPoint(e.clientX,e.clientY);
  if(p){target.x=p.x;target.z=p.z;}
}
window.addEventListener("pointermove",setPointer,{passive:true});
window.addEventListener("pointerdown",setPointer,{passive:true});
window.addEventListener("resize",()=>{resize();});

function frame(now){
  const dt=Math.min(.05,Math.max(0,(now-frame.last||now)/1000));
  frame.last=now;

  const dx=target.x-pos.x,dz=target.z-pos.z;
  const dist=Math.hypot(dx,dz);
  if(dist>.13)running=true;
  else if(dist<.06)running=false;

  if(running&&dist>.001){
    const speed=hm.walkSpeed*1.08;
    const step=Math.min(dist,speed*dt);
    pos.x+=dx/dist*step;
    pos.z+=dz/dist*step;
    gait+=step;
    // Face the target without snapping around.
    const want=Math.atan2(-dx,-dz);
    yaw+=Math.atan2(Math.sin(want-yaw),Math.cos(want-yaw))*Math.min(1,dt*8.5);
  }
  const stride=hm.stride*(cfg.motion.stride/100);
  phase=running?((gait/stride)%1+1)%1:0;
  const pose=running?"walk":"sit";
  const info=C.hindLab.preview(pose,phase,{airFrac:.55});
  if(!info)return;

  root.p[0]=pos.x;root.p[1]=0;root.p[2]=pos.z;root.r[1]=yaw;
  shadow.p[0]=pos.x;shadow.p[1]=.004;shadow.p[2]=pos.z-.10;
  const lift=running?.012:0;
  shadow.s[0]=.20-lift;shadow.s[2]=.12-lift*.6;

  render.draw(EYE,AIM,{fov:FOV,time:now/1000,density:0});
  requestAnimationFrame(frame);
}
render.draw(EYE,AIM,{fov:FOV,time:0,density:0});
requestAnimationFrame(frame);
})();
