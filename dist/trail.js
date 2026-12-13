import {levelOf} from './engine.js'

const chunkSize=192
const trailCache=new WeakMap()

function trace(frames,start,end){
  const first=frames[start]
  const path=new Path2D()
  path.moveTo(first.x,first.y)
  for(let i=start+1;i<=end;i++)path.lineTo(frames[i].x,frames[i].y)
  return path
}

function bounds(frames,start,end){
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
  for(let i=start;i<=end;i++){
    const {x,y}=frames[i]
    left=Math.min(left,x)
    right=Math.max(right,x)
    top=Math.min(top,y)
    bottom=Math.max(bottom,y)
  }
  return {left,right,top,bottom}
}

function highlight(path,frames,start,end,id){
  for(let i=start+1;i<=end;i++){
    if(levelOf(frames[i],id)<=.02)continue
    path.moveTo(frames[i-1].x,frames[i-1].y)
    path.lineTo(frames[i].x,frames[i].y)
  }
}

// Completed sections stay in world coordinates. Only the unfinished section
// needs rebuilding as playback advances or the timeline is scrubbed.
export function drawTrail(ctx,run,at,point,cam,width,height,color,focus=-1,accent){
  if(at<=0)return
  const frames=run.frames
  const end=Math.min(Math.floor(at),frames.length-1)
  const complete=Math.floor(end/chunkSize)
  let cached=trailCache.get(run)
  if(!cached){cached=[];trailCache.set(run,cached)}
  while(cached.length<complete){
    const start=cached.length*chunkSize
    const stop=start+chunkSize
    cached.push({...bounds(frames,start,stop),path:trace(frames,start,stop)})
  }

  const z=cam.zoom
  const left=cam.x-(width*.5+4)/z,right=cam.x+(width*.5+4)/z
  const top=cam.y-(height*.48+4)/z,bottom=cam.y+(height*.52+4)/z
  ctx.save()
  ctx.translate(-point.x*z,-point.y*z)
  ctx.scale(z,z)
  ctx.lineWidth=1.6/z
  ctx.lineCap=ctx.lineJoin='round'
  ctx.strokeStyle=color

  const emphasized=accent?new Path2D():null
  for(let i=0;i<complete;i++){
    const section=cached[i]
    if(section.right<left||section.left>right||section.bottom<top||section.top>bottom)continue
    ctx.stroke(section.path)
    if(emphasized)highlight(emphasized,frames,i*chunkSize,(i+1)*chunkSize,focus)
  }

  const tail=trace(frames,complete*chunkSize,end)
  tail.lineTo(point.x,point.y)
  ctx.stroke(tail)
  if(emphasized){
    highlight(emphasized,frames,complete*chunkSize,end,focus)
    if(levelOf(frames[end],focus)>.02){
      emphasized.moveTo(frames[end].x,frames[end].y)
      emphasized.lineTo(point.x,point.y)
    }
    ctx.strokeStyle=accent
    ctx.lineWidth=2.1/z
    ctx.stroke(emphasized)
  }
  ctx.restore()
}
