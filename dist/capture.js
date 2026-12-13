import {HZ} from './engine.js'
import {assembleAudio,audioRate} from './replay-audio.js'

export class AudioCapture {
  constructor(onError,onActivity){
    this.onError=onError
    this.onActivity=onActivity
    this.tracks=new WeakMap()
    this.segments=new Map()
    this.flushes=new Map()
    this.serial=0
    this.attached=[]
  }

  get active(){return Boolean(this.current)}

  async prepare(ctx){
    if(!this.nodePromise){
      this.nodePromise=(async()=>{
        await ctx.audioWorklet.addModule('./pcm-worklet.js')
        const node=new AudioWorkletNode(ctx,'replay-capture',{
          numberOfInputs:1,numberOfOutputs:1,channelCount:1,
          channelCountMode:'explicit',outputChannelCount:[1]
        })
        const mute=ctx.createGain()
        mute.gain.value=0
        node.connect(mute).connect(ctx.destination)
        node.port.onmessage=({data})=>{
          if('flushed' in data)this.flushes.get(data.flushed)?.()
          else this.segments.get(data.take)?.chunks.push(data.samples)
        }
        node.onprocessorerror=()=>{
          this.suspend()
          this.onError()
        }
        this.node=node
      })()
    }
    await this.nodePromise
  }

  sync(context,run,inputs,enabled){
    this.request=enabled&&context&&inputs.length?{context,run,inputs}:null
    if(!this.request){
      this.suspend()
      return
    }
    const request=this.request
    this.prepare(context).then(()=>{
      if(this.request!==request)return
      this.switchTo(run,inputs)
    }).catch(()=>{
      if(this.request!==request)return
      this.suspend()
      this.onError()
    })
  }

  suspend(){
    if(!this.current)return
    const previous=this.current
    this.current=null
    for(const source of this.attached){
      try{source.disconnect(this.node)}
      catch(error){if(error.name!=='InvalidAccessError')throw error}
    }
    this.attached=[]
    this.node.port.postMessage({take:null})
    // Keep the old take addressable until the worklet has delivered its final packet.
    this.flush().then(()=>this.segments.delete(previous.take))
    this.onActivity()
  }

  switchTo(run,inputs){
    const nodes=inputs.map(input=>input.analyser)
    if(this.current?.run===run&&nodes.length===this.attached.length&&nodes.every((node,i)=>node===this.attached[i]))return
    this.suspend()
    const take=++this.serial
    const entry={
      start:Math.round((run.frames.length-1)*audioRate/HZ),
      names:[...new Set(inputs.map(input=>input.name))],
      chunks:[]
    }
    if(!this.tracks.has(run))this.tracks.set(run,[])
    this.tracks.get(run).push(entry)
    this.segments.set(take,entry)
    for(const node of nodes)node.connect(this.node)
    this.attached=nodes
    this.current={run,take}
    this.node.port.postMessage({take})
    this.onActivity()
  }

  async flush(){
    if(!this.node)return
    const flush=++this.serial
    await new Promise(resolve=>{
      const finish=()=>{
        clearTimeout(timer)
        this.flushes.delete(flush)
        resolve()
      }
      const timer=setTimeout(finish,1000)
      this.flushes.set(flush,finish)
      this.node.port.postMessage({flush})
    })
  }

  async snapshot(run,end){
    if(!this.tracks.has(run))return
    await this.flush()
    return assembleAudio(this.tracks.get(run),Math.round(end*audioRate/HZ))
  }
}
