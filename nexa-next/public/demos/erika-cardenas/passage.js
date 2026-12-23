// Carry the last row of treatment sculptures to the calendar, then send
// grains from its lower rim to the rating. Interpolate in viewport space
// because the source and destination can be several screens apart on mobile.
(()=>{
 const canvas=$('#passage'),ctx=canvas.getContext('2d'),field=goldFlow.layer(canvas);
 const services=$$('.treatment .sculpture'),calendar=$('.calendar-card'),rating=$('#rating-art canvas');
 const {PI,sin,cos,max,min,random}=Math;
 const grains=Array.from({length:2550},()=>[random(),random(),random()*2*PI,random()]);
 const colors=['#ad5f12','#dc9128','#ffcc5b','#da9c42','#bd7722','#f4c576'];
 let w,h,frame=0,last=0,visible=false,dirty=false;
 function resize(){
   const d=min(devicePixelRatio,1.65);
   w=canvas.clientWidth;h=canvas.clientHeight;
   canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
   ctx.setTransform(d,0,0,d,0,0);
 }
 function carry(from,to,second){
   const start=from[0],t0=start.top+start.height*(second ? .88:.52);
   const t1=to.top+to.height*(second ? .41:.16);
   const progress=easeRange(0,t0-h*.72,t1-h*.57);
   if(progress<=0||progress>=1)return;
   dirty=true;
   const time=goldFlow.time,unit=min(1.45,max(.77,w/1180)),mobile=w<=850;
   const count=mobile?1240:grains.length;
   for(let i=0;i<count;i++){
     const [r,f,phase,s]=grains[i],a=phase+time*.61;
     const u=progress+(r-.5)*.58*sin(PI*progress);
     const side=from[i%from.length],arc=sin(PI*u);
     // The same tilted ellipses as the calendar and the rating.
     const theta=(second ? .5:1.5)*PI+(f-.5)*2.85+.19*sin(a);
     const cx=cos(theta),cy=sin(theta);
     const x0=side.left+side.width*(.5+(second?(mobile ? .605:.634)*cx:.33*cos(a)));
     const y0=side.top+side.height*(second?min(.97,.5+.493*cy-.225*cx):.5+.31*sin(a));
     const x1=to.left+to.width*(.5+(second ? .423:mobile ? .605:.634)*cx);
     const y1=to.top+to.height*(second ? .408+.177*cy-.135*cx:.5+.493*cy-.225*cx);
     const bend=arc*(.79+.20*sin(PI*progress));
     const lane=(second ? .105:mobile ? .91:.48)+.044*sin(6*u+time*.8)+.019*cos(a);
     let x=x0+(x1-x0)*u,y=y0+(y1-y0)*u;
     x+=(lane*w-x)*bend;
     y+=arc*(sin(phase+time*1.12)*23+cos(u*8+time)*22)*unit;
     const width=unit*(2+22*f**5);
     x+=width*sin(a);y+=width*cos(a);
     ctx.globalAlpha=easeRange(u,0,.22)*(1-easeRange(u,.72,1))*(.26+.46*s);
     ctx.fillStyle=colors[i%6];
     field.paint(ctx,x,y,unit*(.84+1.44*s+.56*sin(a)));
   }
 }
 function draw(now){
   frame=0;
   if(visible&&now-last<30){wake();return}
   last=now;
   if(dirty){ctx.clearRect(0,0,w,h);dirty=false}
   if(!visible)return;
   field.update(min(110,w*.21));
   const card=calendar.getBoundingClientRect(),end=rating.getBoundingClientRect();
   const finalRow=services.map(el=>el.getBoundingClientRect()).filter((r,i,all)=>Math.abs(r.top-all[all.length-1].top)<12);
   carry(finalRow,card,false);
   carry([card],end,true);
   wake();
 }
 function wake(){if(visible&&!frame)frame=requestAnimationFrame(draw)}
 new ResizeObserver(resize).observe(canvas);
 new IntersectionObserver(([entry])=>{
   visible=entry.isIntersecting;
   if(!visible&&dirty){ctx.clearRect(0,0,w,h);dirty=false}
   wake();
 },{rootMargin:'100% 0px'}).observe($('#agenda'));
 resize();
})();
