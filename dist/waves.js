import {clamp,levelOf} from './engine.js'

export function envelope(data,gain){
  const half=data.length>>1
  let first=0,second=0
  for(let i=0;i<half;i++)first+=data[i]*data[i]
  for(let i=half;i<data.length;i++)second+=data[i]*data[i]
  const encode=rms=>Math.round(255*clamp(Math.log1p(Math.max(0,rms*gain-.0013)*45)/2.45))
  return encode(Math.sqrt(first/half))|(encode(Math.sqrt(second/(data.length-half)))<<8)
}
export function packMeters(inputs){
  return ((inputs.mic?.meter||0)|((inputs.device?.meter||0)<<16))>>>0
}
export function pulse(run,id,index){
  if(index<0)return 0
  const frame=run.frames[index>>1]
  if(!frame)return 0
  const strength=levelOf(frame,id)
  if(!strength)return 0
  if(frame.e!==undefined){
    const offset=(run.sounds[id].source==='device'?16:0)+(index&1)*8
    return ((frame.e>>>offset)&255)/255*Math.sqrt(strength)
  }
  if(!run.demo)return strength
  const phase=(index+id*241)*12.9867
  const grain=Math.sin(phase)*43758.5453
  const beat=.58+.42*Math.cos(index*(.49+id*.056)+id*3.4)
  return Math.sqrt(strength)*(.12+.88*(grain-Math.floor(grain))**.64)*(.48+.52*beat)
}
