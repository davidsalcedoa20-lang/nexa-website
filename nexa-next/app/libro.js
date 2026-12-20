// Each entry has a matching MP4 and WebP poster in public/libro.
const projects = [
  {id:'dron',name:'Pilotaje de dron',text:'El paisaje desde otra perspectiva.',seconds:16},
  {id:'evento',name:'Cubrimiento de eventos',text:'La energía del escenario y del público.',seconds:16},
  {id:'marca',name:'Videos de marca',text:'Una historia detrás de cada taza.',seconds:16},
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
    return `<div class="nx-sheet${right?' nx-right':''}">
      <img src="/libro/${id}.webp" alt="" draggable="false" decoding="async">
      <span class="nx-play">${play}</span>
      <div class="nx-info"><b>${name}</b><small>${text}</small>
        <time datetime="PT${seconds}S">${duration(seconds)}</time>
      </div>
    </div>`;
  };
  host.innerHTML = `<div class="nx-lens" aria-hidden="true"></div><div class="nx-coffee" aria-hidden="true"></div><div class="nx-pencil" aria-hidden="true"></div>
    <div class="nx-wrap">
      <h2 id="nx-book-title">Portafolio <em>audiovisual</em></h2>
      <div class="nx-scene"><div class="nx-desk">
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
    const name=n=>n<0?'Abrir portafolio':'Reproducir '+projects[n]?.name;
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
  // Build one leaf with two printed sides and a continuous, fixed-length spine.
  // Each band rotates around the preceding edge, preserving the paper width.
  function prepare(target) {
    clearTimeout(timer);
    const from=index,lo=Math.min(from,target),hi=Math.max(from,target);
    const mobile=phone.matches,cover=lo<0;
    const w=right.offsetWidth,count=mobile?20:28,du=w/count;
    const front=page(cover||mobile?lo:lo+1,true);
    const back=mobile?'':page(hi);
    const pieces=document.createDocumentFragment(),strips=[];
    host.classList.add('nx-turning'); host.removeAttribute('data-closed');
    left.innerHTML=mobile||cover?'':page(lo);
    right.innerHTML=page(mobile?hi:hi+1,true);
    for(let i=0;i<count;i++){
      const strip=document.createElement('div');
      strip.className='nx-strip';strip.style.width=du+0.8+'px';
      strip.innerHTML='<div class="nx-part">'+front+'</div>'+(mobile?'':'<div class="nx-part nx-back">'+back+'</div>');
      strip.firstChild.firstChild.style.left=-i*du+'px';
      if(!mobile) strip.lastChild.firstChild.style.left=-(count-1-i)*du+'px';
      strips.push(strip);pieces.append(strip);
    }
    film.replaceChildren(pieces);
    turn={from,target,strips,du,count,cover,mobile,progress:0};
    draw(0);
  }
  function draw(progress) {
    const {from,target,strips,du,count,cover,mobile}=turn;
    turn.progress=progress;
    const t=from<target?progress:1-progress;
    let x=0,z=1;
    if(cover&&!mobile) {
      desk.style.setProperty('--nx-offset',(-25*(1-t))+'%');
      left.style.opacity=String(clamp((t-.36)*5));
    }
    for(let i=0;i<count;i++){
      const a=t*Math.PI+(cover ? .03 : .78)*Math.sin(Math.PI*t)*(.53-i/count);
      const s=strips[i];
      s.style.transform='translate3d('+x+'px,0,'+z+'px) rotateY('+(-a)+'rad)';
      s.style.setProperty('--nx-shade',String(.36*Math.pow(Math.sin(a),2)));
      x+=du*Math.cos(a); z+=du*Math.sin(a);
    }
  }
  function settle(end) {
    const t0=performance.now(),start=turn.progress;
    const ms=Math.max(130,Math.abs(end-start)*(turn.cover?1020:790));
    const tick=t=>{
      const k=clamp((t-t0)/ms);
      draw(start+(end-start)*k*k*(3-2*k));
      if(k<1) raf=requestAnimationFrame(tick);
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
    clearTimeout(timer);blockClick=false;
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY,dir:0};
  });
  listen(stage,'focusin',()=>{first=false;clearTimeout(timer)});
  listen(stage,'pointermove',e=>{
    if(!gesture||e.pointerId!==gesture.id||raf)return;
    const dx=gesture.x-e.clientX,dy=gesture.y-e.clientY;
    if(!gesture.dir){
      if(Math.max(Math.abs(dx),Math.abs(dy))<10)return;
      if(Math.abs(dy)>Math.abs(dx)){gesture=null;return}
      const dir=Math.sign(dx);
      blockClick=true;stage.setPointerCapture(e.pointerId);
      if(!possible(move(dir))){gesture=null;return}
      gesture.dir=dir;
      if(!motion.matches)prepare(move(dir));
    }
    if(turn)draw(clamp(dx*gesture.dir/(right.clientWidth*1.15)));
  });
  function release(e) {
    if(!gesture||gesture.id!==e.pointerId)return;
    const {x,dir}=gesture;gesture=null;
    if(!dir)return;
    const commit=e.type==='pointerup'&&(x-e.clientX)*dir>Math.min(64,right.clientWidth*.17);
    if(turn)settle(commit?1:0);
    else if(commit)flip(dir);
  }
  listen(stage,'pointerup',release);listen(stage,'pointercancel',release);
  let previousWidth=host.clientWidth;
  function reset(){
    cancelAnimationFrame(raf);raf=0;gesture=null;previousWidth=host.clientWidth;
    render(index<0?-1:Math.floor(index/step())*step());
  }
  listen(phone,'change',reset);
  listen(window,'resize',()=>{if(host.clientWidth!==previousWidth&&turn)reset()});
  listen(motion,'change',()=>{clearTimeout(timer);if(motion.matches&&first)index=0;reset()});
  render(index);
  const observe=new IntersectionObserver(([entry])=>{
    clearTimeout(timer);
    if(entry.intersectionRatio>=.51&&first&&index===-1&&!motion.matches){
      timer=setTimeout(()=>{first=false;flip(1)},580);
    }
  },{threshold:[0,.51]});
  observe.observe(host);
  // Decode just the four stills when the album approaches the viewport.
  // The videos remain unloaded until the user activates a page.
  const preload=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)return;
    preload.disconnect();
    for(const {id} of projects){
      const poster=new Image();
      poster.src='/libro/'+id+'.webp';
      poster.decode().catch(()=>{});
    }
  },{rootMargin:'60% 0px'});
  preload.observe(host);
  listen(host,'pointerdown',()=>{first=false;clearTimeout(timer)});
  return ()=>{clearTimeout(timer);cancelAnimationFrame(raf);events.abort();observe.disconnect();preload.disconnect();video.pause();host.replaceChildren()};
}
