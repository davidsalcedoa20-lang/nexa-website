(()=>{
 const section=$('#tratamientos'),grid=$('#services'),cards=$$('.treatment'),icons=$$('.treatment .sculpture');
 const orbitBox=$('.orbit'),canvas=$('#service-flow'),ctx=canvas.getContext('2d');
 const dialog=$('#treatment-info'),hero=dialog.querySelector('.sculpture');
 const {sin,cos,min,max,random,PI}=Math;
 let focus=-1,burst=0,last=0,time=0,frame=0,visible=false,width,height,base,centers=[],rows=[],samples=[];
 const palette=['#98511b','#c47a20','#e7a32c','#ffd777','#b46912','#ffedb3','#d28b24'];
 const field=goldFlow.layer(canvas),detailField=goldFlow.layer(hero);
 const wake=()=>{if(visible&&!frame)frame=requestAnimationFrame(draw)};
 const detail=hero.getContext('2d');
 const gold=['#562801','#753403','#90450a','#a55709','#bc6810','#d18418','#e29a27','#f3b744','#facd6b','#ffe2a2','#fff0c8','#87532b','#97633d','#af8059','#bf9569','#d0af86','#e0c39e','#ecd4af','#f3dfc3','#ffedd3','#fff7e6','#fffdf7'];
 // Every grain keeps its launch point, phase and depth as it settles or scatters.
 function seed(x,y,tone){
   return {x,y,tone,lag:random(),a:random()*2*PI,depth:random(),source:2*Math.floor(random()*600)};
 }
 samples=servicePoints.map(raw=>{
   const coords=atob(raw),pts=[];
   for(let k=0;k<coords.length;k+=3){
     const x=(coords.charCodeAt(k)+.5+.82*(random()-.5))/128-.5;
     const y=(coords.charCodeAt(k+1)+.5+.82*(random()-.5))/128-.5;
     pts.push(seed(x,y,coords.charCodeAt(k+2)));
   }
   return pts;
 });
 const arrows=cards.map(()=>{
   const pts=[];
   for(const [ax,ay,bx,by,count] of [[-.34,.34,.34,-.34,66],[-.21,-.34,.34,-.34,41],[.34,-.34,.34,.21,41]]){
     for(let k=0;k<count;k++){
       const u=k/(count-1);
       pts.push(seed(ax+(bx-ax)*u+.088*(random()-.5),ay+(by-ay)*u+.088*(random()-.5),Math.floor(random()*6)));
     }
   }
   return pts;
 });
 const lifts=new Float32Array(cards.length);
 const trail=Array.from({length:1600},()=>[random(),random(),random()*PI*2]);
 function measure(){
   width=canvas.clientWidth;height=canvas.clientHeight;base=height-section.offsetHeight;
   const density=min(2.5,max(1.5,devicePixelRatio));
   canvas.width=width*density;canvas.height=height*density;ctx.setTransform(density,0,0,density,0,0);
   centers=icons.map((icon,i)=>{
     const b=cards[i],s=icon.offsetWidth;
     const arrow=b.querySelector('.tip'),side=arrow.offsetWidth;
     return {x:b.offsetLeft+icon.offsetLeft+s/2,y:base+b.offsetTop+icon.offsetTop+s/2,s,
       arrowX:b.offsetLeft+arrow.offsetLeft+side/2,arrowY:base+b.offsetTop+arrow.offsetTop+side/2,side};
   });
   rows=[...new Set(centers.map(c=>Math.round(c.y)))];
   wake();
 }
 new ResizeObserver(measure).observe(section);
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;wake()},{rootMargin:'80px'}).observe(section);
 function dot(x,y,size,alpha,color){
   ctx.globalAlpha=alpha;ctx.fillStyle=color;field.paint(ctx,x,y,size);
 }
 function cloud(context,points,x,y,s,i,progress,spread,orbitY,arrow=false){
   const settled=progress===1&&spread===0;
   const priorRow=centers[i-centers.length/rows.length];
   const brush=context===detail?detailField:field;
   const spacing=arrow?s/20:s/128;
   const float=arrow?0:sin(time*1.23+i*1.56)*s*.018;
   const turn=sin(time*.94+i*1.32);
   const direction=time*.76+i*1.41;
   let prior=-1;
   for(let k=0;k<points.length;k++){
     const p=points[k],phase=p.a+time*(.76+p.depth*.57);
     const u=p.x,v=p.y,swirl=sin(phase),spark=cos(phase*2+u*7);
     const loose=p.lag>.975;
     const tremble=spacing*(arrow?.21:loose?1.65:.20);
     const depth=arrow?0:(.5-u*u-v*v)*.65+(p.tone%11)*.019;
     let xx=x+s*(u+turn*(depth-.32)*.075)+tremble*swirl;
     let yy=y+s*v+float+tremble*cos(phase*.9);
     let alpha=.96, size=spacing*(.92+.47*p.depth);
     let tone=p.tone;
     if(!arrow){
       const enamel=tone>=11; if(enamel)tone-=11;
       const light=sin(direction+u*6-v*3);
       tone=min(10,max(0,tone+Math.round(light*.83+1.7*(p.depth-.5))-(tone>7?1:0)));
       if(spark>.977){tone=10;size*=1.17}
       if(enamel)tone+=11;
       if(loose)alpha=.67;
     }else if(spark>.96)tone=7;
     if(!settled){
       const t=progress+(p.lag-.5)*.32*sin(progress*PI),drift=sin(PI*t);
       if(t<1){
         // On narrow screens let each arrow feed the next row, so new
         // icons don't pass across text or already assembled sculptures.
         const sx=priorRow?priorRow.arrowX+p.x*priorRow.side:orbitBox.outgoing[p.source];
         const sy=priorRow?priorRow.arrowY+p.y*priorRow.side:orbitY+orbitBox.outgoing[p.source+1];
         xx=sx+(xx-sx)*t;
         xx+=drift*drift*.76*(x-xx)+drift*(width*.064*sin(t*6+i*.83+time*.75)+cos(phase)*centers[i].s*.19);
         yy=sy+(yy-sy)*t+drift*centers[i].s*(.33*swirl+.5*(p.depth-.5));
         alpha*=easeRange(progress,0,.17)*(1-.73*drift);
         if(!priorRow && progress<.86)alpha*=.34+.66*easeRange(progress,.48,.86);
         tone=t<.68?3+k%7:tone;
       }
       const escape=spread*centers[i].s*(.32+p.depth*.87);
       xx+=cos(phase)*escape;yy+=swirl*escape;alpha*=1-.82*spread;
     }
     if(tone!==prior){context.fillStyle=gold[tone];prior=tone}
     context.globalAlpha=alpha;
     brush.paint(context,xx,yy,size);
   }
   context.globalAlpha=1;
 }
 function draw(now){
   frame=0;if(!visible)return;
   if(now-last<30){wake();return}
   const dt=min(.06,(now-last)/1000);last=now;
   time=goldFlow.time;
   field.update(min(90,centers[0].s*.44));
   const top=section.getBoundingClientRect().top;
   const progress=easeRange(top,innerHeight*1.01,min(innerHeight*.38,max(90,innerHeight*.78-(centers[0].y-base))));
   const orbitY=orbitBox.getBoundingClientRect().top-top+base;

   burst+=((dialog.open?1:0)-burst)*(1-Math.exp(-dt*6));
   if(burst<.003&&!dialog.open){burst=0;focus=-1}
   ctx.clearRect(0,0,width,height);
   const compact=width<720,unit=min(1.45,max(.8,width/1170));
   // Connect neighbouring figures with a moving current in every responsive row.
   // Form each row when it enters the viewport, including the last mobile cards.
   const arrival=y=>progress*(y===rows[0]?1:easeRange(top+y-base,innerHeight*1.09,innerHeight*.83));
   for(const y of rows){
     const amount=arrival(y);
     if(amount===0)continue;
     const count=compact?620:1580;
     for(let j=0;j<count;j++){
       const [r,f,a]=trail[j],u=(r+time*(.033+.012*f))%1;
       const wave=sin(u*PI*4-time*1.14)+.36*sin(17*u+time);
       const scatter=(2+f**5*22)*cos(a+time*1.4);
       const x=u*width,yy=y+unit*(wave*13+scatter);
       const strength=centers.some(c=>Math.abs(c.y-y)<2&&Math.abs(x-c.x)<c.s*.32)?.23:.92;
       dot(x,yy,unit*(1+1.53*r),amount*strength*(1-burst),palette[j%7]);
     }
   }
   if(progress>0)centers.forEach(({x,y,s,arrowX,arrowY,side},i)=>{
     const amount=arrival(Math.round(y));
     if(amount===0)return;
     const lift=lifts[i]+=((cards[i].matches(':hover,:focus-visible')?5:0)-lifts[i])*(1-Math.exp(-dt*13));
     const spread=i===focus?0:burst;
     cloud(ctx,samples[i],x,y-lift,s,i,amount,spread,orbitY);
     cloud(ctx,arrows[i],arrowX+lift*.51,arrowY-lift*1.41,side,i,amount,spread,orbitY,true);
   });
   if(dialog.open&&focus>=0){
     const side=hero.width;
     detailField.update(80,0,0,side);
     detail.clearRect(0,0,side,side);
     cloud(detail,samples[focus],side/2,side/2,side*.96,focus,1,0,0);
   }
   wake();
 }
 cards.forEach((card,i)=>card.onclick=()=>{
   focus=i;
   $('#treatment-name').textContent=card.querySelector('.service-name').textContent;
   $$('#treatment-info .description').forEach((el,j)=>el.hidden=i!==j);
   hero.width=hero.height=640;
   const start=icons[i].getBoundingClientRect();
   dialog.showModal();grid.classList.add('open');wake();
   if(!reduced.matches){
     const end=hero.getBoundingClientRect();
     const x=start.left+start.width/2-end.left-end.width/2,y=start.top+start.height/2-end.top-end.height/2;
     hero.animate([{transform:'translate('+x+'px,'+y+'px) scale('+start.width/end.width+')'},{transform:'none'}],{duration:510,easing:'cubic-bezier(.18,.7,.25,1)'});
   }
 });
 dialog.querySelector('.gold').onclick=()=>{
   $('#service').value=$('#treatment-name').textContent;dialog.close();
 };
 dialog.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>dialog.close(),true));
 dialog.addEventListener('close',()=>{grid.classList.remove('open');wake()});
 dialog.addEventListener('click',e=>{
   if(e.target!==dialog)return;
   const r=dialog.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
 });
 measure();
})();
