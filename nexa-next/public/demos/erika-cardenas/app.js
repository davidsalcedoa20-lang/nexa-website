const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const stage=$('.stage'), story=$('#inicio'), scenes=$$('.scenes button'), slides=$$('.intro section');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let active=-1, split=false;
const step=()=>Math.max(1,(story.offsetHeight-stage.offsetHeight)/2.24);
function setSplit(value){
  split=value;
  $('#split').setAttribute('aria-pressed',value);
  $('#split span').textContent=value?'Unir piezas':'Separar piezas';
}
function updateText(value){
  const n=Math.round(value);
  if(n!==active){
    if(n!==1) setSplit(false);
    const previous=active;
    active=n;
    $('#label').textContent=scenes[n].ariaLabel;
    $('#explore span:last-child').textContent=n===2?'Conoce a Erika':'Desliza para explorar';
    slides.forEach((s,i)=>{s.inert=i!==n;scenes[i].setAttribute('aria-pressed',i===n)});
    if(previous!==-1&&!reduced.matches){
      slides.forEach(s=>s.getAnimations().forEach(a=>a.cancel()));
      const dy=(previous<n?1:-1)*18;
      slides[previous].animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY('+(-dy)+'px)'}],{duration:175,easing:'ease-out'});
      slides[n].animate([{opacity:0,transform:'translateY('+dy+'px)'},{opacity:1,transform:'none'}],{delay:110,duration:360,easing:'ease-out',fill:'backwards'});
    }
  }
}
function go(i){if(i>2) $('#clinica').scrollIntoView();else scrollTo(0,step()*i)}
$('#split').onclick=()=>setSplit(!split);
$('#explore').onclick=()=>go(active+1);
$('#return').onclick=()=>go(1);
scenes.forEach((b,i)=>b.onclick=()=>go(i));
function menu(open){$('#toggle').setAttribute('aria-expanded',open);$('#links').classList.toggle('open',open)}
$('#toggle').onclick=()=>menu(!$('#links').classList.contains('open'));
document.addEventListener('click',e=>{if(!e.target.closest('#toggle'))menu(false)});
addEventListener('scroll',()=>{$('header').classList.toggle('solid',scrollY>story.offsetHeight-stage.offsetHeight+30)},{passive:true});
$$('details').forEach(d=>d.ontoggle=()=>{if(d.open)$$('details').forEach(o=>{if(o!==d)o.open=false})});
const viewer=$('#viewer');
const pictures=[13,2,14,1,3,4,5,6,7,8,9,10,11,12];
let photo=0,startX;
function show(k){
  photo=(k+pictures.length)%pictures.length;
  const image=$('#viewer img');
  image.src='sonrisa-'+pictures[photo]+'.jpg';
  image.alt=pictures[photo]===4?'Comparación de dos fotografías de una sonrisa':'Sonrisa de la galería de la Dra. Erika Cárdenas';
  $('#photoIndex').textContent=(photo+1)+' de '+pictures.length;
  if(!viewer.open)viewer.showModal();
}
$('#allPhotos').onclick=()=>show(0);
viewer.addEventListener('touchstart',e=>{startX=e.touches[0].clientX},{passive:true});
viewer.addEventListener('touchend',e=>{
 const distance=e.changedTouches[0].clientX-startX;
 if(Math.abs(distance)>55)show(photo+(distance<0?1:-1));
},{passive:true});
$$('button.photo').forEach((b,i)=>b.onclick=()=>show(i));
$('.forward').onclick=()=>show(photo+1);$('.back').onclick=()=>show(photo-1);
addEventListener('keydown',e=>{
  if(e.key==='Escape')menu(false);
  if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
  const dir=e.key==='ArrowRight'?1:-1;
  if(viewer.open)show(photo+dir);
  else if(scrollY<=step()*2+1&&!$('dialog[open]')&&!e.target.closest('select'))go(Math.max(0,active+dir));
});
$$('dialog').forEach(d=>{
 d.querySelector('.close').onclick=()=>d.close();
 d.onclick=e=>{if(e.target===d&&!d.matches(':hover'))d.close()};
});
const date=new Date();date.setHours(0,0,0,0);
let chosen=new Date(date);chosen.setDate(chosen.getDate()+1);
if(chosen.getDay()===0)chosen.setDate(chosen.getDate()+1);
const month=new Date(chosen.getFullYear(),chosen.getMonth(),1);
function calendar(){
 const y=month.getFullYear(),m=month.getMonth();
 $('#month').textContent=month.toLocaleDateString('es-CO',{month:'long',year:'numeric'});
 $('#prev').disabled=month<=new Date(date.getFullYear(),date.getMonth(),1);
 $('#next').disabled=month>=new Date(date.getFullYear(),date.getMonth()+6,1);
 const grid=$('#days');grid.replaceChildren();
 for(const letter of 'LMMJVSD'){const el=document.createElement('span');el.textContent=letter;grid.append(el)}
 for(let i=1;i<=new Date(y,m+1,0).getDate();i++){
  const day=new Date(y,m,i),btn=document.createElement('button');
  if(i===1)btn.style.gridColumn=(day.getDay()||7);
  btn.disabled=day<=date||day.getDay()===0;btn.textContent=i;
  btn.setAttribute('aria-pressed',+day===+chosen);
  btn.onclick=()=>{chosen=day;calendar()};grid.append(btn);
 }
 $('#book').disabled=!chosen;
}
function move(dir){month.setMonth(month.getMonth()+dir);chosen=null;calendar()}
$('#prev').onclick=()=>move(-1);$('#next').onclick=()=>move(1);
$$('#hours button').forEach(btn=>btn.onclick=()=>$$('#hours button').forEach(b=>b.setAttribute('aria-pressed',b===btn)));
$('#hours button').click();
$('#book').onclick=()=>{
 const sede=$('#branch').selectedOptions[0].textContent;
 const day=chosen.toLocaleDateString('es-CO',{dateStyle:'full'}),hour=$('#hours [aria-pressed=true]').textContent;
 const service=$('#service').value;
 $('#booking p').textContent=sede+' · '+service+'\n'+day+'\n'+hour;
 const message='Hola, quisiera solicitar una valoración de '+service+' con la Dra. Erika Cárdenas en '+sede+'. ¿Hay disponibilidad para el '+day+' a las '+hour+'?';
 $('#whatsapp').href='https://wa.me/'+$('#branch').value+'?text='+encodeURIComponent(message);
 $('#booking').showModal();
};
$('.closeBook').onclick=()=>$('#booking').close();
calendar();updateText(0);
