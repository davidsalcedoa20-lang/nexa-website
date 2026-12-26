const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const clamp=x=>Math.max(0,Math.min(x,1)),mix=(a,b,t)=>a+(b-a)*t;
function smooth(t,a,b){const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
const studio=$('#studio'),road=$('#inicio'),range=$('#angle'),car=$('#car'),advance=$('#advance');
let draw=null,frame,prev=0,progress=0,target=0,angle=105,goal=105,drag,stage=0;
const scrollLength=()=>road.offsetHeight-studio.offsetHeight;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const go=p=>window.scrollTo({top:scrollLength()*p,behavior:reduced.matches?'instant':'smooth'});
function render(time){
 frame=null;const dt=prev?Math.min(65,time-prev):30;prev=time;
 const rate=reduced.matches?1:1-Math.exp(-dt/82);
 progress=mix(progress,target,rate);angle=mix(angle,goal,rate);
 if(Math.abs(progress-target)<.00007)progress=target;
 if(Math.abs(angle-goal)<.035)angle=goal;
 const p=progress,w=studio.offsetWidth,h=studio.offsetHeight,small=(w<=800||w<=h)&&!(h<=540&&w>h);
 const rotation=smooth(p,0,.255),opening=smooth(p,.12,.275)*(1-smooth(p,.91,1)),enter=smooth(p,.355,.618)*(1-smooth(p,.764,.982));
 const last=smooth(p,.79,.987);
 let cx=small?.5+.071*Math.cos(.6+(angle-105)*Math.PI/180)*Math.sin(.6+(angle-105)*Math.PI/180)*1.65*(1-rotation):mix(mix(.695,.334,rotation),.5,last),cy=small?.588:.507;
 cx=mix(cx,small?.5:.649,enter);cy=mix(cy,small?.595:.5,enter);
 if(draw)draw({w,h,small,angle,rotation,opening,enter,cx,cy});
 const fade=(el,v)=>{el.style.opacity=v;el.inert=v<.3;el.setAttribute('aria-hidden',v<.3)};
 fade($('#modelNote'),1-smooth(p,.02,.132));fade($('#hero'),1-smooth(p,.02,.132));fade($('#review'),smooth(p,.17,.25)*(1-smooth(p,.37,.461)));fade($('#history'),smooth(p,.545,.626)*(1-smooth(p,.76,.837)));
 fade($('#rotator'),draw?1-smooth(p,.042,.15):0);
 $('#lights').style.transform='translateX('+(-rotation*65+last*28)+'%)';$('#lights').style.opacity=1-smooth(enter,.1,.72);
 $('#ground').style.backgroundPositionX=(cx-.5)*w+'px';
 $('#ground').style.top=(cy*100+(small?2:5))+'%';$('#shade').style.opacity=smooth(enter,.61,.93);
 stage=p<.155?0:p<.5?1:p<.85?2:3;
 const label=['Abrir puerta','Entrar al vehículo','Salir del vehículo','Ver inventario'][stage];
 if(advance.dataset.step!==label){advance.dataset.step=label;advance.innerHTML=label}
 if(!draw){
 const still=$('#still'),file=['front','side','inside','out'][stage]+(small?'-sm':'')+'.webp';
 if(still.dataset.file!==file){still.dataset.file=file;still.style.backgroundImage='url('+file+')'}
 }
 if(target!==progress||angle!==goal)run();
}
function run(){if(!frame)frame=requestAnimationFrame(render)}
function sync(){target=clamp(scrollY/scrollLength());run()}
addEventListener('scroll',sync,{passive:true});addEventListener('resize',sync);sync();progress=target;
function turn(v){range.value=v;goal=Number(range.value);range.style.setProperty('--pos',(goal/3.6)+'%');run()}
range.oninput=()=>turn(range.value);
car.onpointerdown=e=>{if(progress>.12||!draw)return;drag={x:e.clientX,base:goal};car.setPointerCapture(e.pointerId)};
car.onpointermove=e=>{if(!drag||!car.hasPointerCapture(e.pointerId))return;let x=drag.base+(e.clientX-drag.x)*360/innerWidth;turn((x%360+360)%360);if(Math.abs(angle-goal)>180)angle+=angle>goal?-360:360};
car.onlostpointercapture=()=>drag=null;
advance.onclick=()=>stage===3?$('#inventario').scrollIntoView():go([.303,.683,1][stage]);
function fallback(err){console.warn('Vista alternativa',err);draw=null;$('#still').hidden=false;car.hidden=true;document.body.classList.add('fallback');$('#loading').hidden=true;run()}
car.addEventListener('webglcontextlost',fallback);
const scene=import('./scene.js');
scene.then(m=>m.start(car)).then(f=>{draw=f;$('#still').hidden=true;$('#loading').hidden=true;run()}).catch(fallback);
$('#menu').onclick=()=>$('#menu').setAttribute('aria-expanded',$('#links').classList.toggle('open'));
$('#links').onclick=()=>{$('#menu').setAttribute('aria-expanded','false');$('#links').classList.remove('open')};
const data=all('#grid article'),dialog=$('dialog'),panel=$('#panel');
let favorites=[],only=false;
try{const stored=JSON.parse(localStorage.getItem('jaa-saved'));if(Array.isArray(stored))favorites=stored}catch{}
function show(){
 const order=$('#order').value,brand=$('#brand').value,year=$('#year').value,price=$('#price').value;
 let count=0;
 const list=[...data];if(order)list.sort((a,b)=>(order==='year'?-1:1)*(a.dataset[order]-b.dataset[order]));
 for(const card of list){
 const c=card.dataset,saved=favorites.includes(card.id);
 const btn=card.querySelector('.save');btn.setAttribute('aria-pressed',saved);btn.textContent=saved?'♥':'♡';
 card.hidden=!!((only&&!saved)||(brand&&c.brand!==brand)||(year&&c.year!==year)||(price&&Number(c.price)>Number(price)));
 if(!card.hidden)count++;
 $('#grid').append(card);
 }
 $('#favorites').setAttribute('aria-pressed',only);
 $('#results').innerHTML=(count?count+(count===1?' vehículo':' vehículos'):(only&&!favorites.length?'Aún no tienes carros guardados.':'No hay carros con esos filtros.'))+((brand||year||price||only||order)?'<button id="reset">Ver todos</button>':'');
 if($('#reset'))$('#reset').onclick=()=>{$('#filters').reset();only=false;show()};
}
$('#filters').onchange=show;$('#filters').onsubmit=e=>{e.preventDefault();show();$('#results').scrollIntoView()};
$('#favorites').onclick=()=>{only=!only;show()};show();
function modal(title,content){panel.innerHTML='<h3 id="heading"></h3>'+content;$('#heading').textContent=title;if(!dialog.open)dialog.showModal();dialog.scrollTop=0}
$('#close').onclick=()=>dialog.close();dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
const nameOf=card=>card.querySelector('h3').textContent;
$('#grid').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 const card=b.closest('article'),id=card.id,name=nameOf(card);
 if(b.matches('.save')){
 favorites=favorites.includes(id)?favorites.filter(v=>v!==id):[...favorites,id];
 try{localStorage.setItem('jaa-saved',JSON.stringify(favorites))}catch{}
 show();(card.hidden?$('#favorites'):b).focus({preventScroll:true});return
 }
 const gallery=[0,1,2,3].map(n=>'<button data-slide="'+n+'" aria-label="Foto '+(n+1)+'" aria-pressed="'+(n===0)+'"><img alt="" src="'+id+'-'+n+'.webp"></button>').join('');
 const contact=card.querySelector('.ask').cloneNode(true);contact.classList.add('cta');contact.lastChild.textContent=' Consultar disponibilidad';
 modal(name,'<img id="large" src="'+id+'-0.webp" alt="'+name+'"><div class="gallery">'+gallery+'</div><b>'+card.querySelector('.desc b').textContent+'</b> · '+card.querySelector('small').textContent+card.querySelector('template').innerHTML+contact.outerHTML+'<button id="schedule" class="outline">Proponer una visita</button>');
 $('#schedule').onclick=()=>visit(id);
 all('[data-slide]').forEach(t=>t.onclick=()=>{all('[data-slide]').forEach(v=>v.setAttribute('aria-pressed',v===t));$('#large').src=t.firstElementChild.src;$('#large').alt=name+' · '+t.getAttribute('aria-label')});
};
function visit(id=''){
 const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 modal('Proponer una visita','<p>Elige una fecha en Orlando. Jordany te confirmará por WhatsApp la disponibilidad, la hora y el punto de encuentro.</p><form id="appointment"><label>Carro<select id="vehicle"><option value="">Quiero conocer las opciones</option>'+data.map(c=>'<option value="'+c.id+'" '+(id===c.id?'selected':'')+'>'+nameOf(c)+'</option>').join('')+'</select></label><label>Fecha preferida<input type="date" id="date" min="'+date+'" required value="'+date+'"></label><label>Horario preferido<select id="period"><option>Por la mañana</option><option>Por la tarde</option><option>Sin preferencia</option></select></label><button class="cta">Continuar en WhatsApp</button></form>');
 $('#appointment').onsubmit=e=>{e.preventDefault();
 const v=$('#vehicle').value,day=$('#date').value.split('-').reverse().join('/'),when=$('#period').value.toLowerCase();
 const message='Hola, Jordany. Me gustaría ver '+(v?'el '+nameOf(document.getElementById(v)):'los carros disponibles')+' en Orlando el '+day+(when==='sin preferencia'?'':', '+when)+'. ¿Me confirmas si es posible y dónde nos encontramos?';
 window.open('https://wa.me/16892536000?text='+encodeURIComponent(message),'_blank','noopener,noreferrer')};
}
$('.visit').onclick=()=>visit();
$('#credits').onclick=()=>modal('Créditos 3D','<p><a href="https://sketchfab.com/3d-models/bmw-m4-csl-2023-26d05968e63b4fc28205cbb9abb0ea41">BMW M4 CSL 2023</a> de <a href="https://sketchfab.com/BlackSnow02">Black Snow</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. <a href="https://github.com/AshishB2000/bmw-m4-csl-configurator/blob/main/ATTRIBUTION.md">Versión comprimida</a> adaptada con materiales, iluminación, instrumentos, bisagra y recorrido de cámara para JAA AutoNation. Motor ilustrativo creado con Meshy.</p><p>Fotos y fotogramas del inventario de JAA AutoNation en Instagram. El BMW del recorrido es una exhibición virtual. Proyecto independiente sin afiliación con los fabricantes.</p>');
$('#motor').onclick=async()=>{
 modal('Motor en detalle','<canvas tabindex="0" aria-label="Motor 3D giratorio"></canvas><div id="zoom" hidden><button aria-label="Alejar motor" id="minus">−</button><button aria-label="Acercar motor" id="plus">+</button></div><small id="hint">Cargando motor…</small><p>Modelo 3D ilustrativo. Pregunta a Jordany por las especificaciones del motor del carro que te interesa.</p>');
 const canvas=$('#panel canvas');let dispose;dialog.addEventListener('close',()=>dispose?.(),{once:true});
 try{dispose=await (await scene).engine(canvas);if(!dialog.open||!canvas.isConnected)return dispose();$('#zoom').hidden=false;$('#hint').textContent='Arrastra o usa las flechas para girar.'}catch{if($('#hint')){$('#hint').textContent='Vista 3D no disponible en este navegador.';canvas.hidden=true}}
}
