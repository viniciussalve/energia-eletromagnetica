import test from 'node:test'
import assert from 'node:assert/strict'
import {Inputs} from '../dist/input.js'
import {assign,newRun} from '../dist/engine.js'

function capture(frequencies,rms=.08,source='mic',rate=48000){
 const input=new Inputs(()=>{})
 const binWidth=rate/4096
 input.context={sampleRate:rate}
 input.active[source]={
   amp:0,labels:[],pending:0,pure:0,data:new Float32Array(4096),spectrum:new Float32Array(2048),
   analyser:{
     getFloatTimeDomainData(samples){samples.fill(rms)},
     getFloatFrequencyData(spectrum){
       spectrum.fill(-Infinity)
       for(const [hz,db] of frequencies)spectrum[Math.round(hz/binWidth)]=db
     }
   }
 }
 return input.sample(50)
}
test('a tone always produces the same direction across capture rates and encounter order',()=>{
 const first=capture([[140,-30]],.08,'mic',44100)[0]
 const second=capture([[140,-30]],.08,'mic',48000)[0]
 const distinct=capture([[3600,-30]])[0]
 assert.ok(first)
 assert.ok(Number.isFinite(first.angle))
 const a=newRun(),b=newRun()
 assign(a,first.source,first.name,first.angle)
 assign(b,distinct.source,distinct.name,distinct.angle)
 assign(b,second.source,second.name,second.angle)
 assert.equal(a.sounds[0].angle,b.sounds[1].angle)
 assert.notEqual(a.sounds[0].angle,b.sounds[0].angle)
})
test('stronger bands show longer arrows and higher volume raises the force',()=>{
 const mix=[[140,-18],[3600,-30]]
 const quiet=capture(mix,.02)
 const loud=capture(mix,.10)
 assert.equal(loud.length,2)
 assert.ok(loud[0].v>loud[1].v)
 assert.ok(loud[0].v>quiet[0].v)
 assert.deepEqual(capture(mix,0),[])
})
test('microphone and device remain distinguishable at the same frequency',()=>{
 const mic=capture([[980,-18]],.08,'mic')[0]
 const device=capture([[980,-18]],.08,'device')[0]
 assert.notEqual(mic.angle,device.angle)
 assert.equal(mic.source,'mic')
 assert.equal(device.source,'device')
})
