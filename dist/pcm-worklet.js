class ReplayCapture extends AudioWorkletProcessor {
  constructor(){
    super()
    this.take=null
    this.chunk=new Int16Array(2400)
    this.reset()
    this.port.onmessage=({data})=>{
      this.flush()
      if('take' in data){this.take=data.take;this.reset()}
      if('flush' in data)this.port.postMessage({flushed:data.flush})
    }
  }

  reset(){
    this.used=0
    this.phase=0
    this.sum=0
    this.count=0
  }

  flush(){
    if(this.take===null||!this.used)return
    const samples=this.chunk.slice(0,this.used)
    this.port.postMessage({take:this.take,samples},[samples.buffer])
    this.used=0
  }

  process(inputs){
    const mono=inputs[0]?.[0]
    if(this.take===null||!mono)return true
    for(const value of mono){
      this.sum+=value
      this.count++
      this.phase+=24000
      if(this.phase<sampleRate)continue
      this.phase-=sampleRate
      const point=Math.max(-1,Math.min(1,this.sum/this.count))
      this.chunk[this.used++]=Math.round(point*(point<0?32768:32767))
      this.sum=0
      this.count=0
      if(this.used===this.chunk.length)this.flush()
    }
    return true
  }
}
registerProcessor('replay-capture',ReplayCapture)
