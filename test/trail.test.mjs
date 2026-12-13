import test from 'node:test'
import assert from 'node:assert/strict'
import {drawTrail} from '../dist/trail.js'

class RecordingPath{
  points=[]
  moveTo(x,y){this.points.push([x,y])}
  lineTo(x,y){this.points.push([x,y])}
}
globalThis.Path2D=RecordingPath

test('long trails keep the origin and the playhead clips later segments when rewinding',()=>{
  const run={frames:Array.from({length:1801},(_,x)=>({x,y:0,a:[]}))}
  const cam={x:900,y:0,zoom:.5}
  const strokes=[]
  const ctx={
    save(){},restore(){},translate(){},scale(){},
    stroke(path){strokes.push({style:this.strokeStyle,points:path.points})}
  }
  drawTrail(ctx,run,1800,run.frames[1800],cam,1200,800,'ink')
  assert.deepEqual(strokes[0].points[0],[0,0])
  assert.deepEqual(strokes.at(-1).points.at(-1),[1800,0])
  assert.ok(strokes.every(stroke=>stroke.style==='ink'))
  strokes.length=0
  drawTrail(ctx,run,281.5,{x:281.5,y:0},cam,1200,800,'ink')
  assert.deepEqual(strokes[0].points[0],[0,0])
  assert.deepEqual(strokes.at(-1).points.at(-1),[281.5,0])
  assert.ok(strokes.flatMap(stroke=>stroke.points).every(([x])=>x<=281.5))
})
