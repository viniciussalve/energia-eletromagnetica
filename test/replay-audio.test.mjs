import test from 'node:test'
import assert from 'node:assert/strict'
import {assembleAudio,sourceNamesAt} from '../dist/replay-audio.js'

test('audio starts at its actual recording offset and clips to the saved timeline',async()=>{
  const audio=assembleAudio([
    {start:24000,names:['Microfone'],chunks:[Int16Array.of(100,200,300)]},
    {start:24005,names:['chuva.wav'],chunks:[Int16Array.of(700,800,900)]}
  ],24007)
  const bytes=await audio.blob.arrayBuffer()
  assert.equal(new TextDecoder().decode(bytes.slice(0,4)),'RIFF')
  assert.equal(new DataView(bytes).getUint32(24,true),24000)
  assert.equal(audio.offset,1)
  assert.deepEqual(Array.from(new Int16Array(bytes,44)),[100,200,300,0,0,700,800])
  assert.deepEqual(sourceNamesAt(audio,1),['Microfone'])
  assert.deepEqual(sourceNamesAt(audio,1+4/24000),[])
  assert.deepEqual(sourceNamesAt(audio,1+6/24000),['chuva.wav'])
})

test('overlapping audio takes do not shift the next source or extend the replay',async()=>{
  const audio=assembleAudio([
    {start:0,names:['Microfone'],chunks:[Int16Array.of(1,2,3,4)]},
    {start:2,names:['Aba compartilhada'],chunks:[Int16Array.of(8,9,10)]}
  ],4)
  assert.deepEqual(Array.from(new Int16Array(await audio.blob.arrayBuffer(),44)),[1,2,8,9])
  assert.equal(assembleAudio([],4),undefined)
  assert.deepEqual(sourceNamesAt(undefined,0),[])
})
