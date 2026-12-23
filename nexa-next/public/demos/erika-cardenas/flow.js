// A single viewport pointer follows the grains between canvases, even while
// the user scrolls without moving the mouse. Native taps and drags still work.
const goldFlow=(()=>{
 const pointer={x:0,y:0,tx:0,ty:0,power:0,inside:false};
 let last=performance.now(),seconds=0;
 function point(e){
   if(!e.isPrimary)return;
   pointer.tx=e.clientX;pointer.ty=e.clientY;pointer.inside=true;
 }
 function release(){pointer.inside=false}
 for(const type of ['pointerdown','pointermove','pointerover'])
   document.addEventListener(type,point,{passive:true,capture:true});
 document.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')release()},true);
 document.addEventListener('pointerout',e=>{if(!e.relatedTarget)release()},true);
 document.addEventListener('pointercancel',release,true);
 window.addEventListener('blur',release);
 document.addEventListener('visibilitychange',()=>{release();last=performance.now()});
 function tick(now){
   const dt=Math.max(0,Math.min(.12,(now-last)/1000));last=now;
   seconds+=dt*(reduced.matches ? .62 : 1);
   const p=pointer,drag=p.power<.005?1:1-Math.exp(-dt*19);
   if(p.inside){p.x+=(p.tx-p.x)*drag;p.y+=(p.ty-p.y)*drag}
   p.power+=((p.inside?1:0)-p.power)*(1-Math.exp(-dt*(p.inside?9:5.5)));
   requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);

 // Each layer converts viewport coordinates once per frame, including padded
 // canvases and the high-resolution sculpture inside the treatment dialog.
 function layer(canvas){
   let x0=0,y0=0,r=0,power=0;
   function update(radius,offsetX=0,offsetY=0,units=canvas.clientWidth){
     power=pointer.power;
     if(power<.002)return;
     const rect=canvas.getBoundingClientRect();
     if(!rect.width||!rect.height){power=0;return}
     const ratio=units/rect.width;
     x0=(pointer.x-rect.left)*ratio-offsetX;
     y0=(pointer.y-rect.top)*ratio-offsetY;
     r=radius*ratio;
   }
   function paint(ctx,x,y,size){
     if(power>.002){
       const dx=x-x0,dy=y-y0,d2=dx*dx+dy*dy;
       if(d2<r*r){
         const u=Math.sqrt(d2)/r,w=power*(1-u*u*(3-2*u));
         const pulse=seconds*4.3-9*u;
         const turn=w*(.64+.34*Math.sin(pulse)+.12*Math.cos(size*4));
         const gain=1+w*(.25+.22*Math.cos(pulse));
         const a=gain*Math.cos(turn),b=gain*Math.sin(turn);
         x=x0+dx*a-dy*b+w*r*.046*Math.sin(seconds*3+size*4);
         y=y0+dy*a+dx*b+w*r*.046*Math.cos(seconds*3+size*4);
         size*=1+w*.54;
       }
     }
     ctx.fillRect(x-size*.5,y-size*.5,size,size);
   }
   return {update,paint};
 }
 return {pointer,layer,get time(){return seconds}};
})();
