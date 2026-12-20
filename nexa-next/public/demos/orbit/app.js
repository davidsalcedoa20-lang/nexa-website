const $=q=>document.querySelector(q),stage=$('#stage'),wall=$('#wall'),actor=$('#actor'),env=$('.environment'),ground=$('#ground'),catalog=$('#catalog'),modal=$('#project'),bio=$('#bio')
const projects=[
['Spectra','Identidad digital','El metal pulido recoge los colores de la luz. La tipografía ocupa el borde inferior y deja que los reflejos dibujen el resto de la página.'],
['Wildforms','Arte generativo','Un paisaje de sonido convertido en filamentos verdes. Las ondas se mezclan con la textura de un bosque visto desde arriba.'],
['Objects in Motion','Diseño industrial','Una exploración de la luz a través del vidrio. Las piezas translúcidas y las líneas tipográficas comparten el mismo ritmo.'],
['Orbit AI','Producto digital','Un asistente de planificación presentado con una vista orbital. La curva del planeta dirige la mirada hacia la primera acción.'],
['Everyday Elsewhere','Viajes','Una colección de rutas costeras. El contraste entre el verde del acantilado y el azul del océano marca la identidad de la guía.'],
['Nova','Energía','Una esfera de plasma sobre el agua representa el encuentro entre energía y movimiento. El nombre queda suspendido en el núcleo.'],
['Forma','Arquitectura','Un volumen de hormigón, una línea roja y una retícula abierta. La portada presenta el lenguaje de un estudio de arquitectura.'],
['VisioClara','Óptica','Las capas de una lente fotográfica revelan pequeños reflejos azules. El encuadre cercano convierte la óptica en protagonista.'],
['See Deeper','Visión artificial','Una mirada humana sirve de entrada a un proyecto de visión artificial. La luz lateral destaca los detalles del iris.'],
['Nebula X · Ember','Infraestructura digital','Formas de cromo y filamentos de luz se cruzan sobre un fondo de cobre. La dirección de arte da una presencia física a la infraestructura en la nube.'],
['Pelagos','Conservación marina','Un barco solitario bajo las estrellas sitúa la escala del océano. El espacio vacío y la tipografía ligera acompañan el silencio de la escena.'],
['Synthéx','Robótica','La luz roja descubre los bordes de un sensor óptico. Una composición asimétrica presenta el producto desde muy cerca.'],
['Valley House','Arquitectura','El encuadre deja que las ramas atraviesen la fachada. La casa, la montaña y la tipografía se leen como capas de un mismo paisaje.'],
['Flowstate','Diseño de movimiento','Una superficie violeta se pliega como una onda sonora. El título se mantiene en el centro mientras las curvas recorren la composición.'],
['Velocity','Automoción','Una línea de luz recorre la carrocería. El fondo negro revela el perfil del vehículo y da espacio a una tipografía en cursiva.'],
['Prisma','Materiales','Un estudio de refracción con cristales de color turquesa. Las formas angulares contrastan con las letras abiertas del título.'],
['Serein','Dirección de arte','Una esfera refleja el desierto y divide la imagen entre cielo y arena. Los tonos pastel dan continuidad al horizonte.'],
['Supernova · Orbit','Experiencia digital','Una explosión de luz azul y violeta enmarca el nombre. El peso de las letras equilibra las líneas que parten desde el centro.']
]
const path=i=>'art/'+i+'.webp'
const rows=[[0,1,2,9,15,16],[3,4,5,10,13,17],[6,7,8,11,14,12]]
const panels=[],reduced=matchMedia('(prefers-reduced-motion:reduce)'),step=Math.PI/6
let index=0,angle=-.115,goal=angle,enter=0,frame=0,previous=0,drag=null,blocked=false,hovered,mode='3d'
function tile(i,kind){
 const b=document.createElement('button')
 b.className=kind;b.setAttribute('aria-label',projects[i][0])
 b.innerHTML='<img alt="" draggable="false" src="'+path(i)+'">'+(kind==='tile'?projects[i][0]+'<small>'+projects[i][1]+'</small>':'')
 b.onclick=()=>{if((!blocked||kind==="tile")&&(!enter||kind==="tile"))show(i)}
 return b
}
for(let j=0;j<12;j++){
 for(let k=0;k<3;k++){
 const i=rows[k][j%6],node=tile(i,'panel')
 node.tabIndex=-1
 node.onpointerenter=e=>{if(!drag&&e.pointerType==='mouse'&&!enter)highlight(node)}
 node.onpointerleave=()=>{if(hovered===node)highlight(null)}
 node.onfocus=()=>{if(node.matches(':focus-visible'))highlight(node)}
 node.onblur=()=>highlight(null)
 wall.append(node)
 panels.push({node,angle:(j-1)*step,row:k})
 }
}
projects.forEach((p,i)=>$('#catalog>div').append(tile(i,'tile')))
function highlight(n){hovered?.classList.remove('focus');hovered=n;n?.classList.add('focus')}
const clamp=x=>Math.max(0,Math.min(1,x))
function ease(t){t=clamp(t);return t*t*(3-2*t)}
function wake(){if(!frame&&mode==='3d')frame=requestAnimationFrame(draw)}
function draw(now){
 frame=0
 const dt=Math.min(65,now-previous);previous=now
 const t=enter?clamp((now-enter)/2350):1
 const intro=ease((t-.14)/.86)
 const w=stage.clientWidth,h=stage.clientHeight,mobile=w/h<.94
 const f=(.79*h)*Math.min(1,w/h*1.55),radius=510/.475
 const tilt=-Math.PI/2+(Math.PI/2+.21)*ease((t-.18)/.82)
 const aerial=f/(Math.min(h,w)*.39)+.94
 const distance=aerial*(1-ease((t-.09)/.87))
 const eye=.075+(mobile?.036:0)
 const tiltY=Math.sin(tilt),tiltZ=Math.cos(tilt)
 const shift=mobile?-h*.055*intro:0
 const v=1-Math.exp(-dt/(drag?40:138))
 angle+= (goal-angle)*(reduced.matches?1:v)
 const rot=angle+1.85*Math.pow(1-intro,1.18)+.15*(1-t)
 wall.style.perspective=f+'px'
 wall.style.perspectiveOrigin='50% '+(h*.5+shift)+'px'
 const view='translate3d(0,'+shift+'px,'+(f-distance*radius)+'px) rotateX('+tilt+'rad) translateY('+(eye*radius)+'px) '
 for(const p of panels){
  const a=p.angle+rot,side=Math.cos(a),x=Math.sin(a),y=(p.row-2)*.362-.177
  const z=distance+tiltZ*side-tiltY*(eye+y)
  const seen=z>0 && Math.abs(f*x)<w*.5*(z+.23)+.27*f && (distance>.83||side>.13)
  const b=p.node
  if(!seen){if(!b.hidden)b.hidden=true;continue}
  if(b.hidden)b.hidden=false
  b.tabIndex=t===1&&Math.abs(f*x)<w*.5*z?0:-1
  b.style.transform=view+'rotateY('+(-a)+'rad) translate3d(0,'+(radius*y)+'px,'+(-radius)+'px)'
 }
 env.style.opacity=ease((t-.44)/.41)
 ground.style.height=(100*(.5-(shift+f*.30)/h)+3.8)+'%'
 wall.classList.add("ready");actor.style.opacity=ease((t-.61)/.285)
 actor.style.transform='translate(-50%,'+(100*(1-ease((t-.54)/.46)))+'%)'
 const progressing=t<1
 if(!progressing)enter=0
 if(progressing||Math.abs(goal-angle)>.00003)wake()
}
function replay(){
 highlight(null);enter=reduced.matches?0:performance.now()
 angle=goal=-.115;wake()
}
stage.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 blocked=false;drag={x:e.clientX,y:e.clientY,last:e.clientX,time:performance.now(),speed:0,start:angle,id:e.pointerId}
}
stage.onpointermove=e=>{
 if(!drag||e.pointerId!==drag.id)return
 const dx=e.clientX-drag.x
 if(!blocked&&Math.abs(dx)<6)return
 if(!blocked){stage.setPointerCapture(drag.id);stage.classList.add('dragging');highlight(null);blocked=true}
 const now=performance.now(),f=Math.min(innerHeight*.79,innerWidth*1.1)
 drag.speed=(e.clientX-drag.last)/Math.max(10,now-drag.time)/f
 drag.last=e.clientX;drag.time=now;goal=drag.start+dx/f;wake()
}
function release(){
 if(!drag)return
 if(blocked&&performance.now()-drag.time<88&&!reduced.matches)goal+=Math.max(-.68,Math.min(.68,drag.speed*145))
 drag=null;stage.classList.remove('dragging');wake()
 setTimeout(()=>blocked=false,0)
}
window.addEventListener('pointerup',release)
window.addEventListener('pointercancel',release)
stage.addEventListener('wheel',e=>{
 if(e.ctrlKey)return
 e.preventDefault()
 highlight(null)
 const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
 goal-=Math.sign(d)*Math.min(Math.abs(d)*.00135*(e.deltaMode?30:1),.31);wake()
},{passive:false})
window.addEventListener('resize',wake)
function show(i){
 index=(i+projects.length)%projects.length
 const [title,tag,desc]=projects[index]
 $('#title').textContent=title;$('#tag').textContent=tag+' · Concepto'
 $('#full').src=path(index);$('#full').alt='Diseño web de '+title;$('#description').textContent=desc
 modal.classList.remove('large');modal.scrollTop=modal.scrollLeft=0
 $('.cover').setAttribute('aria-label','Ampliar diseño')
 if(!modal.open)modal.showModal()
 else if(!reduced.matches)modal.querySelector('article').animate([{opacity:.25,transform:'scale(.98)'},{opacity:1,transform:'none'}],{duration:280})
}
$('#next').onclick=()=>show(index+1)
$('#prev').onclick=()=>show(index-1)
$('#close').onclick=()=>modal.close()
$('.cover').onclick=()=>{
 const large=modal.classList.toggle('large')
 $('.cover').setAttribute('aria-label',large?'Reducir diseño':'Ampliar diseño')
 modal.scrollLeft=(modal.scrollWidth-modal.clientWidth)/2
}
$('#about').onclick=()=>bio.showModal()
$('#done').onclick=()=>bio.close()
$('#explore').onclick=()=>{bio.close();switchMode('grid')}
for(const el of [modal,bio])el.onclick=e=>{if(e.target===el)el.close()}
function switchMode(m){
 mode=m;highlight(null)
 const scene=mode==='3d'
 catalog.hidden=scene;stage.inert=!scene;$('footer').inert=!scene
 $('#scene').setAttribute('aria-pressed',scene);$('#grid').setAttribute('aria-pressed',!scene)
 if(scene)wake()
}
$('#grid').onclick=()=>switchMode('grid')
$('#scene').onclick=()=>{if(mode==='3d')replay();else switchMode('3d')}
$('.logo').onclick=$('#replay').onclick=()=>{switchMode('3d');replay()}
window.addEventListener('keydown',e=>{
 if(bio.open||!['ArrowLeft','ArrowRight'].includes(e.key))return
 const d=e.key==='ArrowLeft'?-1:1
 if(modal.open)show(index+d)
 else if(mode==='3d'){goal-=d*step;highlight(null);wake()}
})
let audio
$('#sound').onclick=async function(){
 if(!audio){
 audio=new AudioContext()
 const master=audio.createGain();master.gain.value=.055;master.connect(audio.destination)
 for(const hz of [73.42,110,146.83,220.12,293.66]){
 const osc=audio.createOscillator(),gain=audio.createGain(),wave=audio.createOscillator(),amp=audio.createGain()
 gain.gain.value=.23;osc.frequency.value=hz;wave.frequency.value=.032+hz/3000;amp.gain.value=.19
 wave.connect(amp).connect(gain.gain);osc.connect(gain).connect(master);osc.start();wave.start()
 }
 await audio.resume()
 }else if(audio.state==='running')await audio.suspend();else await audio.resume()
 this.setAttribute('aria-pressed',audio.state==='running')
 this.setAttribute('aria-label',audio.state==='running'?'Silenciar':'Activar sonido')
}
Promise.allSettled([...document.images].filter(im=>im.getAttribute('src')).map(im=>im.decode())).then(()=>{if(mode==="3d")replay()})
