export const audioRate=24000

function wavHeader(samples){
  const header=new ArrayBuffer(44), view=new DataView(header)
  const word=(offset,value)=>[...value].forEach((c,i)=>view.setUint8(offset+i,c.charCodeAt(0)))
  word(0,'RIFF');view.setUint32(4,36+samples*2,true)
  word(8,'WAVE');word(12,'fmt ');view.setUint32(16,16,true)
  view.setUint16(20,1,true);view.setUint16(22,1,true)
  view.setUint32(24,audioRate,true);view.setUint32(28,audioRate*2,true)
  view.setUint16(32,2,true);view.setUint16(34,16,true)
  word(36,'data');view.setUint32(40,samples*2,true)
  return header
}

export function assembleAudio(takes,limit){
  const timeline=takes.filter(take=>take.chunks.length&&take.start<limit)
  if(!timeline.length)return
  const offset=timeline[0].start
  const parts=[],sources=[]
  const silence=new Int16Array(audioRate)
  let cursor=offset
  for(let i=0;i<timeline.length;i++){
    const {start,names,chunks}=timeline[i]
    const stop=Math.min(limit,timeline[i+1]?.start??limit)
    if(start>=stop)continue
    while(cursor<start){
      const count=Math.min(silence.length,start-cursor)
      parts.push(silence.subarray(0,count));cursor+=count
    }
    for(const chunk of chunks){
      const count=Math.min(chunk.length,stop-cursor)
      if(count<=0)break
      parts.push(chunk.subarray(0,count));cursor+=count
    }
    if(cursor>start)sources.push({start:start/audioRate,end:cursor/audioRate,names})
  }
  if(cursor===offset)return
  return {
    blob:new Blob([wavHeader(cursor-offset),...parts],{type:'audio/wav'}),
    offset:offset/audioRate,duration:(cursor-offset)/audioRate,sources
  }
}

export function sourceNamesAt(audio,time){
  return audio?.sources.find(span=>time>=span.start&&time<span.end)?.names??[]
}

export class ReplayAudio {
  constructor(element,onBlocked){
    this.element=element
    this.onBlocked=onBlocked
    this.loading=false
  }

  load(track){
    this.close()
    this.track=track
    if(!track?.blob)return
    this.url=URL.createObjectURL(track.blob)
    this.element.src=this.url
    this.element.muted=false
  }

  close(){
    this.element.pause()
    this.track=null
    this.blocked=false
    this.loading=false
    if(this.url){
      this.element.removeAttribute('src')
      this.element.load()
      URL.revokeObjectURL(this.url)
      this.url=null
    }
  }

  sync(time,playing,rate,force=false){
    if(!this.track?.blob)return
    const media=this.element
    const target=time-this.track.offset
    const inside=target>=0&&target<this.track.duration
    if(force)this.blocked=false
    if(!inside||!playing)media.pause()
    if(media.readyState&&(force||Math.abs(media.currentTime-target)>.20)){
      media.currentTime=Math.max(0,Math.min(target,this.track.duration))
    }
    if(media.playbackRate!==rate)media.playbackRate=rate
    if(inside&&playing&&media.paused&&!this.loading&&!this.blocked){
      this.loading=true
      const track=this.track
      media.play().catch(error=>{
        if(error.name==='AbortError'||track!==this.track)return
        this.blocked=true
        this.onBlocked()
      }).finally(()=>{if(track===this.track)this.loading=false})
    }
  }
}
