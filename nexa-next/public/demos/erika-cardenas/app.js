const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const stage=$('.stage'), story=$('#recorrido'), scenes=$$('.scenes button'), slides=$$('.intro section');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let active=-1,joined=false,repair=false,manualJoin=false,manualFix=false;
// The portrait and the first tooth occupy consecutive stops of one fixed stage.
const step=()=>Math.max(1,(story.offsetHeight-stage.offsetHeight)/7.4);
const cover=$('.cover'),portrait=$('.portrait'),hint=$('.cover .down');
const intro=$('.intro'),controls=$('.controls'),shadow=$('.shadow');
function easeRange(x,from,to){
 const t=Math.max(0,Math.min(1,(x-from)/(to-from)));
 return t*t*(3-2*t);
}
let lastReveal=-1;
function reveal(raw){
 const t=Math.min(1,1+raw);
 if(t===lastReveal || (t>0 && t<1 && Math.abs(t-lastReveal)<.0001))return;
 lastReveal=t;
 // Let the text finish its cross-fade even if the scroll stops mid-morph.
 const onCover=t<(cover.inert ? .39 : .45);
 if(cover.inert===onCover){
   cover.inert=!onCover;
   intro.inert=controls.inert=onCover;
 }
 const veil=easeRange(t,.035,.62);
 hint.style.opacity=1-easeRange(t,.09,.46);
 portrait.style.opacity=1-veil;
 portrait.style.translate='0 '+(veil*6)+'%';
 portrait.style.scale=1-.075*veil;
 portrait.style.maskPosition='50% '+(easeRange(t,.025,.7)*135)+'%';
 shadow.style.opacity=easeRange(t,.52,.98);
}
const stops=[0,1,2,3.5,5,6];
function pieces(){
 $('#join').setAttribute('aria-pressed',joined);
 $('#join').textContent=joined?'Separar carillas':'Encajar carillas';
 $('#restore').setAttribute('aria-pressed',repair);
 $('#restore').textContent=repair?'Ver el borde original':'Ver reconstrucción';
}
$('#join').onclick=()=>{manualJoin=true;joined=!joined;pieces()};
$('#restore').onclick=()=>{manualFix=true;repair=!repair;pieces()};
function updateText(value){
 const n=Math.round(value);
 if(n!==active){
   if(n!==2)joined=manualJoin=false;
   if(n!==3)repair=manualFix=false;
   pieces();
    const previous=active;
    active=n;
    $('#label').textContent=scenes[n].ariaLabel;
    $('#explore span:last-child').textContent=n===5?'Ir a la galería':'Desliza para explorar';
    slides.forEach((s,i)=>{s.inert=i!==n;scenes[i].setAttribute('aria-pressed',i===n)});
    if(previous!==-1&&!reduced.matches){
      slides.forEach(s=>s.getAnimations().forEach(a=>a.cancel()));
      const dy=(previous<n?1:-1)*18;
      slides[previous].animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY('+(-dy)+'px)'}],{duration:175,easing:'ease-out'});
      slides[n].animate([{opacity:0,transform:'translateY('+dy+'px)'},{opacity:1,transform:'none'}],{delay:110,duration:360,easing:'ease-out',fill:'backwards'});
    }
  }
}

function assembly(raw){
 const nextJoin=raw>=2.27&&active===2,nextFix=raw>=3.77&&active===3;
 if(!manualJoin&&joined!==nextJoin){joined=nextJoin;pieces()}
 if(!manualFix&&repair!==nextFix){repair=nextFix;pieces()}
}
function go(i,instant=false){
 if(i<0){scrollTo({top:0,behavior:instant?'instant':'auto'});return}
 if(i>5){$('#sonrisas').scrollIntoView();return}
 scrollTo({top:story.offsetTop+step()*(1+stops[i]),behavior:instant?'instant':'auto'});
}
$('#explore').onclick=()=>go(active+1);
$$('[data-go]').forEach(b=>b.onclick=()=>go(Number(b.dataset.go)));
$('a[href="#clinica"]').onclick=e=>{e.preventDefault();go(4)};
scenes.forEach((b,i)=>b.onclick=()=>go(i));
function menu(open){$('#toggle').setAttribute('aria-expanded',open);$('#links').classList.toggle('open',open)}
$('#toggle').onclick=()=>menu(!$('#links').classList.contains('open'));
document.addEventListener('click',e=>{if(!e.target.closest('#toggle'))menu(false)});
function updateHeader(){
 $('header').classList.toggle('solid',scrollY>story.offsetTop+story.offsetHeight-stage.offsetHeight);
}
updateHeader();
addEventListener('scroll',updateHeader,{passive:true});
$$('details').forEach(d=>d.ontoggle=()=>{if(d.open)$$('details').forEach(o=>{if(o!==d)o.open=false})});
const viewer=$('#viewer');

const photos=[0,2,1,3].map(i=>$$("button.photo")[i]);
const clip=$('.video video');
let photo=0,startX;
function preview(){if(!reduced.matches&&!viewer.open)clip.play().catch(()=>{})}
$('.video').onmouseenter=preview;
$('.video').onmouseleave=()=>clip.pause();
$('.video').onfocus=preview;$('.video').onblur=()=>clip.pause();
function show(k){
 clip.pause();
 photo=(k+photos.length)%photos.length;
 const thumb=photos[photo].firstElementChild;
 const media=thumb.cloneNode(false);
 $('#media').replaceChildren(media);
 if(media.tagName==='VIDEO'){
  media.controls=true;media.muted=true;media.play().catch(()=>{});
 }else{
  media.loading='eager';media.alt=photos[photo].ariaLabel.replace('Ampliar ','');
 }
 $('#photoIndex').textContent=(photo+1)+' de '+photos.length;
 if(!viewer.open)viewer.showModal();
}
viewer.onclose=()=>$('#media').replaceChildren();
viewer.addEventListener('touchstart',e=>{startX=e.touches[0].clientX},{passive:true});
viewer.addEventListener('touchend',e=>{
 const distance=e.changedTouches[0].clientX-startX;
 if(Math.abs(distance)>55)show(photo+(distance<0?1:-1));
},{passive:true});
 photos.forEach((b,i)=>b.onclick=()=>show(i));
$('.forward').onclick=()=>show(photo+1);$('.back').onclick=()=>show(photo-1);
addEventListener('keydown',e=>{
  if(e.key==='Escape')menu(false);
  if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
  const dir=e.key==='ArrowRight'?1:-1;
  if(viewer.open)show(photo+dir);
  else if(scrollY>=story.offsetTop-1&&scrollY<=story.offsetTop+step()*7.4&&!$('dialog[open]')&&!e.target.closest('select'))go(Math.max(-1,(cover.inert?active:-1)+dir));
});
$$('dialog').forEach(d=>{
 d.querySelector('.close').onclick=()=>d.close();
 d.onclick=e=>{if(e.target===d&&!d.matches(':hover'))d.close()};
});

$$('#services .service-name').forEach(el=>$('#service').add(new Option(el.textContent)));
const date=new Date();date.setHours(0,0,0,0);
let chosen=new Date(date);chosen.setDate(chosen.getDate()+1);
if(chosen.getDay()===0)chosen.setDate(chosen.getDate()+1);
const month=new Date(chosen.getFullYear(),chosen.getMonth(),1);
function calendar(){
 const y=month.getFullYear(),m=month.getMonth();
 $('#month').textContent=month.toLocaleDateString('es-CO',{month:'long'})+' '+y;
 $('#prev').disabled=month<=new Date(date.getFullYear(),date.getMonth(),1);
 $('#next').disabled=month>=new Date(date.getFullYear(),date.getMonth()+6,1);
 const grid=$('#days');grid.replaceChildren();
 for(const letter of 'LMMJVSD'){const el=document.createElement('span');el.textContent=letter;grid.append(el)}
 for(let i=1;i<=new Date(y,m+1,0).getDate();i++){
  const day=new Date(y,m,i),btn=document.createElement('button');
  if(i===1)btn.style.gridColumn=(day.getDay()||7);
  btn.disabled=day<=date||day.getDay()===0;btn.textContent=i;
  btn.setAttribute('aria-pressed',+day===+chosen);
  btn.ariaLabel=day.toLocaleDateString('es-CO',{dateStyle:'full'});
  btn.onclick=()=>{
   chosen=day;
   grid.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===btn));
   $('#book').disabled=false;
  };grid.append(btn);
 }
 $('#book').disabled=!chosen;
}
function move(dir){month.setMonth(month.getMonth()+dir);chosen=null;calendar()}
$('#prev').onclick=()=>move(-1);$('#next').onclick=()=>move(1);
for(const selector of ['#hours button','#branches button']){
 const buttons=$$(selector);
 buttons.forEach(btn=>btn.onclick=()=>buttons.forEach(b=>b.setAttribute('aria-pressed',b===btn)));
}
$('#hours button').click();
$('#book').onclick=()=>{
 const branch=$('#branches [aria-pressed=true]'),sede=branch.textContent;
 const day=chosen.toLocaleDateString('es-CO',{dateStyle:'full'}),hour=$('#hours [aria-pressed=true]').textContent;
 const service=$('#service').value;
 $('#booking p').textContent=sede+' · '+service+'\n'+day+'\n'+hour;
 const message='Hola, quisiera solicitar una cita para '+service.toLowerCase()+' con la Dra. Erika Cárdenas en '+sede+'. ¿Hay disponibilidad para el '+day+' a las '+hour+'?';
 $('#whatsapp').href='https://wa.me/'+branch.dataset.phone+'?text='+encodeURIComponent(message);
 $('#booking').showModal();
};
$('.closeBook').onclick=()=>$('#booking').close();
calendar();updateText(0);reveal(-1);
if(location.hash==='#clinica')requestAnimationFrame(()=>go(4,true));
