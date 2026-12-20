const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const film=$('canvas'),ctx=film.getContext('2d'),buttons=all('.timeline button'),dialog=$('dialog'),panel=$('#content')
const scenes=[
 [0,6,'Premium clarity','See it<br>form.','Two clear lenses meet a sculpted frame of warm tortoiseshell and fine gold details.'],
 [14,24,'Premium craft','Precision in<br>every detail.','Fine gold lines trace the brow and bridge, joining two softly rounded acetate rims.'],
 [40,46,'Considered design','Designed<br>to last.','Slim gold-tone temples taper gently into curved tips that follow the shape of the ear.'],
 [54,70,'Crafted with care','A home for<br>what you see.','A lined case with a curved flap and a single brass snap protects your frames between wears.'],
 [79,89,'The complete set','Ready for<br>every day.','The temples fold behind the lenses. The frame settles into its case, ready for the next journey.']
]
const path=i=>'film/'+String(i).padStart(3,'0')+'.webp',frames=[],reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let playing=!reduced,active=0,position=reduced?36:0,last=0,rendered=-1,visible=true,fade=0,prevX=0,looped=false
const pause=()=>{ $('#motion').classList.toggle('paused',!playing);$('#motion').setAttribute('aria-label',playing?'Pause animation':'Play animation') }
function textFrame(i){
 if(i!==active){
 active=i;const a=scenes[i];$('#words').innerHTML='<div class="eyebrow">'+a[2]+'</div><h1 class="'+(i?'long':'')+'">'+a[3]+'</h1><p>'+a[4]+'</p>'
 if(!reduced)$('#words').animate([{opacity:0,transform:'translateY(13px)'},{opacity:1,transform:'none'}],{duration:350})
 }
 buttons.forEach((b,j)=>b.setAttribute('aria-current',i===j))
}
function paint(i){
 const img=frames[i];if(!img?.naturalWidth||rendered===i)return false
 ctx.clearRect(0,0,1020,816);ctx.drawImage(img,0,0)
 rendered=i
 film.style.transform='scale('+(i<11?1.16:1)+')'
 $('.shadow').style.opacity=i<12?.38:i>57?.97:.63
 $('.shadow').style.transform='translateY('+(i>56?-56:0)+'%) skewX(-47deg)'
 return true
}
function jump(i){
 i=(i+5)%5;playing=false;pause();position=scenes[i][1];textFrame(i);paint(position);fade=0;film.style.opacity=1
}
buttons.forEach((b,i)=>b.onclick=()=>jump(i));$('.left').onclick=()=>jump(active-1);$('.right').onclick=()=>jump(active+1)
$('#motion').onclick=()=>{playing=!playing;pause()}
$('.hero').addEventListener('pointerdown',e=>prevX=e.clientX)
$('.hero').addEventListener('pointerup',e=>{if(e.pointerType==='touch'&&Math.abs(e.clientX-prevX)>55)jump(active+(e.clientX<prevX?1:-1))})
function tick(now){
 requestAnimationFrame(tick)
 const dt=Math.min(66,now-last);last=now
 if(!visible||dialog.open||document.hidden)return
 let current=Math.floor(position)
 if(playing){
  const speed=current<8?6:current<17?13:current<45?14:current<59?12:current<86?13:4
  if(current>=92){fade+=dt;film.style.opacity=Math.max(0,1-fade/340);if(fade>=345){position=0;fade=0;looped=true}}
  else if(frames[current+1]?.naturalWidth)position=Math.min(92,position+dt*.00146*speed)
 }
 const i=Math.floor(position)
 if(i!==rendered&&paint(i)){
  if(i<4)film.style.opacity=playing&&looped?.55+i*.15:1
  else film.style.opacity=1
  textFrame(scenes.findLastIndex(a=>a[0]<=i))
 }
}
pause();textFrame(reduced?1:0)
new IntersectionObserver(([e])=>visible=e.isIntersecting).observe($('.hero'))
let queue=[...new Set([0,36,6,24,46,70,89,...Array.from({length:93},(_,i)=>i)])]
async function load(){while(queue.length){let i=queue.shift(),im=new Image;frames[i]=im;im.src=path(i);try{await im.decode()}catch{im.src=path(i)} }}
for(let n=0;n<4;n++)load()
requestAnimationFrame(tick)
const items=[['Havana 01',36,'Tortoiseshell acetate, gold-tone temples and clear lenses. The signature double bridge is paired with adjustable nose pads.'],['The travel case',70,'A fold-over espresso case with a soft tan lining and a brass snap. Shown with the Havana 01 frame.']]
let saved=[],bag=[]
function read(){try{saved=JSON.parse(localStorage.aureliaSaved||'[]');bag=JSON.parse(localStorage.aureliaBag||'[]')}catch{}$('#qty').textContent=bag.length}
function save(){try{localStorage.aureliaSaved=JSON.stringify(saved);localStorage.aureliaBag=JSON.stringify(bag)}catch{}$('#qty').textContent=bag.length}
const tile=i=>'<button class="tile" data-item="'+i+'"><div><img src="'+path(items[i][1])+'" alt=""></div>'+items[i][0]+'</button>'
read();$('.shelf').innerHTML=tile(0)+tile(1)
const details='<details><summary>How do I clean the lenses?</summary><p>Rinse off loose dust with lukewarm water. Dry gently with a clean microfiber cloth.</p></details><details><summary>How should I store my frame?</summary><p>Fold the temples inward, then place the glasses in the lined case with the lenses facing up.</p></details><details><summary>Can I place an order?</summary><p>This is an interactive concept. Your selections stay on this device and no payment is collected.</p></details>'
function show(name){
 let h='<h2>'+name+'</h2>'
 const list=arr=>arr.map(tile).join('')
 if(name==='Menu')h+='<a class="line" href="#collection">Collection</a><a class="line" href="#craft">Craft</a><button class="line" data-modal="Stores">Stores</button><button class="line" data-modal="About">About</button>'
 if(name==='Search')h+='<input type="search" placeholder="Search frames and cases" aria-label="Search products"><div id="results">'+list([0,1])+'</div>'
 if(name==='Wishlist')h+=saved.length?list(saved):'<p>Keep your favourite designs here.</p>'+list([0,1])
 if(name==='Bag')h+=bag.length?'<p>Preview only. Your bag is saved on this device.</p>'+bag.map(i=>tile(i)+'<button class="under" data-remove="'+i+'">Remove</button><hr>').join(''):'<p>Your bag is empty.</p><a href="#collection" class="line">Discover the collection</a>'
 if(name==='About')h+='<p>Aurelia is a concept eyewear collection built around a single silhouette, the Havana 01. Follow each piece from the clear lenses to the final fold.</p><a class="line" href="#craft">Explore the craft</a>'
 if(name==='Stores')h+='<p>This concept collection is on display online only.</p><a href="#collection" class="line">Visit the collection</a>'
 if(name==='Help'||name==='Care')h+=details
 if(Number.isInteger(name)){
 let a=items[name]
 h='<h2>'+a[0]+'</h2><img class="product" src="'+path(a[1])+'" alt="'+a[0]+'"><p>'+a[2]+'</p><button class="dark" data-bag="'+name+'">'+(bag.includes(name)?'View bag':'Add to bag')+'</button><button class="alt" data-like="'+name+'">'+(saved.includes(name)?'Remove from wishlist':'Save to wishlist')+'</button><p>Concept preview · Not for sale</p>'
 }
 panel.innerHTML=h;if(!dialog.open)dialog.showModal();dialog.scrollTop=0
 if(name==='Search'){const input=$('input');input.focus();input.oninput=()=>$('#results').innerHTML=list([0,1].filter(i=>items[i].join(' ').toLowerCase().includes(input.value.toLowerCase().trim())))||'<p>No matching designs.</p>'}
}
document.addEventListener('click',e=>{
 let b=e.target.closest('button,a');if(!b)return
 let d=b.dataset
 if(b.closest('dialog')&&b.tagName==='A')dialog.close()
 if(d.modal)show(d.modal==='Frame'?(active===3?1:0):d.modal)
 if(d.item!=null)show(+d.item)
 if(d.bag!=null){if(!bag.includes(+d.bag))bag.push(+d.bag);save();show('Bag')}
 if(d.remove!=null){bag=bag.filter(i=>i!==+d.remove);save();show('Bag')}
 if(d.like!=null){let i=+d.like;saved=saved.includes(i)?saved.filter(j=>j!==i):saved.concat(i);save();show(i)}
})
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.clientX<dialog.getBoundingClientRect().left)dialog.close()}
