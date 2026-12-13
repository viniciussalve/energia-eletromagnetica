import {clamp, RAD, sample, HZ} from './engine.js'
import {paintField} from './field.js'
import {customColor} from './appearance.js'
import {pulse} from './waves.js'
import {drawTrail} from './trail.js'
const PI=Math.PI, tau=2*PI
const palettes=[
  {bg:'#1c1d1b',core:'#232421',ink:'251,248,239',mic:'#91d2b5',device:'#f3ad87',line:'#faf8ef',grid:'223,224,208',shadow:'#212220'},
  {bg:'#f7f6f2',core:'#fcfbf8',ink:'51,51,45',mic:'#23795f',device:'#bf5733',line:'#30312c',grid:'102,105,93',shadow:'#faf9f6'}
]
export function palette(light,opts={}){
  const base=palettes[+light]
  return {...base,mic:customColor(opts.micColor,base.mic),device:customColor(opts.deviceColor,base.device)}
}
const rgba=(rgb,a)=>'rgba('+rgb+','+a+')'
function line(c,x,y,x2,y2){c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()}
function circle(c,x,y,r,fill=false){
  c.beginPath();c.arc(x,y,r,0,tau);if(fill)c.fill();else c.stroke()
}
const tileCache=new Map()
function background(c,w,h,cam,P,opts,ratio,p){
  paintField(c,w,h,cam,p,opts.light,opts.background)
  if(!opts.grid)return
  // A few quiet, irregular marks keep the direction of travel legible.
  let step=(w<520?37:47)*cam.zoom
  while(step<27)step*=2
  while(step>55)step/=2
  const n=9,block=step*n
  const key=P.bg+'-'+Math.round(block*ratio)
  let tile=tileCache.get(key)
  if(!tile){
    tile=document.createElement('canvas');tile.width=tile.height=Math.round(block*ratio)
    const t=tile.getContext('2d'),unit=tile.width/n
    let seed=239
    const next=()=>((seed=seed*16807%2147483647)-1)/2147483646
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      if(next()<.22)continue
      const x=(i+.18+.64*next())*unit,y=(j+.18+.64*next())*unit
      t.fillStyle=rgba(P.grid,.12+next()*.20)
      circle(t,x,y,(.6+next()*1.04)*ratio,true)
    }
    if(tileCache.size>10)tileCache.clear()
    tileCache.set(key,tile)
  }
  const bx=(w*.5-cam.x*cam.zoom-step*3.5)%block,by=(h*.48-cam.y*cam.zoom-step*3.5)%block
  c.save();c.translate(bx,by);c.scale(block/tile.width,block/tile.width)
  c.fillStyle=c.createPattern(tile,'repeat')
  c.fillRect(-bx*tile.width/block,-by*tile.width/block,w*tile.width/block,h*tile.width/block)
  c.restore()
}
function scaleRings(c,x,y,r,P){
  c.save()
  c.lineWidth=1
  for(const [scale,alpha] of [[.35,.115],[.68,.092],[1,.068]]){
    c.strokeStyle=rgba(P.grid,alpha)
    circle(c,x,y,r*scale)
  }
  c.restore()
}
function vector(c,len,angle,strength,color,id,run,at,unit,wave){
  if(len<=14)return
  c.save();c.rotate(angle)
  c.lineCap=c.lineJoin='round'
  c.lineWidth=(1.6+strength*1.05)*unit
  c.strokeStyle=color
  const head=(8+strength*3)*unit
  c.beginPath();c.moveTo(13*unit,0);c.lineTo(len,0)
  c.moveTo(len-head,head*.68);c.lineTo(len,0);c.lineTo(len-head,-head*.68)
  c.stroke()
  if(wave&&len>53*unit){
    // As the playhead advances, new bars enter on the side nearest the point.
    const span=Math.min(118*unit,len*.53),spacing=3.8*unit
    const end=at*2+1,newest=Math.floor(end),fraction=end-newest
    const start=len*.54-span*.5
    c.lineWidth=1.95*unit
    c.beginPath()
    for(let i=0;i<=Math.ceil(span/spacing);i++){
      const f=(i+fraction)*spacing/span
      if(f<=0||f>=1)continue
      const position=start+f*span
      const magnitude=pulse(run,id,newest-i)
      const height=unit*(1+Math.sin(f*PI)**1.2*(5+17*strength)*magnitude)
      if(height<1.25*unit)continue
      c.moveTo(position,-height);c.lineTo(position,height)
    }
    c.stroke()
  }
  c.restore()
}
function ball(c,x,y,P,u,light,live,t){
  c.save();c.translate(x,y)
  const r=u*11
  const breath=live?Math.sin(t*3)*.16:0
  c.fillStyle=rgba(P.ink,.085)
  circle(c,0,0,r*(1.82+breath),true)
  // Referência fixa da cabeça em idle: olhar para frente (-90° / cima) e orelhas simétricas
  c.strokeStyle=P.line
  c.lineWidth=Math.max(1.5,u*1.7)
  c.lineCap='round'
  c.beginPath()
  c.arc(-r*.98,0,r*.24,PI*.58,PI*1.42)
  c.stroke()
  c.beginPath()
  c.arc(r*.98,0,r*.24,-PI*.42,PI*.42)
  c.stroke()
  c.fillStyle=P.line
  c.beginPath()
  c.moveTo(0,-r*1.38)
  c.lineTo(r*.38,-r*.82)
  c.lineTo(-r*.38,-r*.82)
  c.closePath()
  c.fill()
  circle(c,0,0,r,true)
  c.restore()
}
export function draw(canvas,w,h,run,at,cam,opts,live,focus=-1){
  const c=canvas.getContext('2d',{alpha:false}),dpr=canvas.width/w,P=palette(opts.light,opts)
  c.setTransform(dpr,0,0,dpr,0,0)
  const p=sample(run,at)
  const x=w*.5+(p.x-cam.x)*cam.zoom,y=h*.48+(p.y-cam.y)*cam.zoom
  const r=Math.min(w*(w<=640?.405:w<860?.35:.306),h*.337,400)
  const u=clamp(r/278,.79,1.13)
  background(c,w,h,cam,P,opts,dpr,p)
  if(opts.radar)scaleRings(c,x,y,r,P)
  c.save();c.translate(x,y)
  drawTrail(c,run,at,p,cam,w,h,rgba(P.ink,.72),focus,P[run.sounds[focus]?.source])
  const hits=[]
  const list=run.sounds.map((sound,i)=>({...sound,i,v:p.levels[i]||0}))
    .filter(sound=>sound.v>.021)
    .sort((a,b)=>a.v-b.v)
  const isSolo=!!run.sounds[focus]
  for(const {i,v,angle,source} of list){
    const rad=angle*RAD,dx=Math.cos(rad),dy=Math.sin(rad)
    const alpha=clamp(.15+v*1.08)*clamp(v*9)*(isSolo&&i!==focus?.16:1)
    let len=r*(.23+.87*Math.sqrt(v))
    if(!cam.free){
      const margin=22
      const limX=(dx>0?w-margin-x:x-margin)/Math.max(.001,Math.abs(dx))
      const inDeck=Math.abs(x+dx*len-w*.5)<(w<620?120:160)+12
      const bottom=inDeck?(opts.deck||0):0
      const limY=(dy>0?h-margin-y-bottom:y-margin)/Math.max(.001,Math.abs(dy))
      len=Math.max(28,Math.min(len,limX,limY))
    }
    c.globalAlpha=alpha
    vector(c,len,rad,v,P[source],i,run,at,u,opts.waves)
    hits.unshift({x:x+dx*len,y:y+dy*len,w:32,h:32,i,x0:x,y0:y,dx,dy,len})
  }
  c.restore()
  ball(c,x,y,P,u,opts.light,live,at/HZ)
  return hits
}
export function miniature(canvas,run,light){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,P=palette(light)
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
  for(const p of run.frames){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y)}
  const z=Math.min((w-36)/(x1-x0||1),(h-30)/(y1-y0||1))
  c.clearRect(0,0,w,h)
  c.lineJoin='round';c.lineCap='round';c.strokeStyle=P.line;c.lineWidth=3
  c.beginPath()
  let x,y
  for(const p of run.frames){x=w/2+(p.x-(x0+x1)/2)*z;y=h/2+(p.y-(y0+y1)/2)*z;c.lineTo(x,y)}
  c.stroke()
  c.fillStyle=P.line;circle(c,x,y,6,true)
}
