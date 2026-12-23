(()=>{
 const space=$('.calendar-space'),card=$('.calendar-card'),days=$('#days');
 const back=$('#calendar-back').getContext('2d'),front=$('#calendar-front').getContext('2d');
 const field=goldFlow.layer(front.canvas);
 const {PI,cos,sin,random,min,max}=Math, tau=PI*2;
 const colors=['#8a4911','#c27416','#ed9d24','#ffc654','#fff2bc','#e7971e','#b6620b','#ffd570'];
 const dots=Array.from({length:8300},()=>({angle:random()*tau,layer:random(),speed:.42+random()*.17,seed:random()*tau,size:random()}));
 let w,h,x0,y0,frame=0,visible=false,clock=0,previous=0,target=null,spot=null;
 function wake(){if(visible&&!frame)frame=requestAnimationFrame(render)}
 function select(){
   const btn=days.querySelector('[aria-pressed=true]');
   target=btn?{x:btn.offsetLeft+btn.offsetWidth/2,y:btn.offsetTop+btn.offsetHeight/2,r:btn.offsetWidth/2}:null;
   if(!target||!spot)spot=target&&{...target};
   wake();
 }
 function resize(){
   w=card.offsetWidth;h=card.offsetHeight;
   const scale=min(2.5,devicePixelRatio);
   for(const ctx of [back,front]){
     const c=ctx.canvas;
     c.width=Math.round(c.clientWidth*scale);c.height=Math.round(c.clientHeight*scale);
     x0=(c.clientWidth-w)/2;y0=(c.clientHeight-h)/2;
     ctx.setTransform(scale,0,0,scale,x0,y0);
   }
   spot=null;select();
 }
 function grain(ctx,x,y,s,a,index){
   ctx.globalAlpha=a;ctx.fillStyle=colors[index%8];
   field.paint(ctx,x,y,s);
 }
 function render(now){
   frame=0;if(!visible)return;
   if(now-previous<30){wake();return}
   const dt=min(.07,(now-previous)/1000);previous=now;
   clock=goldFlow.time;
   field.update(min(108,w*.2),x0,y0);
   const arrival=easeRange(card.getBoundingClientRect().top,innerHeight*.94,innerHeight*.48);
   for(const ctx of [back,front])ctx.clearRect(-x0-2,-y0-2,w+2*x0+4,h+2*y0+4);
   const unit=min(1.55,max(.85,w/395)),mobile=innerWidth<=850;
   const count=mobile?4750:8000;
   // Front grains skim the lower rim. The rising strand is occluded by the card.
   for(let i=0;i<count;i++){
     const p=dots[i],angle=p.angle+clock*p.speed;
     // Spread the incoming strand from the top across both sides of the rim.
     const arc=Math.sin(angle+PI*.5)*.86;
     const a=angle-arc*(1-arrival),ca=cos(a),sa=sin(a);
     const wave=sin(3*a-clock*1.13+p.layer*.75);
     const offset=unit*((2.1+4*p.layer+24*p.layer**9)*sin(p.seed+clock*.81)+3.2*wave);
     const x=w*.5+ca*(w*(mobile?.605:.634)+offset)+3*cos(p.seed+clock);
     // Follow the rim across the front, then turn behind the right corner.
     const lower=sa>0;
     const rim=easeRange(ca,-.99,-.77)*(1-easeRange(ca,.72,.995));
     const path=h*(.50+sa*.493-ca*.225);
     const edge=h-(mobile?12:16)+unit*3*wave;
     const y=path+(lower?rim*max(0,edge-path):0)+offset*sa+unit*(3.6*cos(p.seed+clock*.91)+5*wave);
     const near=lower&&ca>-.97&&ca<.95&&y>h-(mobile?23:30);
     const shine=max(0,sin(p.seed+clock*2.2+4*a))**12;
     const alpha=arrival*(.52+.44*p.size)*(1-.37*p.layer**5);
     const size=unit*(.72+p.size*1.56+shine*1.18);
     grain(near?front:back,x,y,size,alpha,shine>.81?4:i);
   }
   if(target&&spot){
     const t=1-Math.exp(-dt*16);
     spot.x+=(target.x-spot.x)*t;spot.y+=(target.y-spot.y)*t;
     for(let i=0;i<170;i++){
       const p=dots[i],a=p.angle+clock*(.84+p.speed);
       const r=spot.r+1.3+3*p.layer+4*p.layer**6+sin(clock*2+p.seed);
       grain(front,spot.x+cos(a)*r,spot.y+sin(a)*r,unit*(.68+1.1*p.size),.4+.45*p.size,i);
     }
   }
   wake();
 }
 new ResizeObserver(resize).observe(card);
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;wake()},{rootMargin:'100px'}).observe(space);
 new MutationObserver(select).observe(days,{childList:true,subtree:true,attributeFilter:['aria-pressed']});
 resize();
})();
