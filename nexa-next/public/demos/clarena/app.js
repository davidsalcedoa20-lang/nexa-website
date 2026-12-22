const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)]
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const photo=(id,alt='',cls='')=>'<img class="'+cls+'" alt="'+alt+'" loading="lazy" src="images/'+id+'.webp">'
const doctors=[
['Dr. Noah Blake','Family medicine','Noah sees adults for routine visits, follow-ups and preventive care. He enjoys getting to know families over time and explaining the options available at each visit.',0],
['Dr. Emily Carter','Dermatology','Emily focuses on skin health. She makes space for questions about daily routines and how skin changes affect life at work and at home.',1],
['Dr. Henry Lee','Cardiology','Henry meets patients to discuss heart health, review test results and plan follow-up care with their family doctor.',2],
['Dr. Maya Brooks','Pediatrics','Maya works with children and their parents through checkups and developmental milestones. She takes time to include young patients in the conversation.',3]]
const services=[
['General medicine','Start with a routine checkup, discuss a new concern or follow up on an existing condition with a family doctor.',0],
['Dermatology','Talk with a dermatologist about changes to your skin, hair or nails and review care options.',1],
['Cardiology','Meet with a heart specialist for a consultation, a review of earlier tests or a follow-up visit.',2],
['Pediatrics','Arrange a checkup for your child and discuss growth, development or everyday concerns.',3],
['Preventive care','Review your health history and discuss which routine screenings to plan with your family doctor.',0]]
const reviews=[
['I booked my checkup online and knew exactly where to go. Dr. Blake took time to answer the questions I had written down.','Alex M.','General medicine'],
['My daughter was nervous about her first visit. Dr. Brooks showed her the stethoscope and let her listen to her own heartbeat.','Sophia T.','Pediatrics'],
['Dr. Lee explained my report in language I could understand. I left with the date of my follow-up and a clear plan.','James K.','Cardiology'],
['I brought a list of products I had tried. We went through it together and talked about what mattered most to me.','Olivia R.','Dermatology']]
const places=[['Main clinic','Building A · Ground floor',29,43,5],['Specialist center','Building B · Level 2',72,17,8],['Family practice','Building C · Level 1',79,59,0]]
const tour=[['Welcome to Clarena','Reception and waiting area',5],['Inside the clinic','Consultation rooms',8],['Your appointment','Meet with a physician',7]]
let selected=0,currentReview=0,place=0,slide=0
$('.photos').innerHTML=services.map(([name],i)=>photo('v'+i,name)).join('')
$('.accordion').innerHTML=services.map(([name,desc],i)=>'<div class="service"><button class="line" data-service="'+i+'" aria-controls="info'+i+'"><i>0'+(i+1)+'</i>'+name+icon('plus')+'</button><div id="info'+i+'" class="desc"><div><p>'+desc+'</p><button data-book="'+i+'">Book a visit</button></div></div></div>').join('')
$('.bars').innerHTML='<b></b>'.repeat(12)
function service(n){
 selected=n
 $$('.service').forEach((node,i)=>{
 node.classList.toggle('shown',i===n);node.querySelector('button').setAttribute('aria-expanded',n===i);node.querySelector('.desc').inert=n!==i
 })
 $$('.photos img').forEach((img,i)=>img.classList.toggle('show',n===i))
 $$('.bars b').forEach((b,i)=>b.style.height=25+((i*31+n*37)%70)+'%')
}
service(0)
$('.team').innerHTML=doctors.map(([name,role],i)=>'<button class="person" data-doc="'+i+'"><span class="image">'+photo('d'+i)+'<span class="plus">'+icon('plus')+'</span></span><h3>'+name+'</h3><p>'+role+'</p></button>').join('')
function showReview(n){
 currentReview=(n+reviews.length)%reviews.length
 $('.quotes').innerHTML=[0,1].map(i=>{let [story,name,role]=reviews[(currentReview+i)%reviews.length];return '<article class="quote"><div class="stars">★★★★★</div><p>“'+story+'”</p><div>'+name+'<br><small>'+role+'</small></div></article>'}).join('')
}
showReview(0)
$('.blocks').innerHTML='<b><i></i><i></i></b>'.repeat(15)
$('.places').innerHTML=places.map(([n],i)=>'<button class="place" data-place="'+i+'">'+icon('pin')+n+'</button>').join('')
$('.pins').innerHTML=places.map(([n,,x,y],i)=>'<button aria-label="'+n+'" class="spot" data-place="'+i+'" style="left:'+x+'%;top:'+y+'%">'+icon('pin')+'</button>').join('')
function locate(i){
 place=i;$$('[data-place]').forEach(b=>{b.classList.toggle('active',+b.dataset.place===i);b.setAttribute('aria-pressed',+b.dataset.place===i)})
 let [name,desc,,,file]=places[i]
 $('.mapcard').innerHTML=photo('v'+file)+'<div>'+name+'<small>'+desc+'</small></div>'
}
locate(0)
const modal=$('dialog'),inside=$('.inside')
function panel(tag,heading,body,image=''){
 inside.innerHTML=image+'<article><div class="tag">'+tag+'</div><h2 id="panelTitle">'+heading+'</h2>'+body+'</article>'
 if(!modal.open)modal.showModal()
 modal.scrollTop=0;$('.close').focus({preventScroll:true})
}
function displayTour(i){
 slide=(i+tour.length)%tour.length
 const [title,text,file]=tour[slide]
 panel('Clinic tour',title,'<p>'+text+'</p><div class="controls"><button aria-label="Previous photo" data-tour="'+(slide-1)+'">'+icon('left')+'</button><span>'+(slide+1)+' / '+tour.length+'</span><button aria-label="Next photo" data-tour="'+(slide+1)+'">'+icon('right')+'</button></div>',photo('v'+file,text))
}
const bookLink=n=>'<button data-book="'+n+'" class="pill">Book a visit<i>'+icon('calendar')+'</i></button>'
function profile(i){
 const [name,role,p,idx]=doctors[i]
 panel(role,name,'<p>'+p+'</p>'+bookLink(idx),photo('d'+i,name,'profile'))
}
function opening(){
 panel('Visitor information','Opening hours','<div class="hoursrow">Monday – Friday<span>8 am – 6 pm</span></div><div class="hoursrow">Saturday<span>9 am – 1 pm</span></div><div class="hoursrow">Sunday<span>Closed</span></div><small>Sample hours for all three locations.</small>'+bookLink(selected))
}
const options=items=>items.map((v,i)=>'<option value="'+i+'">'+v[0]+'</option>').join('')
function appointment(idx,initial){
 const agenda=document.querySelector("nexa-agenda")
 if(agenda?.choose) return agenda.choose(idx, initial?.site ?? place)
 panel('Appointment preview','Book a visit','<form><label>Service<select name="care">'+options(services)+'</select></label><p class="assigned"></p><label>Location<select name="site">'+options(places)+'</select></label><label>Preferred date<input type="date" name="day" required></label><label>Preferred time<select name="time"></select></label><small>This preview uses sample times. No request will be sent.</small><button class="pill" type="submit">Review visit<i>'+icon('calendar')+'</i></button></form>')
 const form=$('form'),f=form.elements,now=new Date()
 f.care.value=idx;f.site.value=initial?.site??place;f.day.min=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
 const assign=()=>$('.assigned').textContent=doctors[services[f.care.value][2]][0]
 function times(){
 const weekday=new Date(f.day.value+'T12:00:00').getDay()
 const list=weekday===6?['9:00 am','10:30 am','12:00 pm']:['9:00 am','10:30 am','12:00 pm','2:30 pm','4:00 pm']
 f.day.setCustomValidity(weekday===0?'The clinic is closed on Sundays. Choose another day.':'')
 f.time.innerHTML=weekday===0?'<option>Closed on Sunday</option>':list.map(v=>'<option>'+v+'</option>').join('')
 }
 f.care.onchange=assign;f.day.oninput=times;assign();if(initial)f.day.value=initial.day;times();if(initial)f.time.value=initial.time
 form.onsubmit=e=>{e.preventDefault()
 const data=Object.fromEntries(new FormData(form)),s=services[data.care],day=new Date(data.day+'T12:00:00').toLocaleDateString('en-US',{dateStyle:'long'})
 panel('Appointment preview','Your visit','<p>'+s[0]+' with '+doctors[s[2]][0]+'</p><p>'+places[data.site][0]+'<br>'+day+' · '+data.time+'</p><small>Demo only. No appointment has been scheduled.</small><button class="pill" data-close>Done<i>'+icon('calendar')+'</i></button><button class="textbutton">Edit details</button>')
 $('.textbutton').onclick=()=>appointment(data.care,data)
 }
}
const header=$('header'),menu=$('.menu')
function expand(open){header.classList.toggle('expanded',open);menu.setAttribute('aria-expanded',open)}
document.addEventListener('click',e=>{
 if(menu.contains(e.target)){expand(!header.classList.contains('expanded'));return}
 expand(false)
 if(e.target===modal){modal.close();return}
 const b=e.target.closest('button');if(!b)return
 const d=b.dataset
 if(b.matches('.close')||'close'in d)modal.close()
 if('service'in d)service(+d.service)
 if('doc'in d)profile(+d.doc)
 if('slide'in d)showReview(currentReview+Number(d.slide))
 if('place'in d)locate(+d.place)
 if('tour'in d)displayTour(+d.tour)
 if('hours'in d)opening()
 if('book'in d)appointment(d.book===''?selected:+d.book)
})
document.addEventListener('keydown',e=>{if(e.key==='Escape')expand(false);if(modal.open&&inside.querySelector('[data-tour]')){if(e.key==='ArrowLeft')displayTour(slide-1);if(e.key==='ArrowRight')displayTour(slide+1)}})
const observer=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{if(isIntersecting){target.classList.remove('hide');observer.unobserve(target)}}),{threshold:.07})
$$('.enter').forEach(e=>{e.classList.add('hide');observer.observe(e)})
const links=$$('nav a').map(a=>[a,$(a.hash)])
function position(){
 header.classList.toggle('scrolled',scrollY>18)
 const active=links.filter(([,s])=>s.getBoundingClientRect().top<=innerHeight*.48).pop()
 links.forEach(([a])=>a.classList.toggle('active',a===active?.[0]))
}
position();addEventListener('scroll',position,{passive:true})

;document.querySelector("nexa-agenda").catalog={services, doctors, places, reviews}
