const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b))
const smooth=v=>{v=clamp(v);return v*v*(3-2*v)}
const tooth=$('#molar'),frames=[]
const file=i=>'turn/'+('00'+i).slice(-3)+'.webp'
let n=0
async function preload(){
 while(n<57){
  const index=n++,image=new Image()
  image.src=file(index)
  try{await image.decode();frames[index]=image}catch{image.onload=()=>frames[index]=image;image.src=file(index)}
 }
}
for(let i=0;i<4;i++)preload()
let current=0,target=0,drag=null,manual=false,start=0,t0=0,shown=0,inView=true
new IntersectionObserver(([entry])=>{inView=entry.isIntersecting}).observe($('#home'))
function turn(time){
 requestAnimationFrame(turn)
 const dt=Math.min(60,time-t0)
 t0=time
 if(!inView||document.hidden||$('dialog').open)return
 if(!start&&frames[25])start=time
 if(!manual&&start&&!motion.matches){
  const phase=((time-start)%8500)/1000
  target=56*(smooth((phase-.6)/2.75)-smooth((phase-4.8)/2.8))
 }
 const pos=current+(target-current)*(drag||motion.matches?1:1-Math.exp(-dt/82))
 let next=Math.round(pos)
 if(!frames[next])return
 current=pos
 if(shown!==next){tooth.src=frames[next].src;shown=next}
}
requestAnimationFrame(turn)
tooth.ondragstart=e=>e.preventDefault()
tooth.onpointerdown=e=>{drag={x:e.clientX,at:current};target=current;manual=true;tooth.setPointerCapture(e.pointerId)}
tooth.onpointermove=e=>{if(drag){const x=e.clientX-drag.x;if(!drag.sign&&Math.abs(x)>2)drag.sign=(drag.at>28?-1:1)*Math.sign(x);target=clamp(drag.at+(drag.sign||0)*x*75/tooth.clientWidth,0,56)}}
tooth.onpointerup=e=>{if(drag&&Math.abs(drag.x-e.clientX)<5)target=current>28?0:56;drag=null}
tooth.onpointercancel=()=>drag=null
$('#surface').onclick=()=>{target=0;manual=true}
$('#inside').onclick=()=>{target=56;manual=true}
const services=[
 ['Cosmetic Dentistry',file(47),'Shape, shade and symmetry.','Explore how small changes to the shape or shade of a tooth can affect the look of your smile.'],
 ['Dental Implants','art/implant.webp','A closer look at replacement teeth.','See how a crown, a connector and a titanium implant fit together in this illustration.'],
 ['Teeth Whitening','art/smile.png','Compare a range of shades.','Explore the brightness comparison in our smile preview. The image is an illustration, not a treatment outcome.'],
 ['Preventive Care',file(3),'Routine visits and gentle cleaning.','A visit to discuss your daily dental routine, ask questions and plan your next checkup.'],
 ['Digital Scanning','art/wire.webp','See a tooth in three dimensions.','Follow the beam in the interactive viewer to switch from a solid model to its digital surface.'],
 ['Restorative Care',file(56),'From fillings to custom crowns.','Explore the structure of a tooth and discuss possible options for restoring its shape.']
]
const track=$('#services')
track.innerHTML=services.map(([title,img,subtitle],i)=>'<button class="service" data-service="'+i+'"><img alt="" src="'+img+'"><b>'+title+'</b><p>'+subtitle+'</p></button>').join('')
function slide(dir){
 const x=track.scrollLeft,max=track.scrollWidth-track.clientWidth,w=$('.service').getBoundingClientRect().width
 track.scrollTo({left:dir===1&&x>=max-2?0:dir===-1&&x<=2?max:x+dir*w,behavior:motion.matches?'instant':'smooth'})
}
$('.next').onclick=()=>slide(1)
$('.prev').onclick=()=>slide(-1)
const tech=$('#technology'),display=$('.display'),sweep=$('#sweep'),compare=$('#compare')
function scan(t){
 t=clamp(t)
 display.style.setProperty('--percent',t*100+'%')
 $('#count').textContent=Math.round(t*100)+'%'
 sweep.value=Math.round(t*100)
 all('[data-scan]').forEach(b=>b.classList.toggle('chosen',Number(b.dataset.scan)===Number(sweep.value)))
}
function split(t){
 compare.value=Math.round(100*t)
 display.style.setProperty('--split',compare.value+'%')
}
sweep.oninput=()=>scan(sweep.value/100)
compare.oninput=()=>split(compare.value/100)
all('[data-scan]').forEach(b=>b.onclick=()=>scan(b.dataset.scan/100))
let lastScroll=-1
function timeline(){
 if(lastScroll===scrollY)return
 lastScroll=scrollY
 $('header').classList.toggle('scrolled',scrollY>10)
 const box=tech.getBoundingClientRect()
 const p=clamp(($('header').offsetHeight-box.top)/(box.height-$('.scanner').offsetHeight))
 const blend=motion.matches?+(p>.62):smooth((p-.56)/.15)
 display.style.setProperty('--fade',blend)
 $('.scanStage').inert=blend>=.5
 $('.smileStage').inert=blend<.5
 $('.smileStage').style.pointerEvents=blend>=.5?'auto':'none'
 scan(motion.matches?+(p>.32):smooth((p-.005)/.51))
 split(motion.matches?.5:1-.76*smooth((p-.67)/.31))
}
window.addEventListener('scroll',timeline,{passive:true})
window.addEventListener('resize',()=>{lastScroll=-1;timeline()})
timeline()
new IntersectionObserver(([e])=>$('#contact').classList.toggle('active',e.isIntersecting),{threshold:.22}).observe($('#contact'))
const dialog=$('dialog'),panel=$('#panel'),menu=$('#menu')
function nav(v){
 $('header').classList.toggle('open',v)
 menu.setAttribute('aria-expanded',v)
}
menu.onclick=()=>nav(menu.getAttribute('aria-expanded')==='false')
function show(html){
 panel.innerHTML=html
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
 $('#close').focus({preventScroll:true})
}
function detail(i){
 const d=services[i]
 show('<img alt="" src="'+d[1]+'"><h2>'+d[0]+'</h2><p>'+d[3]+'</p><button class="pill" data-book="'+i+'">Book Consultation</button>')
}
const about=[
 ['Comfort','Take a moment to share what helps you feel at ease. A first visit leaves room for questions and a conversation about what to expect.'],
 ['Precision','Explore a three-dimensional tooth, change the scan view and compare the solid surface with the digital mesh.'],
 ['Personalized Care','Start with a conversation about your priorities, from a simple checkup to a change in the look of your smile.']
]
function book(i){
 const agenda=document.querySelector("nexa-agenda")
 if(agenda?.choose) return agenda.choose(i === '' ? 0 : Number(i)+1)
 show('<h2>Book a consultation</h2><small>Preview only. This form does not contact a clinic or reserve a time.</small><form><label>Visit type<select name="treatment"><option>First consultation</option>'+services.map((s,j)=>'<option '+(String(j)===i?'selected':'')+'>'+s[0]+'</option>').join('')+'</select></label><label>Preferred date<input name="date" type="date" required></label><label>Preferred time<select name="time"><option>9:00 AM</option><option>11:30 AM</option><option>2:00 PM</option><option>4:00 PM</option></select></label><button type="submit" class="pill">Preview visit</button></form>')
 const now=new Date()
 $('input[type=date]').min=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
 $('form').onsubmit=e=>{
  e.preventDefault()
  const data=new FormData(e.target)
  show('<h2>Visit preview</h2><p>'+data.get('treatment')+'<br>'+new Date(data.get('date')+'T12:00').toLocaleDateString('en-US',{dateStyle:'long'})+' · '+data.get('time')+'</p><small>This is a demo. No appointment has been scheduled.</small><button class="pill" data-done>Done</button>')
 }
}
function search(){
 show('<h2>Search PureSmile</h2><input type="search" placeholder="Search treatments" aria-label="Search treatments"><div id="results"></div>')
 const q=$('input[type=search]')
 q.oninput=()=>$('#results').innerHTML=services.map((s,i)=>s.join(' ').toLowerCase().includes(q.value.toLowerCase().trim())?'<button class="line" data-service="'+i+'">'+s[0]+'</button>':'').join('')||'<p>No matching treatments. Try “scan” or “care”.</p>'
 q.oninput();q.focus()
}
function help(){
 show('<h2>How can we help?</h2><details><summary>How do I explore the tooth?</summary><p>Drag the molar sideways or tap it to switch between the enamel and the inner layers.</p></details><details><summary>Where can I see the digital scan?</summary><p>Scroll to Precision Technology and move the light across the tooth. Keep scrolling for the smile comparison.</p></details><details><summary>Can I book a visit?</summary><p>This is a concept studio. You can preview a visit without sharing personal details.</p></details><button class="pill" data-book>Preview a consultation</button>')
}
document.addEventListener('click',e=>{
 if(!menu.contains(e.target))nav(false)
 const b=e.target.closest('button')
 if(!b)return
 const d=b.dataset
 if('service'in d)detail(+d.service)
 if('book'in d)book(d.book)
 if('search'in d)search()
 if(b.id==='help')help()
 if('detail'in d){
  if(d.detail==='1')tech.scrollIntoView()
  else{const a=about[+d.detail];show('<h2>'+a[0]+'</h2><p>'+a[1]+'</p><button class="pill" data-book>Book Consultation</button>')}
 }
 if('done'in d||b.id==='close')dialog.close()
})
dialog.onclick=e=>{const r=dialog.getBoundingClientRect();if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close()}
document.onkeydown=e=>{if(e.key==='Escape')nav(false)}

;document.querySelector("nexa-agenda").catalog={services}
