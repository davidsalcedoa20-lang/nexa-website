const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const doctors=[
['Dr. Lucas Everett','Spine care','Lucas works with people whose back or neck pain has changed how they work, sleep or move.','Back and neck pain, spinal stenosis, disc conditions','A first visit starts with the movements that matter to you. Bring any imaging reports and a timeline of your symptoms.'],
['Dr. Nora Bennett','Hip & knee','Nora helps patients explore options for painful hips and knees, from rehabilitation to joint replacement.','Hip and knee arthritis, joint replacement, mobility','Tell Nora which everyday tasks have changed and what you want to do more comfortably.'],
['Dr. Felix Hayes','Sports medicine','Felix works with athletes of all levels, from first-time runners to competitive players.','Sports injuries, knee ligaments, shoulder instability','Bring your training schedule and details about the movement that first caused trouble.'],
['Dr. Claire Lin','Hand & wrist','Claire focuses on the precision movements involved in work, music, sport and daily life.','Hand injuries, wrist conditions, nerve compression','Share examples of the tasks that have become difficult, along with any previous treatment notes.'],
['Dr. Adrian Ellis','Foot & ankle','Adrian helps patients understand how foot and ankle problems affect walking and balance.','Ankle instability, foot pain, tendon injuries','Bring your usual shoes and describe how far you can comfortably walk.']]
const team=[['Sofia Lane','Patient coordinator'],['Aria West','Clinical nurse'],['Maya James','Surgical nurse'],['Ethan Cole','Physiotherapist'],['Daniel Fox','Imaging technician'],['Rose Walker','Nurse lead'],['Noah Cruz','Surgical assistant'],['Leah Stone','Rehabilitation coach'],['Julian Hill','Physiotherapist'],['Amelia Reed','Patient services']]
const tech=[['Magnetic Resonance','MRI','During an MRI, a series of detailed images lets the specialist examine structures such as discs, ligaments and cartilage. The consultation connects those images with your symptoms and movement.'],['Standing X-Ray','Digital imaging','Standing images show the position of bones and joints while they support your weight. A specialist can use these views to discuss alignment with you.'],['Robotic Assistance','Surgical planning','A robotic arm can help a surgeon follow an individual surgical plan. The surgeon guides the equipment throughout the procedure.']]
const steps=[['Consultation','Tell us what has changed, when it began and what you would like to get back to.'],['Assessment','Your specialist examines your movement and reviews any relevant scans with you.'],['Treatment','Discuss the available options, trade-offs and timing. Decide together what fits your goals.'],['Recovery','Work with your care team on the activities you want to resume and review progress at follow-up visits.']]
const stories=[['Back to Running','Alex · Sports medicine','Alex missed the Saturday loop along the river with his friends. When his knee began to hurt, he put his running shoes away.','His first goal was to walk that route comfortably. Over time, his team helped him build up to short stretches of running. The morning he met his friends at the starting point again, he left his watch at home.'],['The Trail Ahead','Helen · Hip care','Helen had hiked the same ridge every spring. By the time she came in, the steep descent was the part she worried about most.','She and her physiotherapist focused on the movements that made downhill steps hard. Her first outing back was a short trail with a view of the ridge.'],['On Court Again','Eva · Shoulder care','Eva could still rally with friends, but the overhead serve had become difficult. She wanted to play a full set with her sister.','At each visit, Eva brought notes from the court. She worked through a gradual return with her care team and eventually called her sister to book their usual Sunday hour.']]
const articles=[['Reading Your Scan','What to ask when you review your images.','Ask your specialist to point out the area being discussed and explain how it relates to your symptoms. A useful final question is whether the image changes the options available to you.',6],['Your First Appointment','A little preparation for the conversation.','Bring your existing reports, a list of questions and a short history of the problem. Think of one activity that would make a difference to your daily life.',7],['Planning Your Recovery','Choosing milestones that fit your life.','A goal might be climbing the stairs at home or getting back to a weekly class. Ask your care team how you will measure progress and when you will review the plan.',8],['Inside the MRI Suite','Get to know the room before your visit.','The scanner has a sliding table and a wide circular opening. Your imaging team will explain the sounds, positioning and screening process before the appointment begins.',0]]
const img=(file,alt='')=>'<img loading="lazy" src="img/'+file+'.webp" alt="'+alt+'">'
function tile(file,title,subtitle,action){
 const tag=action?'button':'div'
 return '<'+tag+' class="tile reveal" '+action+'>'+img(file)+(action?'<span class="plus" aria-hidden="true">+</span>':'')+'<div><h3>'+title+'</h3><small>'+subtitle+'</small></div></'+tag+'>'
}
$('.staff').innerHTML=team.map(([n,r],i)=>tile('staff'+i,n,r,'')).join('')
$('.machines').innerHTML=tech.map(([n,r],i)=>tile('grid'+i,n,r,'data-tech="'+i+'"')).join('')
$('.steps').innerHTML=steps.map(([n,p],i)=>'<article class="step reveal"><strong>0'+(i+1)+'</strong><h3>'+n+'</h3><p>'+p+'</p></article>').join('')
$('.stories').innerHTML=stories.map(([n,r],i)=>tile('grid'+(3+i),n,r,'data-story="'+i+'"')).join('')
$('.articles').innerHTML=articles.map(([n,p,,f],i)=>'<button class="article reveal" data-article="'+i+'">'+img('grid'+f)+'<h3>'+n+'</h3><p>'+p+'</p><small>Read article</small></button>').join('')
let active=0
$('.stage').innerHTML=doctors.map(([n],i)=>'<button data-doc="'+i+'" aria-label="'+n+'">'+img('portrait'+i)+'</button>').join('')
$('#choices').innerHTML=doctors.map(([n,r],i)=>'<button data-doc="'+i+'" aria-label="'+n+', '+r+'">'+img('portrait'+i)+'</button>').join('')
function choose(i){
 active=(i+5)%5
 all('.stage button').forEach((b,j)=>{const pos=(j-active+7)%5-2;b.dataset.pos=pos;b.inert=pos===0||Math.abs(pos)>1})
 all('#choices button').forEach((b,j)=>b.setAttribute('aria-pressed',j===active))
 const [n,r,p]=doctors[active]
 $('.bio').innerHTML='<div><div class="eyebrow">'+r+'</div><h3>'+n+'</h3><p>'+p+'</p><button class="link" data-profile>View full profile</button></div>'
}
choose(0)
$('#prev').onclick=()=>choose(active-1)
$('#next').onclick=()=>choose(active+1)
let start
$('.specialists').addEventListener('touchstart',e=>start=e.touches[0].clientX,{passive:true})
$('.specialists').addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-start;if(Math.abs(dx)>55)choose(active-Math.sign(dx))},{passive:true})
const dialog=$('dialog'),content=$('.content')
function openPanel(label,title,body,pic){
 dialog.classList.toggle('wide',!!pic);dialog.classList.toggle('drawer',!!pic&&pic.startsWith('portrait'))
 content.innerHTML=(pic?img(pic):'')+'<article><div class="eyebrow">'+label+'</div><h2 id="detailTitle">'+title+'</h2>'+body+'</article>'
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
 $('.close').focus({preventScroll:true})
}
$('.close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
const bookButton='<button class="primary" data-book>Book a Visit</button>'
const paras=(...args)=>args.map(p=>'<p>'+p+'</p>').join('')
function book(){
 const agenda=document.querySelector("nexa-agenda")
 if(agenda?.choose) return agenda.choose(active)
 openPanel('Appointment preview','Book a Visit','<form><label>Specialist<select name="doctor">'+doctors.map(([n,r],i)=>'<option value="'+i+'" '+(active===i?'selected':'')+'>'+n+' · '+r+'</option>').join('')+'</select></label><label>Preferred date<input type="date" name="date" required></label><label>Preferred time<select name="time"><option>Morning</option><option>Afternoon</option></select></label><small>Demo only. This preview does not send a request or reserve an appointment.</small><button class="primary">Review visit</button></form>')
 const form=$('form'),today=new Date()
 form.elements.date.min=new Date(+today-today.getTimezoneOffset()*60000).toISOString().slice(0,10)
 form.onsubmit=e=>{e.preventDefault();const d=doctors[form.elements.doctor.value],day=new Date(form.elements.date.value+'T12:00:00').toLocaleDateString('en-US',{dateStyle:'long'});openPanel('Appointment preview','Your visit',paras(d[0]+' · '+d[1],day+' · '+form.elements.time.value,'This is a demo. No appointment has been booked.')+'<button class="primary" data-dismiss>Done</button>')}
}
const menu=$('.menu'),nav=$('nav')
function toggleMenu(on){nav.classList.toggle('open',on);menu.setAttribute('aria-expanded',on)}
menu.onclick=()=>toggleMenu(!nav.classList.contains('open'))
document.addEventListener('keydown',e=>{if(e.key==='Escape') toggleMenu(false)})
document.addEventListener('click',e=>{
 if(!menu.contains(e.target))toggleMenu(false)
 const b=e.target.closest('button');if(!b)return
 const d=b.dataset
 if('doc'in d)choose(+d.doc)
 if('dismiss'in d)dialog.close()
 if('book'in d)book()
 if('profile'in d){const [n,r,p,t,f]=doctors[active];openPanel(r,n,paras(p,t,f)+bookButton,'portrait'+active)}
 if('tech'in d){const [n,r,p]=tech[d.tech];openPanel(r,n,paras(p)+bookButton,'grid'+d.tech)}
 if('story'in d){const [n,r,p,q]=stories[d.story];openPanel('Illustrative story',n,paras(r,p,q),'grid'+(3+Number(d.story)))}
 if('article'in d){const [n,p,q,f]=articles[d.article];openPanel('Inside Atlas',n,paras(p,q)+bookButton,'grid'+f)}
 if(b.matches('.wa'))openPanel('Contact','WhatsApp',paras('This preview has no clinic phone number connected. You can explore the appointment form here.')+bookButton)
})
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const appear=new IntersectionObserver(entries=>entries.forEach(item=>{if(item.isIntersecting){item.target.classList.remove('waiting');appear.unobserve(item.target)}}),{rootMargin:'0px 0px -3%'})
all('.reveal').forEach(el=>{el.classList.add('waiting');appear.observe(el)})
const sections=all('nav a').map(a=>[a,$(a.hash)])
const film=$('.cinema>img'),hero=$('.hero'),scan=$('.scan img')
let pending=false
function track(){
 pending=false
 sections.forEach(([a,s])=>{let r=s.getBoundingClientRect();a.classList.toggle('active',r.top<=innerHeight*.42&&r.bottom>innerHeight*.42)})
 if(reduced)return
 const rect=film.parentNode.getBoundingClientRect()
 if(rect.top<innerHeight&&rect.bottom>0)film.style.scale=1+.1*(1-rect.top/innerHeight)
 if(scrollY<innerHeight)scan.style.transform='translateY('+scrollY*.1+'px)'
}
addEventListener('scroll',()=>{if(!pending){pending=true;requestAnimationFrame(track)}},{passive:true});track()
if(!reduced){
 const canvas=$('canvas'),ctx=canvas.getContext('2d'),particles=Array.from({length:155},()=>[Math.random(),Math.random(),Math.random(),Math.random()*6])
 let raf,last=0
 function resize(){canvas.width=canvas.clientWidth;canvas.height=canvas.clientHeight}
 resize();addEventListener('resize',resize)
 function animate(t){
  raf=requestAnimationFrame(animate);if(t-last<33)return;last=t
  const w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h)
  for(const [x,y,s,a] of particles){
   const px=x*w+Math.sin(a+t*.00042)*9,py=((y+1-(t*(.000009+s*.000013))%1)%1)*h
   ctx.fillStyle='rgba(141,219,255,'+(.15+.32*s+.13*Math.sin(a+t*.002))+')'
   ctx.beginPath();ctx.arc(px,py,.25+s*.95,0,Math.PI*2);ctx.fill()
  }
 }
 new IntersectionObserver(([v])=>{cancelAnimationFrame(raf);if(v.isIntersecting)raf=requestAnimationFrame(animate)}).observe(hero)
}

;document.querySelector("nexa-agenda").catalog={doctors}
