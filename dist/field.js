import {clamp} from './engine.js'
import {backgroundOption} from './appearance.js'

export function fieldPosition(cam,point,w,h){
  const repeat=Math.round(clamp(Math.max(w,h)*1.27,1060,2270))*cam.zoom
  return {repeat,
    x:w*.5-(cam.x*.59+point.x*.18)*cam.zoom,
    y:h*.48-(cam.y*.59+point.y*.18)*cam.zoom}
}
const washes=new Map()
function wash(light,background){
  const key=background.id+String(light)
  if(washes.has(key))return washes.get(key)
  // A seamless field of soft color, generated once per theme.
  const size=640,tile=document.createElement('canvas')
  tile.width=tile.height=size
  const c=tile.getContext('2d'),image=c.createImageData(size,size)
  const [paper,green,clay]=light?background.light:background.dark
  const sin=new Float32Array(size),cos=new Float32Array(size),detail=new Float32Array(size)
  for(let i=0;i<size;i++){
    const t=i*Math.PI*2/size
    sin[i]=Math.sin(t);cos[i]=Math.cos(t);detail[i]=Math.sin(t*3+.45)
  }
  let offset=0
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+y)%size,v=(2*x+size-y)%size,k=(x+2*y)%size
    const g=.72*cos[x]+.36*sin[u]+.21*cos[k]+.075*detail[v]+.06*sin[(k+v)%size]
    const q=.64*sin[y]-.57*cos[u]+.32*sin[v]-.11*detail[k]
    const sage=clamp((g-.02)*.75)
    const sand=clamp((q-.12)*.68)*(1-.72*sage)
    const lift=(1.5*Math.sin(9*g+2*q)+1.7*Math.sin(8*q))*(light?1:-1)
    for(let ch=0;ch<3;ch++){
      image.data[offset++]=paper[ch]+(green[ch]-paper[ch])*sage+(clay[ch]-paper[ch])*sand+lift
    }
    image.data[offset++]=255
  }
  c.putImageData(image,0,0)
  washes.set(key,tile)
  return tile
}
export function paintField(c,w,h,cam,point,light,id){
  const background=backgroundOption(id)
  if(background.solid){
    c.fillStyle=background.solid[light?0:1]
    c.fillRect(0,0,w,h)
    return
  }
  const tile=wash(light,background)
  const {x,y,repeat}=fieldPosition(cam,point,w,h)
  const scale=repeat/tile.width
  const dx=(x+.16*repeat)%repeat,dy=(y-.20*repeat)%repeat
  c.save()
  c.translate(dx,dy);c.scale(scale,scale)
  c.fillStyle=c.createPattern(tile,'repeat')
  c.fillRect(-dx/scale-1,-dy/scale-1,w/scale+2,h/scale+2)
  c.restore()
}
