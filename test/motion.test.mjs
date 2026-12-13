import test from 'node:test'
import assert from 'node:assert/strict'
import {adjust, advance, assign, example, newCamera, newRun, sample, HZ} from '../dist/engine.js'

test('each distinct detected sound and input pair gets one unused direction',()=>{
  const run=newRun()
  const voice=assign(run,'mic','Voz')
  assert.equal(voice,assign(run,'mic','Voz'))
  assert.notEqual(voice,assign(run,'device','Voz'))
  for(let i=0;i<550;i++)assign(run,'mic',String(i))
  const angles=run.sounds.map(s=>(s.angle+360)%360)
  assert.equal(new Set(angles).size,run.sounds.length)
  assert.equal(voice,assign(run,'mic','Voz'))
})
test('opposing stimuli cancel, intensity scales velocity and silence damps movement',()=>{
  const r=newRun(),v={x:0,y:0}
  assign(r,'mic','Palmas');assign(r,'device','Música')
  r.sounds[0].angle=0;r.sounds[1].angle=180
  for(let i=0;i<240;i++)advance(r,v,[.6,.6])
  assert.ok(Math.hypot(v.x,v.y)<1e-8)
  for(let i=0;i<240;i++)advance(r,v,[.8,.4])
  assert.ok(Math.abs(v.x-60)<1e-8)
  assert.ok(Math.abs(r.totals[0]-14)<1e-8)
  assert.ok(Math.abs(r.totals[1]-10)<1e-8)
  for(let i=0;i<240;i++)advance(r,v,[])
  assert.ok(Math.abs(v.x)<1e-8)
})
test('recorded sparse frames interpolate including a new sound appearing',()=>{
  const r=newRun(),v={x:0,y:0}
  assign(r,'mic','Voz');assign(r,'device','Tom')
  advance(r,v,[1,0])
  advance(r,v,[0,1])
  const p=sample(r,1.5)
  assert.deepEqual(p.levels,[.5,.5])
  assert.equal(p.x,(r.frames[1].x+r.frames[2].x)/2)
})
test('camera takes over at the edge and keeps the point visible throughout a long run',()=>{
  for(const [w,h] of [[320,568],[390,844],[1024,768],[1920,1080]]){
    for(let angle=0;angle<360;angle+=30){
      const r=newRun(),v={x:0,y:0},cam=newCamera()
      assign(r,'device','Tom');r.sounds[0].angle=angle
      for(let i=0;i<HZ*36;i++){
        advance(r,v,[1],2)
        const p=r.frames.at(-1)
        adjust(cam,p,w,h,1/HZ)
        assert.ok(Math.abs(p.x-cam.x)<w/2-10)
        assert.ok(Math.abs(p.y-cam.y)<h*.48-10)
      }
      assert.ok(cam.follow)
    }
  }
})
test('the example is reproducible and has no captured audio',()=>{
 const {run}=example()
 assert.deepEqual(run.frames,example().run.frames)
 assert.deepEqual(Object.keys(run.frames[2]),['x','y','a'])
 assert.deepEqual(run.sounds.map(s=>s.source),['device','mic','mic','mic','device'])
})
test('microphone and screen tracks are independent, muted on pause, and released on stop',async()=>{
  const {Inputs}=await import('../dist/input.js')
  const track=()=>({enabled:true,stopped:false,stop(){this.stopped=true}})
  const fakeStream=(audio=[],video=[])=>({
    getTracks:()=>[...audio,...video],getVideoTracks:()=>video,getAudioTracks:()=>audio
  })
  const mic=track(),sound=track(),screen=track(),badScreen=track()
  let capture=fakeStream([sound],[screen])
  const mediaDevices={getUserMedia:async()=>fakeStream([mic]),getDisplayMedia:async()=>capture}
  Object.defineProperty(navigator,'mediaDevices',{value:mediaDevices,configurable:true})
  globalThis.MediaStream=class { constructor(tracks){this.tracks=tracks} }
  const node=()=>({connect(output){return output},disconnect(){}})
  const changes=[]
  const inputs=new Inputs((kind,on)=>changes.push([kind,on]),()=>{})
  inputs.init=()=>{}
  inputs.context={
    resume:async()=>{},createAnalyser:()=>({...node(),frequencyBinCount:1024}),
    createGain:()=>({...node(),gain:{value:1}}),destination:node(),createMediaStreamSource:stream=>{assert.equal(stream.tracks.length,1);return node()}
  }
  await inputs.start('mic')
  await inputs.start('device')
  assert.equal(inputs.count,2)
  assert.equal(screen.enabled,false)
  inputs.pause(true)
  assert.ok(!mic.enabled&&!sound.enabled)
  inputs.pause(false)
  assert.ok(mic.enabled&&sound.enabled)
  screen.onended()
  assert.ok(sound.stopped&&screen.stopped&&!mic.stopped)
  assert.equal(inputs.count,1)
  capture=fakeStream([],[badScreen])
  await assert.rejects(inputs.start('device'),/audio-required/)
  assert.equal(badScreen.stopped,true)
  inputs.stop('mic')
  assert.equal(mic.stopped,true)
  assert.equal(inputs.count,0)
  assert.deepEqual(changes,[['mic',true],['device',true],['device',false],['mic',false]])
  delete navigator.mediaDevices
  delete globalThis.MediaStream
})
