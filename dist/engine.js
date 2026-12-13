import {bands,bearing} from './directions.js'

// World coordinates never depend on viewport or camera position.
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const RAD=Math.PI/180
export const HZ=24
export const presets=[-36,-169,-132,20,104]
export function newRun(demo=false){
  return {id:Date.now(),demo, sounds:[],frames:[{x:0,y:0,a:[]}],totals:[]}
}
export function assign(run,source,name,bearing){
  let i=run.sounds.findIndex(s=>s.source===source&&s.name===name)
  if(i!==-1)return i
  const angles=run.sounds.map(s=>(s.angle+360)%360).sort((a,b)=>a-b)
  let angle=Number.isFinite(bearing)?bearing:presets[angles.length]
  if(angle===undefined){
    let gap=0
    for(let j=0;j<angles.length;j++){
      const d=(angles[j+1]??angles[0]+360)-angles[j]
      if(d>gap){gap=d;angle=(angles[j]+d*.5)%360}
    }
  }
  run.sounds.push({source,name,angle})
  run.totals.push(0)
  return run.sounds.length-1
}
export function advance(run,vel,levels,speed=1,meters){
  let dx=0,dy=0
  const a=[]
  for(let i=0;i<levels.length;i++){
    if(!levels[i])continue
    const strength=clamp(levels[i])
    const theta=run.sounds[i].angle*RAD
    dx+=strength*Math.cos(theta);dy+=strength*Math.sin(theta)
    a.push(i,Math.round(255*strength))
    run.totals[i]+=strength/HZ
  }
  // Viscous damping. Opposing sources cancel, a sustained source keeps pulling.
  const scale=150*speed/Math.max(1,Math.hypot(dx,dy)/1.45)
  vel.x+=(dx*scale-vel.x)*.195
  vel.y+=(dy*scale-vel.y)*.195
  const last=run.frames[run.frames.length-1]
  const frame={x:last.x+vel.x/HZ,y:last.y+vel.y/HZ,a}
  // Optional packed intensity measurements. The original audio is discarded.
  if(meters!==undefined)frame.e=meters
  run.frames.push(frame)
}
export function unpack(frame){
  const a=[]
  for(let i=0;i<frame.a.length;i+=2)a[frame.a[i]]=frame.a[i+1]/255
  return a
}
export function levelOf(frame,id){
  for(let i=0;i<frame.a.length;i+=2)if(frame.a[i]===id)return frame.a[i+1]/255
  return 0
}
export function sample(run,at){
  const k=clamp(Math.floor(at),0,run.frames.length-1),a=run.frames[k]
  const b=run.frames[k+1]||a,f=clamp(at-k)
  const levels=unpack(a)
  if(f){
    const next=unpack(b)
    for(let i=0;i<Math.max(levels.length,next.length);i++)levels[i]=(levels[i]||0)*(1-f)+(next[i]||0)*f
  }
  return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,levels}
}
export const initial=[.98,.52,.72,.78,.365]
// A silent, precomputed example made with the same vector integrator as live input.
export function example(){
  const run=newRun(true),v={x:0,y:0}
  ;[['device',0],['mic',3],['mic',4],['mic',1],['device',2]].forEach(([source,band])=>assign(run,source,bands[band].name,bearing(source,band)))
  const keys=[
    [0,.5,.18,.1,.6,.58],[1.4,.72,.18,.1,.54,.61],[2.6,.43,.13,.18,.61,.1],
    [3.6,.98,.24,.38,.17,.08],[4.5,.81,.09,.16,.48,.22],
    [5.35,.3,.15,.09,.65,.72],[6.25,.28,.32,.1,.67,.22],
    [7.45,.9,.12,.34,.28,.08],[8.1,.86,.35,.55,.42,.12],[8.55,...initial]
  ]
  let j=1
  for(let k=1;k<=Math.round(keys.at(-1)[0]*HZ);k++){
    const t=k/HZ
    if(t>keys[j][0]&&j+1<keys.length)j++
    const a=keys[j-1],b=keys[j],f=clamp((t-a[0])/(b[0]-a[0]))
    const l=initial.map((_,i)=>a[i+1]*(1-f)+b[i+1]*f)
    advance(run,v,l,.78)
  }
  return {run,vel:v}
}
export function demonstration(t){
  const f=clamp(t)
  return initial.map((v,i)=>{
    const changing=.56+.36*Math.cos(t*(1.14+.24*i)+i*1.47)+.1*Math.sin(t*3.5+i)
    return clamp(v*(1-f)+changing*f,.08,.99)
  })
}
export function newCamera(){return {x:0,y:0,zoom:1,follow:false,free:false}}
export function adjust(cam,p,w,h,dt){
  if(cam.free)return
  const dx=(p.x-cam.x)*cam.zoom,dy=(p.y-cam.y)*cam.zoom
  // As soon as the sound field meets a screen edge, ease into tracking.
  const r=Math.min(w*(w<=640?.405:.32),h*.34,400)
  if(!cam.follow&&(Math.abs(dx)>Math.max(28,w*.5-r)||Math.abs(dy)>Math.max(32,h*.46-r)))cam.follow=true
  if(cam.follow){
    const easing=1-Math.exp(-dt*5)
    cam.x+=(p.x-cam.x)*easing
    cam.y+=(p.y-cam.y)*easing
  }
}
