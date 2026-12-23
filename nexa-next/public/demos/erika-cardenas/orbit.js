(()=>{
 const box=$('.orbit'), front=$('#thread'), back=$('#halo');
 const fg=front.getContext('2d'), bg=back.getContext('2d');
 const {sin,cos,PI,abs,min,max}=Math, tau=2*PI, n=photos.length;
 const wrap=i=>(i%n+n)%n;
 let w,h,diam,reach,mobile,position=0,goal=0,time=0,last=0,visible=false,frame=0;
 let drag=null,swiped=false,energy=0;
 const field=goldFlow.layer(front);
 const dots=photos.map((b,i)=>{
   const dot=document.createElement('button');
   dot.ariaLabel='Ver '+(b.classList.contains('video')?'video':'foto')+' · '+(i+1)+' de '+n;
   dot.onclick=()=>choose(goal+distance(i,goal));
   $('#pages').append(dot);
   b.onclick=e=>{
     if(swiped&&e.detail)return;
     const delta=distance(i,goal);
     if(delta)choose(goal+delta);else show(i);
   };
   return dot;
 });
 function distance(i,p){return wrap(i-p+n/2)-n/2}
 function wake(){if(visible&&!frame)frame=requestAnimationFrame(draw)}
 function choose(next){
   goal=next;energy=1;
   photos.forEach((b,i)=>{
     const selected=i===wrap(goal);
     b.classList.toggle('current',selected);b.tabIndex=selected?0:-1;
     b.inert=abs(distance(i,goal))>1;
     dots[i].setAttribute('aria-current',String(selected));
   });
   if(!clip.parentElement.classList.contains('current'))clip.pause();
   wake();
 }
 $('.turns>button').onclick=()=>choose(goal-1);
 $('.turns>button:last-child').onclick=()=>choose(goal+1);
 $('#sonrisas').addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
   e.stopPropagation();e.preventDefault();
   choose(goal+(e.key==='ArrowLeft'?-1:1));
   if(box.contains(e.target))photos[wrap(goal)].focus({preventScroll:true});
 });
 box.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return;
   swiped=false;
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:position};
 };
 box.onpointermove=e=>{
   if(!e.isPrimary)return;
   if(!drag||drag.id!==e.pointerId)return;
   const dx=drag.x-e.clientX;
   if(!swiped&&abs(dx)>7&&abs(dx)>abs(drag.y-e.clientY)){
     box.setPointerCapture(e.pointerId);swiped=true;box.classList.add('dragging');
   }
   if(swiped){
     position=drag.start+max(-1,min(1,dx/reach));
     energy=1;
   }
 };
 function release(e){
   if(!drag||drag.id!==e.pointerId)return;
   const dx=drag.x-e.clientX;
   if(swiped)choose(goal+(e.type==='pointerup'&&abs(dx)>min(44,w*.08)?Math.sign(dx):0));
   drag=null;box.classList.remove('dragging');wake();
 }
 box.onpointerup=box.onpointercancel=release;
 box.onlostpointercapture=e=>{if(e.target===box)release(e)};
 // Each portrait moves on the same curved path as its own ring of grains.
 function slot(d,t=0){
   const a=abs(d), side=Math.sign(d);
   const u=min(1,a), outer=max(0,a-1);
   const x=w*.5+side*(reach*sin(u*1.31)/sin(1.31)+outer*w*.14);
   const y=h*(.51-.088*u*u-.052*d-.125*outer)+sin(t*1.1+d*2)*h*.016;
   const r=diam*.5*(1-(mobile?.52:.36)*u*u*(3-2*u))*(1-.65*outer);
   return {x,y,r,alpha:1-easeRange(a,1.03,1.66)};
 }
 function ellipse(a){
   return [w*(.5+.478*cos(a)),h*(.50+.311*sin(a)-.125*cos(a))];
 }
 // The WebGL sculpture and its 2D fallback land on these same three rings.
 let anchors;
 window.orbitTarget=(r,f)=>{
   if(r>.83)return ellipse(f*tau);
   const b=anchors[r<.225?0:r<.605?1:2],a=f*tau;
   return [b.x+(b.r+2)*cos(a),b.y+(b.r+2)*sin(a)];
 };
 function resize(){
   w=box.clientWidth;h=box.clientHeight;mobile=w<=700;
   diam=min(w*(mobile?.55:.34),h*.8);reach=mobile?w*.405:min(w*.313,diam*.99);
   box.style.setProperty('--diam',diam+'px');
   anchors=[-1,0,1].map(d=>slot(d));
   const scale=min(devicePixelRatio,1.6);
   for(const ctx of [fg,bg]){
     ctx.canvas.width=Math.round(w*scale);ctx.canvas.height=Math.round(h*scale);
     ctx.setTransform(scale,0,0,scale,0,0);
   }
   wake();
 }
 // Retain positions for the six streams leaving the lower arc.
 const outgoing=box.outgoing=new Float32Array(600*2);
 const grains=Array.from({length:11200},()=>[Math.random(),Math.random(),Math.random()*tau,Math.random()]);
 const colors=['#ac6317','#e4a439','#f6ca69','#85460a','#d08a24','#fff2c0','#c07e29','#ffd98b'];
 function paint(ctx,i,x,y,size,alpha){
   ctx.fillStyle=colors[i%colors.length];ctx.globalAlpha=min(1,alpha);
   field.paint(ctx,x,y,size);
 }
 function draw(now){
   frame=0;if(!visible)return;
   if(now-last<22&&!drag&&position===goal){wake();return}
   const dt=min(.055,(now-last)/1000);last=now;
   time=goldFlow.time;
   if(!(drag&&swiped)){
     position+=(goal-position)*(1-Math.exp(-dt*7));
     if(abs(goal-position)<.001)position=goal;
   }
   energy*=Math.exp(-dt*3.1);
   field.update(min(128,w*.2));
   for(const ctx of [bg,fg])ctx.clearRect(0,0,w,h);
   const unit=max(.75,min(1.5,w/1050)),count=mobile?4000:10800;
   const rings=photos.map((b,i)=>{
     const d=distance(i,position),s=slot(d,time);
     b.style.transform='translate3d('+(s.x-diam/2)+'px,'+(s.y-diam/2)+'px,0) scale('+s.r*2/diam+')';
     b.style.zIndex=String(100-Math.round(abs(d)*40));b.style.opacity=s.alpha;
     return s;
   });
   const featured=rings[wrap(Math.round(position))];
   // Back half of the gold ellipse disappears behind the portraits.
   for(let i=0;i<count;i++){
     const [q,f,p,v]=grains[i],pulse=.5+.5*cos(p+time*2.5);
     let x,y,ctx=fg,opacity=.86;
     if(i<count*.69){
       const b=i<count*.15?featured:rings[i%n];if(!b.alpha)continue;
       const a=q*tau+time*(.105+.13*v)-position*.61;
       const drift=f**5*(14+energy*32)+2*sin(4*a+time*1.4+p);
       const radius=b.r+unit*(1.5+drift+3*v);
       x=b.x+radius*cos(a);y=b.y+radius*sin(a);
       opacity=b.alpha*(.99-f*.23);
       if(rings.some(c=>c.r>b.r&&c.alpha>.5&&(x-c.x)**2+(y-c.y)**2<c.r*c.r))continue;
     }else{
       const a=q*tau+time*(.17+.12*v)-position*.88;
       [x,y]=ellipse(a);
       if(i>=count-600){const k=2*(count-1-i);outgoing[k]=x;outgoing[k+1]=sin(a)<0?ellipse(-a)[1]:y}
       const scatter=unit*(3+f**5*(i<count*.91?28:94)+energy*17);
       x+=scatter*sin(p+time*.9);y+=scatter*cos(p+time*1.28);
       ctx=sin(a)<0?bg:fg;
       if(ctx===fg&&rings.some(b=>b.alpha>.4&&(x-b.x)**2+(y-b.y)**2<(b.r*.9)**2))ctx=bg;
       opacity=.93-.42*f;
     }
     paint(ctx,i,x,y,unit*(1+1.55*v+1.4*pulse**14),opacity*(.57+.43*pulse));
   }
   wake();
 }
 new ResizeObserver(resize).observe(box);
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;wake()}).observe(box);
 resize();choose(0);
})();
