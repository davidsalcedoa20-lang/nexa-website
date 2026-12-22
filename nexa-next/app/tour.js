const entrySeconds=1.85;
const stepsPerSecond=.22;

// One canvas moves into the dialog and returns to its original button on exit.
export function startTour({el,target,stage,render,motion,projects,initial,select,show,close}) {
  const dialog=stage.closest('dialog');
  let rect=target.getBoundingClientRect();
  const abort=new AbortController();
  const {signal}=abort;
  // Start a fraction of a panel early so the chosen project crosses the
  // center of the viewport as the camera reaches the gallery.
  let turn=initial-(motion.matches?0:entrySeconds*stepsPerSecond);
  const origin=render.begin(initial,turn);
  let items=projects,goal=turn,active=initial,tilt=0,pitch=0;
  let seconds=0,progress=motion.matches?1:0,leaving=false,hidden=false,resume=false;
  let drag,frame,width,height,last,settle,auto=!motion.matches;
  const wrap=i=>(i%items.length+items.length)%items.length;
  stage.appendChild(el);

  function resize(){
    rect=target.getBoundingClientRect();
    width=stage.clientWidth;height=stage.clientHeight;
    if(!width || !height) return;
    const scale=Math.min(devicePixelRatio,2,2200/Math.max(width,height));
    render.resize(Math.round(width*scale),Math.round(height*scale));
  }
  const observer=new ResizeObserver(resize);
  observer.observe(stage);
  resize();

  function spin(enabled) {
    auto=enabled;
    dialog.dataset.spinning=String(auto);
    if(!auto) goal=Math.round(goal);
  }
  motion.addEventListener('change',()=>{if(motion.matches) spin(false)},{signal});
  function move(by) {
    spin(false);
    clearTimeout(settle);
    if(items.length>1) goal+=by;
    pitch=0;
  }
  function draw(ms) {
    const dt=last?Math.max(0,Math.min(.16,(ms-last)/1000)):0;
    last=ms;
    if(leaving && progress<=0){close();return}
    frame=requestAnimationFrame(draw);
    if(hidden || !items.length || !dialog.open || document.querySelector('.detail')) return;
    seconds+=dt;
    progress=motion.matches?(leaving?0:1):Math.max(0,Math.min(1,progress+dt*(leaving?-1.04:1/entrySeconds)));
    const entered=progress===1;
    if(!entered || !dialog.hasAttribute('data-entered')) {
      dialog.style.setProperty('--sky',Math.min(1,progress*2.45));
      dialog.style.setProperty('--hud',Math.max(0,progress*4-3));
      dialog.toggleAttribute('data-entered',entered);
    }
    if(auto && items.length>1 && !drag) goal+=dt*stepsPerSecond;
    const smooth=motion.matches?1:1-Math.exp(-dt*(drag?30:8));
    turn+=(goal-turn)*smooth;
    tilt+=(pitch-tilt)*smooth;
    const index=wrap(Math.round(turn));
    if(index!==active){active=index;select(index)}
    render.fly({width,height,rect,origin,progress,turn,tilt,items,seconds:motion.matches?0:seconds});
  }
  spin(auto);
  draw(performance.now());

  function hit(e) {
    return render.pick(2*e.clientX/width-1,2*e.clientY/height-1);
  }
  function listen(type,handler) {stage.addEventListener(type,handler,{signal})}
  listen('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0 || progress<1 || leaving) return;
    clearTimeout(settle);
    spin(false);
    goal=turn;
    drag={x:e.clientX,y:e.clientY,start:turn,moved:false};
    stage.setPointerCapture(e.pointerId);
    stage.style.cursor='grabbing';
  });
  listen('pointermove',e=>{
    if(!e.isPrimary || progress<1 || leaving) return;
    if(!drag){
      if(e.pointerType==='mouse'){
        stage.style.cursor=hit(e)===null?'grab':'pointer';
        if(!motion.matches) pitch=(.5-e.clientY/height)*.13;
      }
      return;
    }
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>5) drag.moved=true;
    if(!drag.moved) return;
    if(items.length>1) goal=drag.start-dx/Math.min(width*.59,height*.66);
    pitch=Math.max(-.46,Math.min(.46,dy/height*1.45));
  });
  function release(e) {
    if(!drag || !e.isPrimary) return;
    const tap=!drag.moved && e.type==='pointerup';
    if(!tap && items.length>1){
      const dx=drag.x-e.clientX;
      const steps=Math.abs(dx)>35?Math.sign(dx)*Math.max(1,Math.round(Math.abs(goal-drag.start))):0;
      goal=Math.round(drag.start)+steps;
      if(!motion.matches) turn=turn+(drag.start-dx/Math.min(width*.59,height*.66)-turn)*.4;
    } else goal=Math.round(turn);
    pitch=0;drag=null;
    stage.style.cursor='grab';
    if(tap){
      const index=hit(e);
      if(index!==null){
        goal+=wrap(index-wrap(goal)+Math.floor(items.length/2))-Math.floor(items.length/2);
        show(items[index]);
      }
    }
  }
  listen('pointerup',release);
  listen('pointercancel',release);
  listen('pointerleave',()=>{if(!drag){pitch=0;render.pick(5,5)}});
  dialog.addEventListener('wheel',e=>{
    if(hidden || progress<1 || items.length<2 || leaving || e.ctrlKey || e.target.tagName==='INPUT') return;
    e.preventDefault();
    if(auto) spin(false);
    const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
    const speed=e.deltaMode?delta*.33:delta/124;
    goal+=Math.max(-1,Math.min(1,speed));
    clearTimeout(settle);
    settle=setTimeout(()=>{goal=Math.round(goal)},145);
  },{passive:false,signal});
  return {
    move,
    toggle(){spin(!auto)},
    pause(){spin(false)},
    filter(results){items=results;active=turn=goal=0;resume=false;spin(false)},
    grid(value,index){
      hidden=value;
      clearTimeout(settle);
      if(value){resume=auto;spin(false)}
      else {
        active=goal=turn=index;
        spin(resume && !motion.matches);
        resize();
      }
    },
    exit(){
      if(hidden || !items.length || motion.matches) return close();
      leaving=true;spin(false);goal=turn;pitch=0;
    },
    dispose(){
      abort.abort();clearTimeout(settle);cancelAnimationFrame(frame);observer.disconnect();
      el.remove();
    }
  };
}
