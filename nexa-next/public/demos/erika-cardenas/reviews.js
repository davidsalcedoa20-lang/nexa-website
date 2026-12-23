(()=>{
 const section=$('#reviews'),tabs=$$('.review-picker button'),card=$('.testimony'),controls=$('.opinion-controls');
 const offices=$$('.locations article').map(el=>{
   const t=el.querySelector('template').content;
   const write=el.dataset.write,map=el.querySelector('a.line').href;
   return {name:el.querySelector('h3').textContent,id:new URL(write).searchParams.get('placeid'),write,map,
     rating:Number(el.dataset.rating),count:Number(el.dataset.count),
     reviews:[{text:t.querySelector('q').textContent,name:t.querySelector('cite').textContent,url:map}]};
 });
 const key=$('meta[name="google-maps-browser-key"]').content.trim();
 let loader,active=0,current=0,entered=false,score=5;
 // Use only a web key restricted by referrer and API. Do not persist Places responses.
 function places(){
   if(!loader)loader=new Promise((resolve,reject)=>{
     const script=document.createElement('script');
     window.reviewMapsReady=()=>google.maps.importLibrary('places').then(resolve,reject);
     script.onerror=reject;
     script.src='https://maps.googleapis.com/maps/api/js?'+new URLSearchParams({key,loading:'async',language:'es',region:'CO',v:'weekly',callback:'reviewMapsReady'});
     document.head.append(script);
   });
   return loader;
 }
 async function refresh(i){
   const item=offices[i];
   if(!entered||!key||item.live||item.loading)return;
   item.loading=true;
   try{
     const {Place}=await places();
     const place=new Place({id:item.id,requestedLanguage:'es',requestedRegion:'co'});
     await place.fetchFields({fields:['rating','userRatingCount','reviews','googleMapsURI','attributions']});
     if(!Number.isFinite(place.rating)||!Number.isInteger(place.userRatingCount))return;
     const list=(place.reviews||[]).map(r=>({
       text:r.originalText||r.text||'',name:r.authorAttribution?.displayName,
       profile:r.authorAttribution?.uri,photo:r.authorAttribution?.photoURI,
       url:r.googleMapsURI,when:r.relativePublishTimeDescription,rating:r.rating
     })).filter(r=>r.url&&r.name);
     Object.assign(item,{live:true,rating:place.rating,count:place.userRatingCount,
       reviews:list,map:place.googleMapsURI||item.map,attributions:place.attributions||[]});
     if(active===i){current=0;render()}
   }catch(e){console.warn('Google Places no disponible para esta sede.',e.name)}
   finally{item.loading=false}
 }
 function switchOffice(i,dir=1){
   active=i;current=0;render(dir);refresh(i);
 }
 const both=()=>offices.every(o=>!o.live);
 function advance(dir){
   if(both())return switchOffice(1-active,dir);
   const n=offices[active].reviews.length;
   if(n>1){current=(current+n+dir)%n;render(dir)}
 }
 function render(dir=1){
   const o=offices[active],r=o.reviews[current];
   score=o.rating;
   tabs.forEach((btn,i)=>btn.setAttribute('aria-pressed',i===active));
   const average=$('#average');
   average.textContent=score.toFixed(1).replace('.',',');
   average.ariaLabel=o.name+', '+average.textContent+' de 5';
   $('#review-total').href=o.map;
   $('#review-total span').textContent=o.count+' reseñas';
   const source=$('#review-source');
   source.textContent=o.live?'Reseñas por relevancia de Google · Con autor y enlace':'Fragmentos consultados el 23 de diciembre de 2026';
   for(const a of o.attributions||[]){
     const link=document.createElement('a');link.textContent=a.provider;
     if(a.providerURI)link.href=a.providerURI;
     source.append(' · ',link);
   }
   $('#write-review').href=o.write;
   $('#write-review').ariaLabel='Escribir una reseña en Google Maps para '+o.name;
   $('.testimony blockquote').textContent=r?r.text||'Valoración sin comentario':'Ver todas las reseñas de '+o.name+' en Google Maps';
   $('.testimony blockquote').scrollTop=0;
   const author=$('.author'),avatar=$('.initial');
   author.textContent=r?.name||o.name;
   if(r?.profile)author.href=r.profile;else author.removeAttribute('href');
   avatar.textContent=author.textContent.charAt(0);
   if(r?.photo){
     const img=new Image();img.alt='';img.referrerPolicy='no-referrer';
     img.onerror=()=>{if(avatar.contains(img))avatar.textContent=r.name.charAt(0)};
     img.src=r.photo;avatar.replaceChildren(img);
   }
   $('.posted').textContent=[o.name,r?.rating?r.rating+'/5':'',r?.when].filter(Boolean).join(' · ');
   $('.review-link').href=r?.url||o.map;
   const size=both()?2:o.reviews.length;
   controls.hidden=size<2;
   const dots=$('.indices');
   if(dots.children.length!==size){
     dots.replaceChildren();
     for(let i=0;i<size;i++){
       const b=document.createElement('button');
       b.onclick=()=>both()?switchOffice(i,i-active):(current=i,render());dots.append(b);
     }
   }
   Array.from(dots.children).forEach((b,i)=>{
     b.ariaLabel=both()?'Reseña de '+offices[i].name:'Reseña '+(i+1)+' de '+size;
     b.setAttribute('aria-current',i===(both()?active:current));
   });
   if(!reduced.matches){
     $('.opinion').animate([{opacity:.12,transform:'translateX('+dir*28+'px)'},{opacity:1,transform:'none'}],{duration:340,easing:'ease-out'});
   }
   changed=performance.now();wake();
 }
 tabs.forEach((b,i)=>b.onclick=()=>switchOffice(i,i-active));
 controls.firstElementChild.onclick=()=>advance(-1);
 controls.lastElementChild.onclick=()=>advance(1);
 let start;
 card.onpointerdown=e=>{if(e.isPrimary&&!e.target.closest('a'))start=[e.clientX,e.clientY]};
 card.onpointercancel=()=>start=null;
 card.onpointerup=e=>{
   if(!start)return;
   const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;
   if(Math.abs(dx)>32&&Math.abs(dx)>Math.abs(dy))advance(dx<0?1:-1);
 };
 section.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.target.closest('.locations'))return;
   const dir=e.key==='ArrowLeft'?-1:1;
   e.stopPropagation();e.preventDefault();
   if(tabs.includes(e.target)){switchOffice(1-active,dir);tabs[active].focus()}else advance(dir);
 });
 const art=$('#rating-art'),quote=$('#quote-art');
 const [bg,fg,q]=[...art.querySelectorAll('canvas'),quote].map(c=>c.getContext('2d'));
 const field=goldFlow.layer(fg.canvas),quoteField=goldFlow.layer(quote);
 const {sin,cos,PI,random,min,max}=Math,tau=PI*2;
 let frame=0,time=0,last=0,visible=false,w,h,changed=0;
 const gold=['#904307','#dc8618','#b9610c','#f3b329','#ffde80','#a8550a','#ffd367'];
 const grains=Array.from({length:4850},()=>[random(),random(),random()*tau,random()]);
 // Uniform-area triangles fill a five-pointed star. The rating clips each star horizontally.
 const stars=grains.map(([u,v,a,f],i)=>{
   const k=i%10,b=k*PI/5-PI/2,c=b+PI/5,r=k%2?.45:1,s=k%2?1:.45,d=Math.sqrt(u);
   return [d*((1-v)*cos(b)*r+v*cos(c)*s),d*((1-v)*sin(b)*r+v*sin(c)*s),a,f];
 });
 function wake(){if(visible&&!frame)frame=requestAnimationFrame(draw)}
 function resize(){
   const scale=min(2.5,max(1.5,devicePixelRatio));
   for(const ctx of [bg,fg,q]){
     const el=ctx.canvas;el.width=el.clientWidth*scale;el.height=el.clientHeight*scale;
     ctx.setTransform(scale,0,0,scale,0,0);
   }
   w=fg.canvas.clientWidth;h=fg.canvas.clientHeight;wake();
 }
 function dot(ctx,x,y,s,alpha,color){
   ctx.fillStyle=color;ctx.globalAlpha=alpha;(ctx===q?quoteField:field).paint(ctx,x,y,s);
 }
 function draw(now){
   frame=0;if(!visible)return;
   if(now-last<30){wake();return}
   time=goldFlow.time;
   field.update(min(94,w*.18));quoteField.update(quote.clientWidth*.46);
   const top=fg.canvas.getBoundingClientRect().top;
   const arrival=easeRange(top,innerHeight*.99,innerHeight*.55);
   const form=easeRange(top+h*.807,innerHeight*1.07,innerHeight*.8);
   const punctuation=easeRange(quote.getBoundingClientRect().top,innerHeight,innerHeight*.79);
   last=now;
   const halo=sin(PI*min(1,(now-changed)/620));
   const unit=w/400,Q=quote.clientWidth;
   bg.clearRect(0,0,w,h);fg.clearRect(0,0,w,h);q.clearRect(0,0,Q,Q);
   for(let i=0;i<grains.length;i++){
     const [u,v,p,f]=grains[i],phase=p+time*(.82+v),glow=.64+.36*cos(phase);
     if(i<3200){
       const a=u*tau+time*(.44+f*.23),x=cos(a),y=sin(a);
       const jitter=(2+v**6*22+halo*8)*sin(phase);
       const X=w*.5+x*(w*.423+jitter*unit),Y=h*(.408+.177*y-.135*x)+unit*(jitter+sin(3*a-time)*3);
       dot(y>.5?fg:bg,X,Y,unit*(.7+f*1.68),arrival*(.54+.44*glow)*(1-.28*v),gold[i%7]);
     }
     const [sx,sy]=stars[i],star=Math.floor(i/970),radius=w*.075;
     const fill=score-star>=(sx/.952+1)/2;
     const scatter=unit*(.6+halo*11+v**32*8);
     const X=w*(.5+(star-2)*.164)+sx*radius+scatter*sin(phase);
     const Y=h*.807+sy*radius+scatter*cos(phase)+unit*1.7*sin(time*1.4+star);
     const a=u*tau+time*.47;
     const startX=w*(.5+cos(a)*.423),startY=h*(.408+.177*sin(a)-.135*cos(a));
     dot(fg,startX+(X-startX)*form,startY+(Y-startY)*form,unit*(.87+f*1.42),arrival*(.6+.4*glow),fill?gold[(i+star)%7]:'#e3d5c0');
     if(i<980){
       const a=u*tau,r=Math.sqrt(v)*.18;
       const left=i%2?.72:.28;
       const x=i<620?left+cos(a)*r:left-.16+.26*u*u+(f-.5)*.081;
       const y=i<620?.45+sin(a)*r:.44-.37*u+(v-.5)*.093;
       const start=.5+.4*cos(a+time);
       dot(q,Q*(start+(x-start)*punctuation)+sin(phase)*.78,Q*(.32+.2*sin(a+time)+
         (y-.32-.2*sin(a+time))*punctuation)+cos(phase)*.72,Q*(.016+.026*f),punctuation*(.58+.42*glow),gold[i%7]);
     }
   }
   wake();
 }
 new ResizeObserver(resize).observe(art);
 new IntersectionObserver(([e])=>{
   visible=e.isIntersecting;if(!visible)return;
   if(!entered){entered=true;changed=performance.now();refresh(active)}
   wake();
 }).observe(section);
 resize();render();
})();
