import {newCamera, adjust, sample, HZ} from './engine.js'
import {icon} from './icons.js'
import {draw,palette} from './view.js'
import {sourceNamesAt} from './replay-audio.js'
const $=id=>document.getElementById(id)
const area=$('cinema'),movie=$('video'),seek=$('seekMovie'),download=$('downloadMovie')
let session
function close(){
  if(!session)return
  const s=session;session=null
  if(s.record?.state!=='inactive'&&s.record)s.record.stop()
  s.stream?.getTracks().forEach(t=>t.stop())
  s.audioContext?.close().catch(()=>{})
  s.canvas.remove();movie.pause();movie.removeAttribute('src');movie.load()
  if(s.url)URL.revokeObjectURL(s.url)
  download.removeAttribute('href')
  area.hidden=true
  $('ui').inert=false
  s.done()
}
function caption(canvas,w,time,run,opts){
  const names=sourceNamesAt(run.audio,time)
  if(!names.length)return
  const c=canvas.getContext('2d')
  const ink=palette(opts.light).line
  let label=names.join(' · ')
  if(label.length>120)label=label.slice(0,117)+'…'
  c.save()
  c.font='500 14px Inter, sans-serif'
  c.textAlign='center';c.textBaseline='middle'
  const width=Math.min(w-36,c.measureText(label).width+32)
  const x=(w-width)/2
  c.fillStyle=opts.light?'rgba(255,255,254,.95)':'rgba(40,41,37,.96)'
  c.beginPath()
  if(c.roundRect)c.roundRect(x,18,width,32,16)
  else c.rect(x,18,width,32)
  c.fill()
  c.fillStyle=ink
  c.fillText(label,w/2,34,width-24)
  c.restore()
}

export async function showMovie(run,opts,done,error){
  close()
  const canvas=document.createElement('canvas')
  const s={canvas,done}
  session=s
  const fail=()=>{if(session===s){close();error()}}
  const isPortrait=innerHeight>innerWidth
  const w=isPortrait?432:960,h=isPortrait?768:540
  canvas.width=w*1.5;canvas.height=h*1.5
  const cam=newCamera(),chunks=[]
  const duration=Math.max(1,(run.frames.length-1)/HZ)
  const withAudio=Boolean(run.audio?.blob)
  const formats=withAudio?['video/webm;codecs=vp8,opus','video/mp4','video/webm']:
    ['video/mp4;codecs=avc1.42E01F','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4']
  const mime=formats.find(type=>window.MediaRecorder?.isTypeSupported(type))
  if(!mime||!canvas.captureStream){fail();return}
  area.hidden=false;$('ui').inert=true
  area.classList.add('rendering')
  area.prepend(canvas)
  $('movieMute').hidden=true
  $('closeMovie').focus()
  try{
    draw(canvas,w,h,run,0,cam,opts,true)
    const stream=s.stream=canvas.captureStream(HZ)
    let voice
    if(withAudio){
      const Context=window.AudioContext||window.webkitAudioContext
      const audioContext=s.audioContext=new Context()
      const [wave]=await Promise.all([
        run.audio.blob.arrayBuffer().then(bytes=>audioContext.decodeAudioData(bytes)),
        audioContext.resume()
      ])
      if(session!==s)return
      const destination=audioContext.createMediaStreamDestination()
      voice=audioContext.createBufferSource()
      voice.buffer=wave
      voice.connect(destination)
      for(const track of destination.stream.getAudioTracks())stream.addTrack(track)
    }
    const record=s.record=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4200000})
    record.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
    record.onerror=fail
    record.onstop=()=>{
      if(session!==s)return
      stream.getTracks().forEach(t=>t.stop())
      s.audioContext?.close().catch(()=>{})
      if(!chunks.length){fail();return}
      const url=s.url=URL.createObjectURL(new Blob(chunks,{type:mime.split(';')[0]}))
      movie.muted=!withAudio
      $('movieMute').hidden=!withAudio
      setMovieMute()
      movie.src=url;movie.onerror=fail
      download.href=url
      download.download='vetor-sonoro-'+run.id+(mime.startsWith('video/webm')?'.webm':'.mp4')
      canvas.remove();area.classList.remove('rendering')
      movie.play().catch(()=>{})
    }
    record.start()
    if(voice)voice.start(s.audioContext.currentTime+run.audio.offset)
    let start=performance.now(),last=start
    s.duration=duration
    const frame=now=>{
      if(session!==s||record.state==='inactive')return
      if(record.state==='paused'){requestAnimationFrame(frame);return}
      if(s.skip){start+=s.skip;last+=s.skip;s.skip=0}
      const t=Math.min(duration,(now-start)/1000),at=Math.min(run.frames.length-1,t*HZ)
      adjust(cam,sample(run,at),w,h,(now-last)/1000)
      draw(canvas,w,h,run,at,cam,opts,true)
      if(withAudio)caption(canvas,w,t,run,opts)
      last=now
      document.querySelector('#progress circle').style.strokeDashoffset=100-100*t/duration
      if(t<duration)requestAnimationFrame(frame)
      else record.stop()
    }
    requestAnimationFrame(frame)
  }catch{fail()}
}
function setMovieMute(){
  $('movieMute').innerHTML=icon(movie.muted?'speakerOff':'speaker')
  $('movieMute').setAttribute('aria-label',movie.muted?'Ativar áudio do vídeo':'Silenciar vídeo')
}
$('movieMute').onclick=()=>{movie.muted=!movie.muted;setMovieMute()}
$('closeMovie').onclick=close
function toggle(){if(movie.paused)movie.play().catch(()=>{});else movie.pause()}
$('toggleMovie').onclick=movie.onclick=toggle
movie.onplay=movie.onpause=()=>{
  $('toggleMovie').innerHTML=icon(movie.paused?'play':'pause')
  $('toggleMovie').setAttribute('aria-label',movie.paused?'Reproduzir vídeo':'Pausar vídeo')
}
function length(){return Number.isFinite(movie.duration)?movie.duration:session?.duration||1}
movie.ontimeupdate=()=>{
  seek.value=1000*movie.currentTime/length()
  seek.style.setProperty('--v',seek.value/10+'%')
}
seek.oninput=()=>{movie.currentTime=length()*seek.value/1000}
window.addEventListener('keydown',e=>{
 if(!session)return
 if(e.key==='Escape')close()
 if(e.code==='Space'&&e.target===document.body){e.preventDefault();toggle()}
})
document.addEventListener('visibilitychange',()=>{
 if(!session)return
 const s=session
 if(document.hidden&&s.record?.state==='recording'){s.hold=performance.now();s.record.pause();s.audioContext?.suspend().catch(()=>{})}
 else if(!document.hidden&&s.record?.state==='paused'){s.skip=(s.skip||0)+performance.now()-s.hold;s.record.resume();s.audioContext?.resume().catch(()=>{})}
})
