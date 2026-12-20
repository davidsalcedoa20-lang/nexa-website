const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const perfumes=[
 {id:'ambre',name:'Ambre Soir',display:'Ambre <em>Soir</em>',shade:'#efb77e',base:88.4,notes:['Bergamot, pink pepper','Labdanum, saffron','Amber, toasted vanilla'],description:'A glint of bergamot over warm amber, like the last sun on a wooden terrace.',price:145},
 {id:'rose-lune',name:'Rose Lune',display:'Rose <em>Lune</em>',shade:'#efabbc',base:88.1,notes:['Lychee, pink pepper','Damask rose, peony','White musk, cashmere'],description:'Cool lychee and soft rose petals settle into a veil of musk against the skin.',price:155},
 {id:'galet',name:'Galet',display:'Gal<em>et</em>',shade:'#d0d7b0',base:90,notes:['Bitter lemon, sea salt','Fig leaf, iris','Mineral musk, cedar'],description:'The scent of a quiet shoreline. Salt on smooth stone, green fig leaves and pale cedar.',price:150},
 {id:'bleu-minuit',name:'Bleu Minuit',display:'Bleu <em>Minuit</em>',shade:'#88bfff',base:90.8,notes:['Juniper, grapefruit','Lavender, sage','Vetiver, driftwood'],description:'A rush of cold juniper gives way to lavender and the dry warmth of vetiver.',price:165},
 {id:'grenat',name:'Grenat',display:'Gre<em>nat</em>',shade:'#f099a2',base:87.8,notes:['Black cherry, cassis','Rose, dark plum','Tonka bean, sandalwood'],description:'Dark fruit and velvety rose, with a deep sandalwood finish that lingers until dawn.',price:175}
]
const stage=$('#showroom'),gallery=$('.gallery'),details=$('.details'),copy=$('#copy'),panel=$('#panel'),content=$('#content')
const narrow=matchMedia('(max-width:760px),(max-aspect-ratio:11/10)')
let current=-1,volume=50,bag={},modalType='',startX=0,startY=0
try{bag=JSON.parse(localStorage.getItem('majeste-bag-v1'))||{}}catch{}
const price=(i,size)=>perfumes[i].price+(+size===100?75:0)
const image=i=>'<img src="art/'+i+'.webp" draggable="false" alt="">'
gallery.innerHTML=perfumes.map((p,i)=>'<button class="scent" aria-label="Discover '+p.name+'" style="--i:'+i+';--glint:'+p.shade+';--base:'+p.base+'"><span class="frame"><span class="picture">'+image(i)+'</span><span class="mirror" aria-hidden="true">'+image(i)+'</span><span class="label">'+p.name+'</span></span></button>').join('')
const bottles=all('.scent')
/* The gallery is a single fixed plane. Only the viewpoint moves. */
const room=$('.room')
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
let shot={x:0,y:0,z:0},animation=0
function framing(i){
 const width=room.clientWidth,height=room.clientHeight
 if(i<0)return {x:0,y:0,z:0}
 const niche=bottles[i],mobile=narrow.matches
 // Measure unprojected layout, even during an interrupted pan.
 const x=(width-gallery.offsetWidth)/2+niche.offsetLeft+niche.offsetWidth/2
 const y=gallery.offsetTop+niche.offsetTop+niche.offsetHeight
 const floor=mobile ? details.offsetTop-26 : height*.927
 const span=mobile
   ? Math.min((floor-$('header').offsetHeight+10)/.69,width*1.31)
   : Math.min(height*1.1,width*.41*niche.offsetHeight/niche.offsetWidth)
 const zoom=span/niche.offsetHeight
 // World coordinates at the optical center and travel toward the wall.
 return {x:x-width/2,y:y-height/2-(floor-height/2)/zoom,z:1-1/zoom}
}
function project(view){
 shot=view
 const magnification=1/(1-view.z)
 room.style.transform='scale('+magnification+') translate3d('+(-view.x)+'px,'+(-view.y)+'px,0)'
}
function moveCamera(i,previous,instant=false){
 cancelAnimationFrame(animation)
 const from=shot,to=framing(i)
 if(instant||reducedMotion.matches){project(to);return}
 const cross=i>=0&&previous>=0
 const away=i<0
 const distance=Math.hypot(from.x-to.x,from.y-to.y)/room.clientWidth
 const duration=cross?860+Math.min(distance,1)*520:away?1030:1250
 const smooth=t=>t*t*t*(10+t*(-15+6*t))
 const mix=(a,b,t)=>a+(b-a)*t
 let start
 function tick(now){
  start??=now
  const t=Math.min(1,(now-start)/duration)
  const k=smooth(t)
  // Pan slightly ahead of the push in, and pull back before recentering.
  const pan=cross?k:away?smooth(Math.max(0,(t-.09)/.91)):smooth(Math.min(1,t/.91))
  const retreat=cross?Math.min(.31,distance*.47)*4*k*(1-k):0
  project({x:mix(from.x,to.x,pan),y:mix(from.y,to.y,k),z:mix(from.z,to.z,k)-retreat})
  if(t<1)animation=requestAnimationFrame(tick)
  else project(to)
 }
 animation=requestAnimationFrame(tick)
}
function renderDetail(i){
 const p=perfumes[i]
 copy.innerHTML='<div class="kicker">Eau de parfum</div><h2 tabindex="-1">'+p.display+'</h2><p>'+p.description+'</p><dl>'+p.notes.map((note,j)=>'<div><dt>'+['Top','Heart','Base'][j]+'</dt><dd>'+note+'</dd></div>').join('')+'</dl><div class="sizes" aria-label="Bottle size"><button data-size="50" aria-pressed="true">50 ml</button><button data-size="100" aria-pressed="false">100 ml</button><span id="price">€'+p.price+'</span></div><div class="actions"><button id="add" class="buy">'+icon('bag')+'Add to bag</button></div>'
 $('#index').textContent=(i+1)+' / '+perfumes.length
 document.title=p.name+' — Majesté Parfums'
 stage.style.setProperty('--tint',p.shade)
 $('#glow').style.left=((room.clientWidth-gallery.offsetWidth)/2+bottles[i].offsetLeft+bottles[i].offsetWidth/2)+'px'
 $('#glow').style.top=(gallery.offsetTop+bottles[i].offsetTop+bottles[i].offsetHeight*.72)+'px'
 stage.style.setProperty('--accent',p.shade)
}
function route(){
 const i=perfumes.findIndex(p=>p.id===location.hash.slice(1))
 if(i===current)return
 const previous=current
 current=i;volume=50
 window.scrollTo({top:0,behavior:'instant'})
 if(i>=0)renderDetail(i)
 document.body.classList.toggle('detail',i>=0)
 $('.intro').inert=i>=0;details.inert=i<0;gallery.inert=i>=0
 $('.exit').hidden=i<0
 moveCamera(i,previous)
 bottles.forEach((b,n)=>b.classList.toggle('chosen',i===n))
 if(i>=0){
  if(previous>=0&&!matchMedia('(prefers-reduced-motion: reduce)').matches)copy.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:480,easing:'ease-out'})
  if(previous===-1 && document.activeElement===document.body && document.querySelector(':focus-visible'))$('.exit').focus({preventScroll:true})
 }else{
  document.title='Majesté Parfums — The Night Collection'
  if(previous>=0)bottles[previous].focus({preventScroll:true})
 }
}
function change(i){location.hash=perfumes[(i+5)%5].id}
bottles.forEach((b,i)=>b.onclick=()=>change(i))
addEventListener('hashchange',route)
addEventListener('resize',()=>moveCamera(current,current,true))
$('#previous').onclick=()=>change(current-1)
$('#forward').onclick=()=>change(current+1)
$('.exit').onclick=()=>location.hash='collection'
addEventListener('keydown',e=>{
 if(panel.open||current<0)return
 if(e.key==='ArrowRight')change(current+1)
 if(e.key==='ArrowLeft')change(current-1)
 if(e.key==='Escape')location.hash='collection'
})
let dragging=null
stage.addEventListener('pointerdown',e=>{
 if(current<0||!e.isPrimary||e.target.closest('a,button')||e.button!==0)return
 dragging=e.pointerId;startX=e.clientX;startY=e.clientY
 stage.setPointerCapture(dragging)
})
stage.addEventListener('pointercancel',()=>dragging=null)
stage.addEventListener('pointerup',e=>{
 if(dragging!==e.pointerId)return
 dragging=null
 const x=e.clientX-startX,y=e.clientY-startY
 if(current>=0&&Math.abs(x)>55&&Math.abs(y)<Math.abs(x)*.55)change(current+(x<0?1:-1))
})
function entries(){return Object.entries(bag).filter(([key,q])=>/^[0-4]-(50|100)$/.test(key)&&Number.isInteger(q)&&q>0)}
function refresh(){
 $('#count').textContent='('+entries().reduce((a,[,qty])=>a+qty,0)+')'
 try{localStorage.setItem('majeste-bag-v1',JSON.stringify(bag))}catch{}
}
function showPanel(type, markup){
 modalType=type
 content.innerHTML=markup
 if(!panel.open){
  panel.showModal()
  panel.scrollTop=0
 }
}
function showBag(){
 let total=0
 const lines=entries().map(([key,qty])=>{
  const [i,size]=key.split('-'),amount=price(i,size)*qty,p=perfumes[i]
  total+=amount
  return '<div class="bag-line">'+image(i)+'<div><h3>'+p.name+'</h3><small>Eau de parfum · '+size+' ml</small><div class="quantity"><button data-sub="'+key+'" aria-label="Decrease '+p.name+' quantity">'+icon('minus')+'</button>'+qty+'<button data-plus="'+key+'" aria-label="Increase '+p.name+' quantity">'+icon('plus')+'</button></div></div><span>€'+amount+'</span></div>'
 }).join('')
 showPanel('bag','<div class="kicker">Majesté Parfums</div><h2 id="panel-title">Your <em>bag</em></h2>'+(lines?lines+'<div class="subtotal"><span>Subtotal</span><span>€'+total+'</span></div><p class="note">Preview only. Prices are illustrative and checkout is unavailable.</p>':'<p class="empty">Your bag is empty.</p>')+'<button class="buy" data-explore>Explore the collection</button>')
}
$('#openBag').onclick=showBag
$('#maison').onclick=()=>showPanel('maison','<div class="kicker">Maison</div><h2 id="panel-title">Majesté <em>Parfums</em></h2><p>The Night Collection follows the hours between sunset and dawn. Each bottle holds a different moment, from the warmth of amber at dusk to the scent of stone by the sea.</p><div class="house-photo">'+perfumes.map((_,i)=>image(i)).join('')+'</div><p>Choose a bottle to discover its opening, heart and base notes.</p><button data-explore class="buy">Explore the collection</button>')
$('.close').onclick=()=>panel.close()
panel.addEventListener('click',e=>{if(e.target===panel&&e.clientX<panel.getBoundingClientRect().left)panel.close()})
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 const d=b.dataset
 if(d.size){
  volume=+d.size;all('[data-size]').forEach(btn=>btn.setAttribute('aria-pressed',btn===b))
  $('#price').textContent='€'+price(current,volume)
 }
 if(b.id==='add'){
  const key=current+'-'+volume;bag[key]=(bag[key]||0)+1;refresh();showBag()
 }
 if(d.plus||d.sub){
  const key=d.plus||d.sub;bag[key]+=d.plus?1:-1;if(bag[key]<=0)delete bag[key]
  refresh();showBag()
  const next=content.querySelector('[data-'+(d.plus?'plus':'sub')+'="'+key+'"]')
  if(next)next.focus({preventScroll:true});else $('.close').focus()
 }
 if('explore'in d){panel.close();location.hash='collection'}
})
refresh();route()
