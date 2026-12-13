import {clamp} from './engine.js'
import {bands,bearing,bandEnergy,estimateITDLateral,estimateILDLateral,duplexLateral,stereoBearing} from './directions.js'
import {envelope} from './waves.js'

export class Inputs {
  constructor(change){
    this.active={}
    this.change=change
  }

  get count(){return Object.keys(this.active).length}

  init(){
    const Context=window.AudioContext||window.webkitAudioContext
    if(!this.context)this.context=new Context()
    this.context.resume().catch(()=>{})
  }

  async start(type,file){
    this.init()
    const context=this.context
    const isBufferPreset=Boolean(file&&typeof file.createBuffer==='function')
    let stream,element,url,node,analyser,silent,stereoBus,splitter,analyserL,analyserR,buffer,bufferSource,startedAt=0
    let name=file?.name||(type==='mic'?'Microfone':'Áudio do dispositivo')
    try{
      if(isBufferPreset){
        node=context.createGain()
        node.gain.value=1
        buffer=file.createBuffer(context)
      }else if(file){
        element=new Audio()
        element.playsInline=true
        element.src=url=URL.createObjectURL(file)
        node=context.createMediaElementSource(element)
      }else{
        stream=type==='mic'
          ? await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,autoGainControl:false,noiseSuppression:false,channelCount:{ideal:2}},video:false})
          : await navigator.mediaDevices.getDisplayMedia({video:true,audio:true,systemAudio:'include',preferCurrentTab:false})
        const surface=stream.getVideoTracks()[0]?.getSettings?.().displaySurface
        if(surface==='browser')name='Aba compartilhada'
        else if(surface==='window')name='Janela compartilhada'
        else if(surface==='monitor')name='Tela compartilhada'
        for(const track of stream.getVideoTracks())track.enabled=false
        if(!stream.getAudioTracks().length)throw new Error('audio-required')
        node=context.createMediaStreamSource(new MediaStream(stream.getAudioTracks()))
      }

      analyser=context.createAnalyser()
      analyser.fftSize=4096
      analyser.smoothingTimeConstant=.30
      node.connect(analyser)

      if(typeof context.createChannelSplitter==='function'){
        stereoBus=context.createGain()
        stereoBus.gain.value=1
        stereoBus.channelCount=2
        stereoBus.channelCountMode='explicit'
        stereoBus.channelInterpretation='speakers'
        splitter=context.createChannelSplitter(2)
        analyserL=context.createAnalyser()
        analyserR=context.createAnalyser()
        for(const channelAnalyser of [analyserL,analyserR]){
          channelAnalyser.fftSize=4096
          channelAnalyser.smoothingTimeConstant=.30
        }
        node.connect(stereoBus)
        stereoBus.connect(splitter)
        splitter.connect(analyserL,0)
        splitter.connect(analyserR,1)
      }

      if(isBufferPreset){
        analyser.connect(context.destination)
        if(analyserL&&analyserR){
          silent=context.createGain()
          silent.gain.value=0
          analyserL.connect(silent)
          analyserR.connect(silent)
          silent.connect(context.destination)
        }
        await context.resume()
        bufferSource=context.createBufferSource()
        bufferSource.buffer=buffer
        bufferSource.connect(node)
        startedAt=context.currentTime||0
        bufferSource.start(0)
      }else if(element){
        analyser.connect(context.destination)
        if(analyserL&&analyserR){
          silent=context.createGain()
          silent.gain.value=0
          analyserL.connect(silent)
          analyserR.connect(silent)
          silent.connect(context.destination)
        }
        await element.play()
        await context.resume()
      }else{
        // Pull analysis through the audio graph without monitoring the input.
        silent=context.createGain()
        silent.gain.value=0
        analyser.connect(silent).connect(context.destination)
        if(analyserL&&analyserR){
          analyserL.connect(silent)
          analyserR.connect(silent)
        }
        await context.resume()
      }

      const input={name,stream,element,node,url,analyser,silent,stereoBus,splitter,analyserL,analyserR,
        buffer,bufferSource,startedAt,offset:0,amp:0,meter:0,
        data:new Float32Array(analyser.fftSize),spectrum:new Float32Array(analyser.frequencyBinCount),
        dataL:analyserL?new Float32Array(analyserL.fftSize):null,
        dataR:analyserR?new Float32Array(analyserR.fftSize):null,
        specL:analyserL?new Float32Array(analyserL.frequencyBinCount):null,
        specR:analyserR?new Float32Array(analyserR.frequencyBinCount):null}
      this.stop(type,false)
      this.active[type]=input
      const ended=()=>{if(this.active[type]===input)this.stop(type)}
      stream?.getTracks().forEach(track=>track.onended=ended)
      if(element)element.onended=ended
      if(bufferSource){
        const startedSource=bufferSource
        startedSource.onended=()=>{
          if(this.active[type]===input&&input.bufferSource===startedSource&&!this.paused)this.stop(type)
        }
      }
      this.change(type,true)
    }catch(error){
      if(bufferSource){
        bufferSource.onended=null
        try{bufferSource.stop()}catch{}
        bufferSource.disconnect()
      }
      stream?.getTracks().forEach(track=>track.stop())
      element?.pause()
      node?.disconnect()
      stereoBus?.disconnect()
      splitter?.disconnect()
      analyser?.disconnect()
      analyserL?.disconnect()
      analyserR?.disconnect()
      silent?.disconnect()
      if(url)URL.revokeObjectURL(url)
      throw error
    }
  }

  stop(type,notify=true){
    const input=this.active[type]
    if(!input)return
    delete this.active[type]
    if(input.bufferSource){
      input.bufferSource.onended=null
      try{input.bufferSource.stop()}catch{}
      input.bufferSource.disconnect()
      input.bufferSource=null
    }
    input.stream?.getTracks().forEach(track=>{track.onended=null;track.stop()})
    if(input.element){
      input.element.onended=null
      input.element.pause()
      URL.revokeObjectURL(input.url)
    }
    input.node.disconnect()
    input.stereoBus?.disconnect()
    input.splitter?.disconnect()
    input.analyser.disconnect()
    input.analyserL?.disconnect()
    input.analyserR?.disconnect()
    input.silent?.disconnect()
    if(notify)this.change(type,false)
  }

  pause(paused){
    this.paused=paused
    for(const [source,input] of Object.entries(this.active)){
      input.stream?.getAudioTracks().forEach(track=>track.enabled=!paused)
      if(input.element){
        if(paused)input.element.pause()
        else input.element.play().catch(()=>{if(this.active[source]===input)this.stop(source)})
      }
      if(input.buffer){
        const now=this.context?.currentTime||0
        if(paused&&input.bufferSource){
          input.offset=Math.min(input.buffer.duration,input.offset+Math.max(0,now-input.startedAt))
          input.bufferSource.onended=null
          try{input.bufferSource.stop()}catch{}
          input.bufferSource.disconnect()
          input.bufferSource=null
        }else if(!paused&&!input.bufferSource){
          if(input.offset>=input.buffer.duration){this.stop(source);continue}
          const src=this.context.createBufferSource()
          src.buffer=input.buffer
          src.connect(input.node)
          src.onended=()=>{
            if(this.active[source]===input&&input.bufferSource===src&&!this.paused)this.stop(source)
          }
          input.bufferSource=src
          input.startedAt=now
          src.start(0,input.offset)
        }
      }
      if(paused){input.amp=0;input.meter=0}
    }
    if(!paused)this.context?.resume().catch(()=>{})
  }

  sample(sensitivity){
    if(this.paused)return []
    const gain=10**((sensitivity-50)/40)
    const values=[]
    for(const [source,input] of Object.entries(this.active)){
      input.analyser.getFloatTimeDomainData(input.data)
      let power=0
      for(const value of input.data)power+=value*value
      const rms=Math.sqrt(power/input.data.length)
      input.meter=envelope(input.data,gain)
      input.amp=Math.sqrt(clamp((rms*gain-.002)*7.5))
      if(input.amp<=.025)continue
      input.analyser.getFloatFrequencyData(input.spectrum)
      const rate=this.context.sampleRate
      const powers=bandEnergy(input.spectrum,rate)
      const total=powers.reduce((sum,value)=>sum+value,0)
      if(!total)continue

      let powersL=null,powersR=null,itd=null
      if(input.analyserL&&input.analyserR&&input.dataL&&input.dataR&&input.specL&&input.specR){
        input.analyserL.getFloatTimeDomainData(input.dataL)
        input.analyserR.getFloatTimeDomainData(input.dataR)
        let diffPower=0,sumPower=0
        for(let k=0;k<input.dataL.length;k++){
          const l=input.dataL[k],r=input.dataR[k],d=l-r
          diffPower+=d*d
          sumPower+=l*l+r*r
        }
        if(sumPower>1e-10&&diffPower/sumPower>1e-4){
          input.analyserL.getFloatFrequencyData(input.specL)
          input.analyserR.getFloatFrequencyData(input.specR)
          powersL=bandEnergy(input.specL,rate)
          powersR=bandEnergy(input.specR,rate)
          itd=estimateITDLateral(input.dataL,input.dataR,rate)
        }
      }

      for(let i=0;i<bands.length;i++){
        const share=powers[i]/total
        if(share<.036)continue
        const v=input.amp*share**.67
        if(v<=.026)continue
        if(powersL&&powersR){
          const ild=estimateILDLateral(powersL[i],powersR[i])
          const lat=duplexLateral(i,ild,itd.lateral,itd.confidence)
          const res=stereoBearing(source,i,lat)
          values.push({
            source,
            name:res.isStereoLateral?bands[i].name+' · '+res.label:bands[i].name,
            angle:res.angle,
            v
          })
        }else{
          values.push({source,name:bands[i].name,angle:bearing(source,i),v})
        }
      }
    }
    return values
  }
}
