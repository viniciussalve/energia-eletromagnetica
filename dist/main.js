import {icon} from './icons.js'
import {newCamera,newRun,assign,advance,example,demonstration,HZ,clamp,sample,adjust,levelOf} from './engine.js'
import {bands,formatHeadAzimuth,headDirectionLabel} from './directions.js'
import {draw,miniature,palette} from './view.js'
import {packMeters} from './waves.js'
import {Inputs} from './input.js'
import {backgrounds} from './appearance.js'
import {AudioCapture} from './capture.js'
import {ReplayAudio,sourceNamesAt} from './replay-audio.js'
import * as archive from './storage.js'
import {showMovie} from './movie.js'
const $=id=>document.getElementById(id),canvas=$('world'),panel=$('panel')
const defaults={light:true,sensitivity:50,speed:50,radar:true,grid:true,waves:true,background:'gradient',micColor:null,deviceColor:null}
const opts={...defaults}
try{Object.assign(opts,JSON.parse(localStorage.getItem('vetor-options')||'{}'))}catch{}
function remember(){try{localStorage.setItem('vetor-options',JSON.stringify(opts))}catch{}}
const setIcon=(el,key,label)=>{el.innerHTML=icon(key);if(label)el.setAttribute('aria-label',label)}
document.querySelectorAll('[data-i]').forEach(el=>setIcon(el,el.dataset.i))
const types=['mic','device']
for(const type of types){
  const meter=$(type).querySelector('.meter')
  for(let i=0;i<7;i++)meter.append(document.createElement('b'))
}
const meterBars=types.map(type=>[...$(type).querySelectorAll('b')])
const inputs=new Inputs(sourceChange)
let recordEnabled=false
const capture=new AudioCapture(()=>{
 recordEnabled=false
 updateRecorder()
 flash(['record','alert'],'Gravação de áudio indisponível neste navegador',true)
},()=>{$('recordDot').hidden=!capture.active})
const replayAudio=new ReplayAudio($('replayAudio'),()=>{
 status('Toque no ícone de som para ouvir a gravação')
})
let state={...example(),cam:newCamera(),elapsed:0,at:0,playing:false,focus:-1}
state.at=state.run.frames.length-1
function framePoint(){return sample(state.run,state.at)}
function initialView(){
 const p=framePoint()
 state.cam={...newCamera(),x:p.x,y:p.y,zoom:clamp(innerWidth/780,.56,1)}
}
initialView()
let liveState=null,open='',hits=[],w=0,h=0,dirty=true,acc=0,lastTime=0,meterTime=-1,chartTime=-1,rate=1,shelf=0
let flashTimer,loading='',pendingMark=0
const isReplay=()=>!!liveState
const isDemo=()=>state.run.demo&&!isReplay()
const runComplete=()=>!isDemo()&&!isReplay()&&!inputs.count&&state.run.frames.length>1
function status(msg){$('status').textContent=msg}
function flash(icons,msg,bad=false){
  clearTimeout(flashTimer)
  const f=$('flash')
  f.innerHTML=icons.map(icon).join('')
  f.className=bad?'alert':'mint'
  f.hidden=false
  status(msg)
  flashTimer=setTimeout(()=>f.hidden=true,2100)
}
function showFailure(type){
  flash([type==='mic'?'mute':'monitorOff','alert'],type==='mic'?'Sem acesso ao microfone':'Sem áudio do dispositivo',true)
}
function theme(){
 document.documentElement.classList.toggle('light',opts.light)
 document.querySelector('meta[name=theme-color]').content=opts.light?'#f7f6f2':'#1c1d1b'
 const colors=palette(opts.light,opts)
 document.documentElement.style.setProperty('--mint',colors.mic)
 document.documentElement.style.setProperty('--orange',colors.device)
 setIcon($('theme'),opts.light?'moon':'sun',opts.light?'Tema escuro':'Tema claro')
 dirty=true
}
function setMeters(){
 const p=framePoint()
 types.forEach((source,index)=>{
   let val=0
   state.run.sounds.forEach((s,i)=>{if(s.source===source)val=Math.max(val,p.levels[i]||0)})
   if(!isDemo()&&!isReplay())val=inputs.active[source]?.amp||0
   const pattern=index?[.26,.55,.95,.47,.74,.45,.19]:[.2,.55,1,.55,.8,.4,.26]
   meterBars[index].forEach((b,i)=>{
     const s=.12+val*pattern[i]*(.77+.2*Math.sin(state.at*.35+i*5+index))
     b.style.transform='scaleY('+s.toFixed(2)+')'
   })
 })
}
function updateRecorder(){
 const button=panel.querySelector('.record-option')
 if(button)button.setAttribute('aria-pressed',recordEnabled)
 capture.sync(inputs.context,state.run,Object.values(inputs.active),
   recordEnabled&&state.playing&&!isDemo()&&!isReplay())
}

function updateReplayAudio(force=false){
 const hasAudio=isReplay()&&Boolean(state.run.audio?.blob)
 $('ui').classList.toggle('has-replay-audio',hasAudio)
 $('replaySource').hidden=!hasAudio
 if(!hasAudio)return
 const time=state.at/HZ
 replayAudio.sync(time,state.playing&&!document.hidden,rate,force)
 const names=sourceNamesAt(state.run.audio,time)
 const label=names.join(' · ')||'Sem áudio neste trecho'
 if($('replayNames').textContent!==label){
   $('replayNames').textContent=label
   $('replayNames').title=label
 }
 const muted=$('replayAudio').muted
 const buttonLabel=muted?'Ativar áudio':'Silenciar áudio'
 if($('replayMute').getAttribute('aria-label')!==buttonLabel)setIcon($('replayMute'),muted?'speakerOff':'speaker',buttonLabel)
}

function sync(){
 if(!isReplay()&&!isDemo()&&!inputs.count)state.playing=false
 const replay=isReplay()
 $('ui').classList.toggle('replay',replay)
 $('scrubber').hidden=!replay
 updateReplayAudio(true)
 updateRecorder()
 opts.deck=h-$('deck').getBoundingClientRect().top+4
 $('save').disabled=replay||state.run.frames.length<2
 activity()
 setIcon($('play'),state.playing?'pause':'play',state.playing?'Pausar':(replay||runComplete())?'Reproduzir percurso':isDemo()?'Iniciar demonstração':inputs.count?'Continuar':'Ativar microfone')
 $('restart').setAttribute('aria-label',replay?'Voltar ao início':isDemo()?'Reiniciar demonstração':'Reiniciar percurso')
 $('mic').setAttribute('aria-label',inputs.active.mic?'Desligar microfone':'Ativar microfone')
 $('device').setAttribute('aria-label',inputs.active.device?'Desligar áudio do dispositivo':'Áudio do dispositivo')
 types.forEach(type=>{
   const btn=$(type),active=!!inputs.active[type]
   btn.setAttribute('aria-pressed',active)
   if(isDemo()||replay)delete btn.dataset.on
   else btn.dataset.on=active
   const off=!(active||isDemo()||replay)
   setIcon(btn.querySelector('span'),loading===type?'spinner':type==='mic'?(off?'mute':'mic'):(off?'monitorOff':'monitor'))
 })
 dirty=true
 setMeters()
}
function resize(){
 w=innerWidth;h=innerHeight
 const d=Math.min(2.5,Math.max(1.5,devicePixelRatio||1),Math.max(1,Math.sqrt(4200000/(w*h))))
 canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
 opts.deck=h-$('deck').getBoundingClientRect().top+4
 if(!state.cam.free&&(!state.playing||isReplay())){const p=framePoint();state.cam.x=p.x;state.cam.y=p.y}
 dirty=true
}
function tick(dt){
 if(isReplay()){
   state.at=Math.min(state.at+dt*HZ*rate,state.run.frames.length-1)
   if(state.at>=state.run.frames.length-1){state.playing=false;sync()}
 }else{
   acc+=dt
   const targets=[]
   if(acc>=1/HZ&&!isDemo()){
     for(const {source,name,angle,v} of inputs.sample(opts.sensitivity)){
       targets[assign(state.run,source,name,angle)]=v
     }
   }
   while(acc>=1/HZ){
     acc-=1/HZ
     state.elapsed+=1/HZ
     let levels=[]
     if(isDemo())levels=demonstration(state.elapsed)
     else{
       for(let i=0;i<state.run.sounds.length;i++){
          const previous=state.levels?.[i]||0,aim=targets[i]||0
          const smoothed=previous+(aim-previous)*(aim>previous?.55:.21)
          levels[i]=smoothed>.01?smoothed:0
       }
       state.levels=levels
     }
     advance(state.run,state.vel,levels,2**((opts.speed-50)/32),isDemo()?undefined:packMeters(inputs.active))
     if(state.run.frames.length===2)$('save').disabled=false
   }
   state.at=Math.max(0,state.run.frames.length-2+acc*HZ)
 }
 adjust(state.cam,framePoint(),w,h,dt)
 dirty=true
}
function loop(now){
 const dt=lastTime?Math.max(0,(now-lastTime)/1000):0
 lastTime=now
 if(state.playing&&!document.hidden)tick(dt)
 if(dirty){
   hits=draw(canvas,w,h,state.run,state.at,state.cam,opts,state.playing,state.focus)
   if(isReplay()){
      const seek=$('seek')
      seek.value=1000*state.at/Math.max(1,state.run.frames.length-1);rangeColor(seek)
      updateReplayAudio()
   }
   if(meterTime+72<now||!state.playing){setMeters();meterTime=now}
   if(open==='chart'&&(chartTime+350<now||!state.playing)){chartTime=now;chart()}
   dirty=false
 }
 requestAnimationFrame(loop)
}
function pause(){
 state.playing=false
 lastTime=performance.now()
 if(!isReplay()&&!isDemo())inputs.pause(true)
 sync()
}
function toggle(){
 closePanel()
 if(state.playing){pause();return}
 if(isReplay()){
   if(state.at>=state.run.frames.length-1){state.at=0;state.cam=newCamera()}
 }else if(!isDemo()){
   if(runComplete()){const run=state.run;capture.snapshot(run,run.frames.length-1).then(audio=>{if(state.run===run)jump(audio?{...run,audio}:run)});return}
   if(!inputs.count){connect('mic');return}
   inputs.pause(false)
 }
 state.playing=true;lastTime=performance.now();sync()
}
function blank(){
 return {run:newRun(),vel:{x:0,y:0},cam:newCamera(),at:0,elapsed:0,focus:-1,playing:false}
}
function reset(){
 if(isReplay()){
  state.at=0;state.cam=newCamera();state.focus=-1
 }else if(isDemo()){
  state={...state,...example(),elapsed:0,focus:-1,playing:false}
  state.at=state.run.frames.length-1;initialView()
 }else{
  state={...blank(),playing:state.playing}
 }
 acc=0;closePanel();sync()
}
function sourceChange(type,on){
 if(on){
   if(isReplay())leaveReplay()
   if(isDemo()){state=blank();acc=0}
   if(!state.playing)lastTime=performance.now()
   state.playing=true;inputs.pause(false)
   status(type==='mic'?'Microfone ativo':'Áudio do dispositivo ativo')
 }else{
   status(type==='mic'?'Microfone desligado':'Áudio do dispositivo encerrado')
   if(!inputs.count){
     if(isReplay())liveState.playing=false
     else if(state.playing){
       tick(Math.max(0,(performance.now()-lastTime)/1000))
       state.at=state.run.frames.length-1
       state.playing=false
     }
   }
 }
 sync()
}
async function connect(type,file){
 closePanel()
 if(loading)return
 if(isReplay())leaveReplay()
 if(inputs.active[type]&&!file){inputs.stop(type);return}
 loading=type;sync()
 try{await inputs.start(type,file)}
 catch(error){
   if(error.name!=='AbortError')showFailure(type)
   if(type==='device'&&!file)showPanel('device')
 }finally{loading='';sync()}
}
function jump(run){
 closePanel()
 if(!isReplay()){
   pause()
   liveState=state
 }
 state={...blank(),run,playing:true};rate=1;lastTime=performance.now()
 replayAudio.load(run.audio)
 sync()
}
function leaveReplay(){
 if(!liveState)return
 replayAudio.close()
 state=liveState;liveState=null
 closePanel();sync()
}
function rangeColor(r){r.style.setProperty('--v',(r.value-r.min)/(r.max-r.min)*100+'%')}
function el(tag,cls='',parent=panel){
 const node=document.createElement(tag);node.className=cls;parent.append(node);return node
}
function btn(parent,key,label,fn,cls=''){
 const b=el('button',cls,parent);setIcon(b,key,label);b.onclick=fn;return b
}
function adjuster(key,label,value,fn){
 const row=el('div','row adjust')
 row.innerHTML=icon(key)
 const r=el('input','',row)
 r.type='range';r.min=0;r.max=100;r.value=value;r.setAttribute('aria-label',label)
 r.oninput=()=>{rangeColor(r);fn(+r.value);remember();dirty=true}
 rangeColor(r)
}
function settings(){
 for(const [key,glyph,label] of [['sensitivity','wave','Sensibilidade do áudio'],['speed','speed','Velocidade do ponto']]){
  adjuster(glyph,label,opts[key],v=>opts[key]=v)
 }
 const row=el('div','row actions')
 for(const [key,glyph,label] of [['grid','grid','Pontos de referência'],['radar','radar','Círculos de referência'],['waves','wave','Onda nas setas']]){
   const b=btn(row,glyph,label,()=>{opts[key]=!opts[key];b.setAttribute('aria-pressed',opts[key]);remember();dirty=true})
   b.setAttribute('aria-pressed',opts[key])
 }
 btn(row,'reset','Restaurar ajustes',()=>{Object.assign(opts,{...defaults,light:opts.light});remember();dirty=true;showPanel('settings')})
 const appearance=el('div','preference')
 el('p','preference-title',appearance).textContent='Plano de fundo'
 const samples=el('div','background-options',appearance)
 for(const option of backgrounds){
   const sample=el('button','background-option',samples)
   sample.setAttribute('aria-label',option.name)
   sample.title=option.name
   sample.setAttribute('aria-pressed',opts.background===option.id)
   el('span','',sample).style.setProperty('--preview',option.preview)
   sample.onclick=()=>{
     opts.background=option.id
     for(const child of samples.children)child.setAttribute('aria-pressed',child===sample)
     remember();dirty=true
   }
 }
 const arrows=el('div','preference')
 el('p','preference-title',arrows).textContent='Cor das setas'
 const colorOptions=el('div','color-options',arrows)
 for(const [type,glyph,name] of [['mic','mic','Cor das setas do microfone'],['device','monitor','Cor das setas do dispositivo']]){
   const label=el('label','',colorOptions)
   label.innerHTML=icon(glyph)
   const input=el('input','',label)
   input.type='color'
   input.setAttribute('aria-label',name)
   input.title=name
   input.value=palette(opts.light,opts)[type]
   input.oninput=()=>{opts[type+'Color']=input.value;theme();activity();remember()}
 }
 const record=btn(panel,'record','Gravar áudio para os replays',()=>{
   recordEnabled=!recordEnabled
   updateRecorder()
   status(recordEnabled?'Gravação de áudio ativada para o percurso':'Gravação de áudio desativada')
 },'record-option')
 el('span','',record).textContent='Gravar áudio para os replays'
 record.setAttribute('aria-pressed',recordEnabled)

}
function info(){
 for(const type of types){
   const row=el('div','row explain '+(type==='mic'?'mint':'orange'))
   row.innerHTML=icon(type==='mic'?'mic':'monitor')+icon('wave')
   const strength=el('div','strength',row)
   for(const alpha of [.33,.6,1])strength.innerHTML+='<svg style="opacity:'+alpha+'" viewBox="0 0 24 24"><path d="M2 12h20m-7-6 7 6-7 6"/></svg>'
 }
 const legend=el('div','head-legend')
 legend.innerHTML='<div><strong>Cabeça em idle:</strong> olhar para frente (0°), sem rotação ou inclinação</div>'
 const list=el('div','head-bands',legend)
 for(const band of bands){
   const item=el('div','',list)
   const hz=band.min+'–'+(band.edge>=1000?(band.edge/1000).toFixed(band.edge%1000?1:0)+' kHz':band.edge+' Hz')
   const dir=headDirectionLabel(band.headAzimuth)+' ('+(band.headAzimuth>0&&band.headAzimuth<180?'+':'')+band.headAzimuth+'°)'
   item.innerHTML='<span>'+band.name+' ('+hz+')</span><span>'+dir+'</span>'
 }
 const stereoHint=el('div','',legend)
 stereoHint.textContent='Estéreo/binaural: ITD (<1,6 kHz) e ILD (≥1,6 kHz) lateralizam esquerda/direita.'
 const row=el('div','row actions')
 btn(row,'demo','Reproduzir demonstração',()=>jump(example().run))
 btn(row,'chart','Influência acumulada',()=>showPanel('chart'))
 btn(row,'save','Salvar percurso',saveRun).disabled=isReplay()||state.run.frames.length<2
 btn(row,'folder','Percursos salvos',()=>showPanel('folder'))
}
async function loadPreset(url,filename){
 if(loading)return
 closePanel()
 if(isReplay())leaveReplay()
 inputs.init()
 loading='device';sync()
 try{
   const res=await fetch(url)
   if(!res.ok)throw new Error('preset-load-failed')
   const blob=await res.blob()
   const file=new File([blob],filename,{type:blob.type||'audio/wav'})
   await inputs.start('device',file)
 }catch(error){
   if(error.name!=='AbortError')showFailure('device')
 }finally{
   loading='';sync()
 }
}
function device(){
 const row=el('div','row')
 const canShare=!!navigator.mediaDevices?.getDisplayMedia
 btn(row,'monitor','Compartilhar aba ou tela com áudio',()=>connect('device'),'orange').disabled=!canShare
 btn(row,'file','Abrir um arquivo de áudio ou vídeo',()=>{$('upload').click();closePanel()},'orange')
 const preset=btn(panel,'target','Calibração estéreo (cabeça em idle)',()=>loadPreset('./testes/teste-cabeca-idle.wav','teste-cabeca-idle.wav'),'orange preset-option')
 el('span','',preset).textContent='Calibração estéreo (cabeça em idle)'
}
function activity(){
 const strip=$('activity'),sound=state.run.sounds[state.focus]
 strip.hidden=!(sound&&isReplay())
 if(strip.hidden)return
 const c=strip.getContext('2d'),frames=state.run.frames
 c.clearRect(0,0,600,84)
 c.fillStyle=palette(opts.light,opts)[sound.source]
 for(let i=0;i<100;i++){
   let peak=0
   for(let j=Math.floor(i*frames.length/100);j<(i+1)*frames.length/100;j++){
     peak=Math.max(peak,levelOf(frames[j],state.focus))
   }
   if(peak>.02)c.fillRect(i*6,42-peak*40,4,peak*80)
 }
}
function focus(index){
 state.focus=state.focus===index?-1:index;dirty=true;activity()
 if(open==='chart')chart()
}
function chart(){
 const run=state.run
 let totals=run.totals
 if(isReplay()){
   const end=Math.floor(state.at)
   if(!state.summary||state.summary.last>end){
     state.summary={last:-1,totals:Array(run.sounds.length).fill(0)}
   }
   totals=state.summary.totals
   for(let f=state.summary.last+1;f<=end;f++){
     const a=run.frames[f].a
     for(let j=0;j<a.length;j+=2)totals[a[j]]+=a[j+1]
   }
   state.summary.last=end
 }
 const total=totals.reduce((a,b)=>a+b,0)
 if(!total){panel.innerHTML='<div class="row explain">'+icon('wave')+'</div>';return}
 const ordered=run.sounds.map((s,i)=>({...s,i,share:totals[i]/total})).filter(s=>s.share).sort((a,b)=>b.share-a.share)
 const old=new Map([...panel.querySelectorAll('button')].map(b=>[+b.dataset.i,b]))
 if(!old.size)panel.replaceChildren()
 for(let j=0;j<ordered.length;j++){
   const {angle,name,source,i,share}=ordered[j]
   let b=old.get(i)
   if(!b){
     b=btn(panel,'direction','Direção',()=>focus(i),'sound '+(source==='mic'?'mint':'orange'))
     b.querySelector('svg').style.transform='rotate('+angle+'deg)'
     b.dataset.i=i
     el('b','',el('span','bar',b))
   }
   old.delete(i)
   const headDir=formatHeadAzimuth(angle)
   const label=(source==='mic'?'Microfone':'Dispositivo')+' · '+name+' · '+headDir+' · '+(share*100).toFixed(1)+'% da força acumulada'
   b.setAttribute('aria-label',label)
   b.title=label
   b.setAttribute('aria-pressed',state.focus===i)
   b.querySelector('.bar b').style.width=share*100+'%'
   if(b!==panel.children[j])panel.insertBefore(b,panel.children[j]||null)
 }
 for(const b of old.values())b.remove()
}
let saving=false
async function saveRun(){
 if(saving||isReplay()||state.run.frames.length<2)return
 saving=true
 const run=state.run
 const snapshot={...run,frames:run.frames.slice(),sounds:run.sounds.slice(),totals:run.totals.slice()}
 try{
   const audio=await capture.snapshot(run,snapshot.frames.length-1)
   const stamp=await archive.save(audio?{...snapshot,audio}:snapshot)
   pendingMark=stamp
   setIcon($('save'),'check')
   setTimeout(()=>setIcon($('save'),'save'),1300)
   status('Percurso salvo neste navegador')
   showPanel('folder')
 }catch{flash(['save','alert'],'Não foi possível salvar o percurso',true)}
 finally{saving=false}
}
async function folder(){
 const token=++shelf
 panel.innerHTML='<div class="row">'+icon('spinner')+'</div>'
 let rows=[]
 try{rows=await archive.list()}catch{flash(['folder','alert'],'Armazenamento indisponível',true)}
 if(open!=='folder'||shelf!==token)return
 panel.replaceChildren()
 const demo=example().run
 for(const run of [...rows,demo]){
   const saved=run!==demo
   const row=el('div','saved')
   const thumb=btn(row,'play','Reproduzir percurso',()=>jump(run),'thumb')
   thumb.replaceChildren()
   const image=el('canvas','',thumb);image.width=212;image.height=108
   miniature(image,run,opts.light)
   const total=run.totals.reduce((a,b)=>a+b,0)
   const share=run.sounds.reduce((s,x,i)=>s+(x.source==='mic'?run.totals[i]:0),0)/total||0
   thumb.style.setProperty('--share',share*82+'px')
   if(saved&&run.id===pendingMark){thumb.style.boxShadow='inset 0 0 0 1px var(--mint)';pendingMark=0}
   btn(row,'play',saved?'Reproduzir na aplicação':'Reproduzir demonstração',()=>jump(run))
   btn(row,'movie','Criar e assistir ao vídeo',()=>{
     closePanel();pause()
     showMovie(run,{...opts,deck:0},sync,()=>flash(['movie','alert'],'Exportação de vídeo indisponível',true))
   })
   if(saved)btn(row,'trash','Excluir percurso',()=>{
      row.replaceChildren(thumb)
      btn(row,'close','Cancelar exclusão',()=>showPanel('folder'))
      btn(row,'check','Confirmar exclusão',async()=>{
        try{await archive.remove(run.id);row.remove()}catch{flash(['trash','alert'],'Falha ao excluir',true)}
      },'alert')
   })
   else row.insertAdjacentHTML('beforeend',icon('demo'))
 }
}
function closePanel(){
 if(open)$(open).setAttribute('aria-expanded','false')
 open='';panel.hidden=true;panel.replaceChildren()
}
function showPanel(key){
 closePanel()
 open=key;panel.hidden=false;panel.className=key
 $(key).setAttribute('aria-expanded','true')
 const menu={folder,settings,info,chart,device,rate:()=>adjuster('speed','Velocidade da reprodução',(Math.log2(rate)+1)*50,v=>rate=2**(v/50-1))}
 menu[key]()
}
for(const key of ['settings','info','device','folder','chart','rate']){
 $(key).onclick=()=>{
   if(key==='device'&&inputs.active.device){connect('device');return}
   open===key?closePanel():showPanel(key)
 }
}
document.addEventListener('pointerdown',e=>{
 if(open&&!panel.contains(e.target)&&!$(open).contains(e.target))closePanel()
})
$('mic').onclick=()=>connect('mic')
$('upload').onchange=e=>{const f=e.target.files[0];if(f)connect('device',f);e.target.value=''}
$('play').onclick=toggle
$('restart').onclick=reset
$('save').onclick=saveRun
$('center').onclick=()=>{initialView();state.cam.follow=true;state.focus=-1;dirty=true;activity()}
$('theme').onclick=()=>{opts.light=!opts.light;theme();activity();remember()}
$('exitReplay').onclick=leaveReplay
$('replayMute').onclick=()=>{
 const media=$('replayAudio')
 media.muted=replayAudio.blocked?false:!media.muted
 updateReplayAudio(true)
}
$('seek').oninput=e=>{
 pause()
 state.at=+e.target.value*(state.run.frames.length-1)/1000
 if(!state.cam.free){const p=framePoint();state.cam.x=p.x;state.cam.y=p.y;state.cam.follow=true}
 updateReplayAudio(true)
 dirty=true
}
function setExpand(active){setIcon($('expand'),active?'shrink':'expand',active?'Sair da tela cheia':'Tela cheia')}
function clean(){setExpand($('ui').classList.toggle('clean'))}
$('expand').onclick=async()=>{
 if($('ui').classList.contains('clean')){clean();return}
 if(document.fullscreenElement){await document.exitFullscreen();return}
 try{await document.documentElement.requestFullscreen()}catch{clean()}
}
document.addEventListener('fullscreenchange',()=>{setExpand(!!document.fullscreenElement);resize()})
window.addEventListener('keydown',e=>{
 if(!$('cinema').hidden)return
 if(e.key==='Escape'){
   if(open)closePanel()
   else if($('ui').classList.contains('clean'))clean()
   else if(state.focus>=0)focus(state.focus)
   else leaveReplay()
 }
 if(e.code==='Space'&&e.target===document.body){e.preventDefault();toggle()}
})
function hit(x,y){
 const label=hits.find(s=>Math.abs(s.x-x)<s.w/2&&Math.abs(s.y-y)<s.h/2)
 if(label)return label.i
 return hits.find(s=>{
   const dx=x-s.x0,dy=y-s.y0,d=dx*s.dx+dy*s.dy
   return d>22&&d<=s.len+8&&Math.abs(dx*s.dy-dy*s.dx)<14
 })?.i??-1
}
const points=new Map()
function zoom(factor,x,y){
 const cam=state.cam,before=cam.zoom
 cam.zoom=clamp(cam.zoom*factor,.14,5)
 cam.x+=(x-w/2)*(1/before-1/cam.zoom)
 cam.y+=(y-h*.48)*(1/before-1/cam.zoom);cam.free=true;dirty=true
}
let moved=false
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId)
 points.set(e.pointerId,{x:e.clientX,y:e.clientY})
 moved=points.size>1
}
canvas.onpointermove=e=>{
 const x=e.clientX,y=e.clientY,prev=points.get(e.pointerId)
 if(!prev){canvas.style.cursor=hit(x,y)>=0?'pointer':'grab';return}
 const dx=x-prev.x,dy=y-prev.y
 if(!moved&&Math.hypot(dx,dy)<5)return
 moved=true;canvas.style.cursor='grabbing'
 const other=[...points.values()].find(p=>p!==prev)
 if(other){
   const old=Math.hypot(prev.x-other.x,prev.y-other.y)
   zoom(Math.hypot(x-other.x,y-other.y)/Math.max(old,1),(x+other.x)/2,(y+other.y)/2)
 }else{
   state.cam.free=true;state.cam.x-=dx/state.cam.zoom;state.cam.y-=dy/state.cam.zoom;dirty=true
 }
 points.set(e.pointerId,{x,y})
}
canvas.onpointerup=e=>{
 points.delete(e.pointerId)
 if(!moved)focus(hit(e.clientX,e.clientY))
 canvas.style.cursor='grab'
}
canvas.onpointercancel=e=>points.delete(e.pointerId)
canvas.ondblclick=()=>{$('center').click()}
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-.0015*e.deltaY),e.clientX,e.clientY)}
window.addEventListener('resize',resize)
window.addEventListener('pagehide',()=>{for(const t of types)inputs.stop(t)})
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&inputs.count&&state.playing&&!isReplay())pause()
 if(isReplay())updateReplayAudio()
 lastTime=performance.now()
})
theme();resize();sync();requestAnimationFrame(loop)
