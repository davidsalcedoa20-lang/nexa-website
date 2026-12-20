// Each entry has a matching MP4 and WebP poster in public/libro.
const projects = [
  {id:'dron',name:'Pilotaje de dron',text:'El paisaje desde otra perspectiva.',seconds:16,focus:.55},
  {id:'evento',name:'Cubrimiento de eventos',text:'La energía del escenario y del público.',seconds:16,zoom:1.78,focusY:.675},
  {id:'marca',name:'Videos de marca',text:'Una historia detrás de cada taza.',seconds:16,zoom:1.48,focus:.44},
  {id:'montaje',name:'Posproducción',text:'Color y ritmo en cada corte.',seconds:16},
];
const duration = seconds => [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
const arrow = flip => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" aria-hidden="true"><path transform="rotate('+flip+' 12 12)" d="M3 12h17m-8-8 8 8-8 8"/></svg>';
const play = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 3.6a1 1 0 0 1 1.6-.9L21 11a1.14 1.14 0 0 1 0 2L6.6 21.3a1 1 0 0 1-1.6-.9z"/></svg>';
const clamp = v => Math.min(1,Math.max(0,v));

export function mountBook(host) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width:760px) and (orientation:portrait),(max-width:550px)');
  const events = new AbortController();
  const listen = (el,event,fn) => el.addEventListener(event,fn,{signal:events.signal});
  const page = (index,right=false) => {
    const item=projects[index];
    if(index<0) return '<div class="nx-sheet nx-cover"><img src="/nexa.png" alt=""><span>Portafolio audiovisual</span></div>';
    if(!item) return '<div class="nx-sheet nx-cover"></div>';
    const {id,name,text,seconds}=item;
    return `<div class="nx-sheet nx-card${index%2?' nx-pink':''}${right?' nx-right':''}">
      <span class="nx-poster">
        <img src="/libro/${id}.webp" alt="" draggable="false" decoding="async"
          style="object-position:${100*(item.focus??.5)}% center;transform-origin:50% ${100*(item.focusY??.5)}%;transform:scale(${item.zoom||1})">
        <span class="nx-play">${play}</span>
      </span>
      <div class="nx-info"><b${name.includes(' de ')?'':' class="nx-single"'}>${name.replace(' de ','<br>de ')}</b><small>${text}</small>
        <span class="nx-actions"><span>${play} Ver video</span><time datetime="PT${seconds}S">${duration(seconds)}</time></span>
      </div>
    </div>`;
  };
  host.innerHTML = `<div class="nx-lens" aria-hidden="true"></div><div class="nx-coffee" aria-hidden="true"></div><div class="nx-pencil" aria-hidden="true"></div>
    <div class="nx-wrap">
      <h2 id="nx-book-title">Portafolio <em>audiovisual</em></h2>
      <div class="nx-scene"><canvas class="nx-surface" aria-hidden="true"></canvas><div class="nx-desk">
        <div class="nx-paper nx-l"></div><div class="nx-paper nx-r"></div>
        <div class="nx-film" aria-hidden="true"></div>
      </div></div>
      <div class="nx-controls">
        <button type="button" aria-label="Página anterior">${arrow(180)}</button>
        <span></span>
        <button type="button" aria-label="Página siguiente">${arrow(0)}</button>
      </div>
      <span aria-live="polite" class="nx-sr"></span>
    </div>
    <dialog class="nx-cinema" aria-labelledby="nx-film-title"><div>
      <strong id="nx-film-title"></strong>
      <button type="button" aria-label="Cerrar video"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m5 5 14 14M5 19 19 5"/></svg></button>
    </div><video controls playsinline preload="none" aria-labelledby="nx-film-title"></video>
    <p class="nx-error" role="alert" hidden>No se pudo reproducir el video. <a target="_blank" rel="noopener">Abrir el archivo</a></p></dialog>`;
  const get=s=>host.querySelector(s);
  const stage=get('.nx-scene'),desk=get('.nx-desk'),film=get('.nx-film');
  const left=get('.nx-l'),right=get('.nx-r'),cinema=get('.nx-cinema'),video=get('video');
  const [prev,next]=host.querySelectorAll('.nx-controls button');
  let index=motion.matches?0:-1, gesture=null, turn=null, raf=0, timer=0;
  let blockClick=false, first=true, restoreFocus=false;
  const step=()=>phone.matches?1:2;
  const move=dir=>dir>0?(index<0?0:index+step()):(index<=0?-1:index-step());
  const possible=i=>i>=-1&&i<projects.length&&i!==index;
  function render(i) {
    index=i;
    const closed=i<0,mobile=phone.matches;
    const name=n=>n<0?'Abrir portafolio':'Ver video, '+projects[n]?.name;
    const link=n=>projects[n]||n<0?'<button type="button" class="nx-watch" data-id="'+n+'" aria-label="'+name(n)+'"></button>':'';
    host.toggleAttribute('data-closed',closed);
    desk.style.removeProperty('--nx-offset');
    left.style.removeProperty('opacity');
    left.innerHTML=mobile||closed?'':page(i)+link(i);
    const r=closed||mobile?i:i+1;
    right.innerHTML=page(r,true)+link(r);
    film.replaceChildren();
    prev.disabled=closed; next.disabled=!possible(move(1));
    get('.nx-controls span').textContent=closed?'Abrir el libro':mobile?'Desliza para pasar de página':'Arrastra para pasar de página';
    get('.nx-sr').textContent=closed?'Portada':projects.slice(i,i+step()).map(item=>item.name).join(', ');
    host.classList.remove('nx-turning');
    if(restoreFocus) get('.nx-watch')?.focus({ preventScroll:true });
    restoreFocus=false;
    turn=null;
    stage.style.removeProperty('--nx-shadow-shift');
    stage.style.removeProperty('--nx-shadow-start');
    sizeBook();
  }
  function watch(n) {
    const {id,name}=projects[n];
    get('#nx-film-title').textContent=name;
    get('.nx-error').hidden=true;
    cinema.removeAttribute('data-portrait');
    video.poster='/libro/'+id+'.webp';
    video.src='/libro/'+id+'.mp4';
    get('.nx-error a').href=video.src;
    cinema.showModal();
    video.play().catch(()=>{ /* Native controls remain available when autoplay is blocked. */ });
  }
  listen(video,'loadedmetadata',()=>cinema.toggleAttribute('data-portrait',video.videoHeight>video.videoWidth));
  listen(video,'error',()=>{if(cinema.open)get('.nx-error').hidden=false});
  listen(get('.nx-cinema button'),'click',()=>cinema.close());
  listen(cinema,'click',e=>{ if(e.target===cinema)cinema.close() });
  listen(cinema,'close',()=>{ video.pause();video.removeAttribute('src');video.load() });
  // A single optional WebGL surface sits over the semantic buttons. If the
  // context is unavailable, a two-sided CSS leaf still turns about the spine.
  const canvas=get('.nx-surface');
  const hover={left:0,right:0,anchor:-1,playLeft:0,playRight:0};
  let book=null, pending=null, hoverRaf=0, width=0, height=0;
  function releaseRenderer(){
    host.removeAttribute('data-surface');
    book?.dispose();pending?.dispose();book=pending=null;
  }
  listen(canvas,'webglcontextlost',releaseRenderer);
  function paint(){
    if(!book)return;
    try{
      book.draw(index,turn,hover);
      host.setAttribute('data-surface','');
    }catch(error){
      releaseRenderer();
      console.warn('Libro 3D',error);
    }
  }
  function sizeBook(){
    if(turn)return;
    width=right.offsetWidth;height=right.offsetHeight;
    if(pending){book=pending;pending=null}
    if(!book||!width||!height)return;
    book.size(width,height,phone.matches);
    paint();
  }
  function clearHover(){
    cancelAnimationFrame(hoverRaf);hoverRaf=0;
    hover.left=hover.right=hover.playLeft=hover.playRight=0;
  }
  function hoverAt(e){
    if(!book||turn||gesture||motion.matches||index<0||e?.pointerType==='touch')return;
    const box=stage.getBoundingClientRect();
    const u=e?(e.clientX-box.left)/box.width:.5, v=e?(e.clientY-box.top)/box.height:.5;
    const x=phone.matches?u:u*2-1;
    const canLift=possible(move(x<0?-1:1));
    const corner=canLift?clamp((Math.abs(x)-.64)/.30)*clamp((Math.abs(v-.5)-.18)/.25):0;
    const side=x<0?'left':'right';
    const targets={left:0,right:0,playLeft:0,playRight:0};
    if(e){
      if(corner>0)hover.anchor=v>.5?-1:1;
      targets[side]=corner;
      targets[side==='left'?'playLeft':'playRight']=1-corner;
    }
    cancelAnimationFrame(hoverRaf);
    const approach=()=>{
      let changing=false,dirty=false;
      for(const key in targets){
        const gap=targets[key]-hover[key];
        dirty ||= gap!==0;
        changing ||= Math.abs(gap)>.01;
        hover[key]+=Math.abs(gap)>.01?gap*.25:gap;
      }
      if(dirty)paint();
      hoverRaf=changing?requestAnimationFrame(approach):0;
    };
    hoverRaf=requestAnimationFrame(approach);
  }
  listen(stage,'pointerleave',()=>{
    if(gesture&&!gesture.dir)gesture=null;
    hoverAt(null);
  });
  function prepare(target,grip=-.87) {
    clearTimeout(timer);
    const from=index,lo=Math.min(from,target),hi=Math.max(from,target);
    const mobile=phone.matches,cover=lo<0;
    const lift=from<target?hover.right:hover.left;
    clearHover();
    host.classList.add('nx-turning');host.removeAttribute('data-closed');
    left.innerHTML=mobile||cover?'':page(lo);
    right.innerHTML=page(mobile?hi:hi+1,true);
    const front=page(cover||mobile?lo:lo+1,true);
    film.innerHTML='<div class="nx-part">'+front+'</div><div class="nx-part nx-back">'+page(hi)+'</div>';
    turn={from,target,cover,mobile,progress:0,grip,lift};
    draw(0);
  }
  function draw(progress) {
    const {from,target,cover,mobile}=turn;
    turn.progress=progress;
    const t=from<target?progress:1-progress;
    const wave=Math.sin(t*Math.PI);
    if(cover&&!mobile) {
      desk.style.setProperty('--nx-offset',(-25*(1-t))+'%');
      left.style.opacity=String(clamp((t-.88)*9));
      const shadow=clamp(.06-.94*Math.cos(t*Math.PI));
      stage.style.setProperty('--nx-shadow-start',(50-50.3*shadow)+'%');
      stage.style.setProperty('--nx-shadow-shift',(-.5*(1-t)*width)+'px');
    }
    if(book)paint();
    if(!book){
      film.style.transform='translateZ(1px) rotateY('+(-180*t)+'deg) skewY('+(-3*wave*turn.grip)+'deg)';
      film.style.setProperty('--nx-shade',String(.32*wave));
    }
  }
  function settle(end,velocity=0) {
    const start=turn.progress, distance=Math.abs(end-start);
    const speed=Math.max(0,velocity*Math.sign(end-start));
    const ms=Math.max(130,(turn.cover?1110:930)*Math.pow(distance,.69)/(1+Math.min(.68,speed*.16)));
    // Match the drag velocity at release. The curve reaches zero speed at
    // contact and never crosses through the pages below it.
    const tangent=Math.min(2.4,speed*ms/(1000*Math.max(.001,distance)));
    let t0;
    const tick=t=>{
      t0??=t;
      const k=clamp((t-t0)/ms);
      const ease=k*k*(3-2*k)+tangent*k*(1-k)**2;
      draw(start+(end-start)*ease);
      if(k<1)raf=requestAnimationFrame(tick);
      else { raf=0;render(end?turn.target:turn.from) }
    };
    raf=requestAnimationFrame(tick);
  }
  function flip(dir) {
    const i=move(dir);
    if(!possible(i)||turn||cinema.open)return;
    clearTimeout(timer);
    first=false;
    restoreFocus=stage.contains(document.activeElement) ||
      (i===-1 && document.activeElement===prev) ||
      (i+step()>=projects.length && document.activeElement===next);
    if(motion.matches)render(i);
    else { prepare(i);settle(1) }
  }
  listen(prev,'click',()=>flip(-1));listen(next,'click',()=>flip(1));
  listen(get('.nx-controls span'),'click',()=>{if(index===-1)flip(1)});
  listen(stage,'click',e=>{
    const b=e.target.closest('[data-id]');
    if(!b||turn||blockClick&&e.detail!==0)return;
    const n=Number(b.dataset.id);
    if(n<0)flip(1);else watch(n);
  });
  listen(host,'keydown',e=>{
    if(cinema.open||!['ArrowRight','ArrowLeft'].includes(e.key))return;
    e.preventDefault();flip(e.key==='ArrowRight'?1:-1);
  });
  listen(stage,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||turn||cinema.open)return;
    clearTimeout(timer);cancelAnimationFrame(hoverRaf);blockClick=false;
    const box=stage.getBoundingClientRect();
    const y=clamp((e.clientY-box.top)/box.height);
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY,dir:0,grip:1-2*y,
      last:e.clientX,time:e.timeStamp,velocity:0,span:width*(phone.matches?1:1.32)};
  });
  listen(stage,'focusin',()=>{first=false;clearTimeout(timer)});
  listen(stage,'pointermove',e=>{
    if(!gesture){hoverAt(e);return}
    if(e.pointerId!==gesture.id||raf)return;
    const dx=gesture.x-e.clientX,dy=gesture.y-e.clientY;
    if(!gesture.dir){
      if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;
      if(Math.abs(dy)>Math.abs(dx)){gesture=null;return}
      const dir=Math.sign(dx);
      blockClick=true;stage.setPointerCapture(e.pointerId);
      if(!possible(move(dir))){gesture=null;return}
      gesture.dir=dir;
      if(!motion.matches)prepare(move(dir),gesture.grip);
    }
    const dt=e.timeStamp-gesture.time;
    if(dt>0){
      const speed=(gesture.last-e.clientX)*gesture.dir*1000/(dt*gesture.span);
      gesture.velocity=dt>95?speed:.38*gesture.velocity+.62*speed;
      gesture.time=e.timeStamp;gesture.last=e.clientX;
    }
    if(turn){
      const p=clamp(dx*gesture.dir/gesture.span);
      turn.grip=Math.max(-1,Math.min(1,gesture.grip-.65*dy/height));
      cancelAnimationFrame(hoverRaf);
      hoverRaf=requestAnimationFrame(()=>draw(p));
    }
  });
  function release(e) {
    if(!gesture||gesture.id!==e.pointerId)return;
    const {x,dir,velocity,time,span}=gesture;gesture=null;
    if(!dir)return;
    cancelAnimationFrame(hoverRaf);hoverRaf=0;
    const speed=e.timeStamp-time>95?0:velocity;
    const distance=(x-e.clientX)*dir;
    const commit=e.type==='pointerup'&&distance>12&&
      (distance>Math.min(76,width*.2)||speed>.85&&distance>23);
    if(turn){
      if(e.type==='pointerup')draw(clamp(distance/span));
      settle(commit?1:0,speed);
    }
    else if(commit)flip(dir);
  }
  listen(stage,'pointerup',release);
  listen(stage,'pointercancel',release);
  listen(stage,'lostpointercapture',release);
  let previousWidth=host.clientWidth;
  function reset(){
    clearHover();
    cancelAnimationFrame(raf);raf=0;gesture=null;previousWidth=host.clientWidth;
    render(index<0?-1:Math.floor(index/step())*step());
  }
  listen(phone,'change',reset);
  listen(window,'resize',()=>{if(host.clientWidth!==previousWidth&&turn)reset()});
  listen(motion,'change',()=>{clearTimeout(timer);if(motion.matches&&first)index=0;reset()});
  render(index);
  const resize=new ResizeObserver(sizeBook);
  resize.observe(right);
  const observe=new IntersectionObserver(([entry])=>{
    clearTimeout(timer);
    if(entry.intersectionRatio>=.51&&first&&index===-1&&!motion.matches){
      timer=setTimeout(()=>{first=false;flip(1)},580);
    }
  },{threshold:[0,.51]});
  observe.observe(host);
  // Load the renderer and the printed sides only when the book approaches.
  // Video files are requested separately on playback.
  async function start(){
    const pictures=new Map();
    const image=async (key,src)=>{
      const img=new Image();
      img.src=src;await img.decode();pictures.set(key,img);
    };
    try{
      const [module]=await Promise.all([
        import('./album-renderer'),document.fonts.ready,image(-1,'/nexa.png'),
        ...projects.map(({id},i)=>image(i,'/libro/'+id+'.webp'))
      ]);
      if(events.signal.aborted)return;
      pending=module.createAlbum(canvas,projects,pictures);
      sizeBook();
    }catch(error){releaseRenderer();console.warn('Vista del libro',error)}
  }
  const preload=new IntersectionObserver(entries=>{
    if(!entries.some(e=>e.isIntersecting))return;
    preload.disconnect();start();
  },{rootMargin:'95% 0px'});
  preload.observe(host);
  listen(host,'pointerdown',()=>{first=false;clearTimeout(timer)});
  return ()=>{
    clearTimeout(timer);cancelAnimationFrame(raf);clearHover();events.abort();
    observe.disconnect();preload.disconnect();resize.disconnect();releaseRenderer();
    video.pause();host.replaceChildren();
  };
}
