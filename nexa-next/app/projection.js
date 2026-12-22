import { lens, projectorPoint, projectorUnit, reels } from './projector-shape';

// Project the light onto the actual four corners of the interactive screen.
// All drawing coordinates are in CSS pixels, including on high-DPI phones.
export function lightProjector(scene) {
  const cinema=scene.closest('.nx-projection').querySelector('.nx-cinema');
  const projector=scene.querySelector('.nx-projector');
  const screen=scene.querySelector('.nx-screen');
  const glass=scene.querySelector('.nx-light');
  const dust=scene.querySelector('.nx-dust');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const ctx=glass.getContext('2d'), air=dust.getContext('2d');
  const mix=(a,b,t)=>a+(b-a)*t;
  const between=([x,y],[u,v],t)=>[mix(x,u,t),mix(y,v,t)];
  let frame=0, visible=false, last=0, motes=[];

  // Paint the stationary halo once per layout. Spread the thousands of
  // specks across small batches before scrolling brings the scene into view.
  let batch;
  function* paint() {
    const r=glass.getBoundingClientRect();
    const s=screen.getBoundingClientRect(), p=projector.getBoundingClientRect();
    const rect=dust.getBoundingClientRect();
    if(!r.width || !s.width) return;
    const lensX=p.left-r.left+p.width*lens[0]/250;
    const lensY=p.top-r.top+p.height*lens[1]/290;
    const source=[lensX,lensY];
    const x=s.left-r.left, y=s.top-r.top, w=s.width, h=s.height;
    const stacked=s.top>p.top;
    const corners=[[x,y+h*.18],[x+w,y],[x+w,y+h],[x,y+h*.91]];
    const start=corners[0], end=corners[stacked?1:3];
    const unit=w/495;
    const ratio=Math.min(2,devicePixelRatio);
    glass.width=Math.round(r.width*ratio);
    glass.height=Math.round(r.height*ratio);
    ctx.scale(ratio,ratio);
    ctx.globalCompositeOperation='lighter';
    let seed=9891;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    const noise=()=>random()+random()+random()-1.5;
    function glow(cx,cy,radius,color) {
      const light=ctx.createRadialGradient(cx,cy,0,cx,cy,radius);
      light.addColorStop(0,color);
      light.addColorStop(1,'#0000');
      ctx.fillStyle=light;
      ctx.fillRect(cx-radius,cy-radius,2*radius,2*radius);
    }

    // Light caught on the casing and reel rims. These use the very same model
    // as the moving WebGL cloud, and only need painting when its scale changes.
    const left=p.left-r.left, top=p.top-r.top, k=p.width/250;
    const metal=ctx.createLinearGradient(left,top,left+p.width,top);
    for(const [stop,color] of [[0,'#0275ff'],[.31,'#0b4bff'],[.55,'#7642ff'],[1,'#ff23d2']]) {
      metal.addColorStop(stop,color);
    }
    const sample=projectorPoint(random);
    for(let i=0;i<12200;i++) {
      if(i%500===0) yield;
      const [px,py,light]=sample();
      if(light>1) continue; // Keep the turning spokes in the animated cloud.
      const cx=left+(px/projectorUnit+125)*k;
      const cy=top+(145-py/projectorUnit)*k;
      const size=(.47+random()**3*1.28)*k;
      const blur=k*(1.4+random()**8*23);
      ctx.fillStyle=i%7===0?'#d1e6ff':metal;
      ctx.globalAlpha=light*.78;
      ctx.fillRect(cx+noise()*blur,cy+noise()*blur,size,size);
      if(i%3===0) {
        ctx.globalAlpha=light*.042;
        ctx.fillRect(cx-k*3,cy-k*3,k*6,k*6);
      }
    }
    ctx.globalAlpha=1;
    for (const [cx,cy,radius] of reels) {
      glow(left+cx*k,top+(cy-radius)*k,32*k,'#643cff45');
      glow(left+cx*k,top+cy*k,18*k,'#9755ff4d');
    }
    glow(left+58*k,top+156*k,72*k,'#0452dd3a');
    glow(left+210*k,top+173*k,57*k,'#db0dea4f');

    // Soft fan, brighter along its two edges, with finer individual light rays.
    const center=between(start,end,.5);
    const light=ctx.createLinearGradient(...source,...center);
    light.addColorStop(0,'#f966ff');
    light.addColorStop(.28,'#b231ff72');
    light.addColorStop(1,'#bb33ff2e');
    ctx.fillStyle=light;
    ctx.strokeStyle=light;
    for(let i=0;i<6;i++) {
      ctx.beginPath();
      ctx.moveTo(lensX,lensY+noise()*17*unit);
      ctx.lineTo(...between(start,end,noise()*.075));
      ctx.lineTo(...between(end,start,noise()*.075));
      ctx.closePath();
      ctx.globalAlpha=.14;
      ctx.fill();
    }
    // Two narrow layers of scatter on each side of the beam.
    for(const target of [start,end]) {
      ctx.beginPath();
      ctx.moveTo(...source);
      ctx.lineTo(...target);
      for(const [width,alpha] of [[32,.14],[14,.18],[3,.35]]) {
        ctx.lineWidth=width*unit;
        ctx.globalAlpha=alpha;
        ctx.stroke();
      }
    }
    for(let i=0;i<145;i++) {
      const t=random()<.55?random():Math.round(random())+noise()*.12;
      ctx.lineWidth=(.18+random()**4*3)*unit;
      ctx.globalAlpha=.042+random()**5*.26;
      ctx.beginPath();
      ctx.moveTo(lensX,lensY+noise()*13*unit);
      ctx.lineTo(...between(start,end,t));
      ctx.stroke();
    }
    const speck=(cx,cy,spread)=>{
      const size=(.42+random()**4*1.25)*unit;
      ctx.globalAlpha=.22+random()*.73;
      ctx.fillRect(cx+noise()*spread,cy+noise()*spread,size,size);
    };
    for(let i=0;i<3500;i++) {
      if(i%500===0) yield;
      const t=Math.sqrt(random());
      const ray=random()<.60?random():Math.round(random());
      ctx.fillStyle=random()<.46?'#ff61eb':'#a598ff';
      const pos=between(source,between(start,end,ray),t);
      speck(...pos,unit*(8+t*18));
    }
    ctx.globalAlpha=1;
    glow(lensX,lensY,54*unit,'#920bdb94');
    glow(lensX,lensY,28*unit,'#ff6cfb');
    glow(lensX,lensY,8*unit,'white');

    // Stippled edges on top of the image, fading from blue into pink.
    const edge=ctx.createLinearGradient(x,y,x+w,y+h*.42);
    for(const [stop,color] of [[0,'#277aff'],[.32,'#8f78ff'],[.67,'#fa34ff'],[1,'#ff35a5']]) {
      edge.addColorStop(stop,color);
    }
    ctx.lineJoin='round';
    ctx.beginPath();
    for(const corner of corners) ctx.lineTo(...corner);
    ctx.closePath();
    for(const [thickness,alpha] of [[23,.052],[10,.10],[5,.2],[2,.49],[.82,1]]) {
      ctx.strokeStyle=edge;
      ctx.lineWidth=thickness*unit;
      ctx.globalAlpha=alpha;
      ctx.stroke();
    }
    for(const [i,a] of corners.entries()) {
      const b=corners[(i+1)%4];
      ctx.globalAlpha=1;
      glow(...a,42*unit,i===0||i===3?'#3575ff7c':'#fa2cff88');
      glow(...a,8*unit,'#ffd5ffed');
      for(let j=0;j<(i%2?1600:2600);j++) {
        if(j%500===0) yield;
        const t=random();
        ctx.fillStyle=random()<.22?'#fbe0ff':edge;
        speck(...between(a,b,t),unit*(2+random()**3*32));
      }
    }
    dust.width=Math.round(rect.width*ratio);
    dust.height=Math.round(rect.height*ratio);
    air.scale(ratio,ratio);
    air.globalCompositeOperation='lighter';
    motes=Array.from({length:460},()=>{
      const target=between(start,end,random()*1.13-.065);
      return {
        x:lensX-rect.left+r.left, y:lensY-rect.top+r.top,
        dx:target[0]-lensX, dy:target[1]-lensY,
        offset:random(), speed:.33+.52*random(), size:(.75+random()**4*1.45)*unit
      };
    });
    animate(0);
  }
  function resize() {
    cancelAnimationFrame(batch);
    const work=paint();
    function renderBatch() {
      const stop=performance.now()+3;
      do {
        if(work.next().done) return;
      } while(performance.now()<stop);
      batch=requestAnimationFrame(renderBatch);
    }
    batch=requestAnimationFrame(renderBatch);
  }
  function animate(ms) {
    cancelAnimationFrame(frame);
    if(!visible || motion.matches || document.hidden) return;
    frame=requestAnimationFrame(animate);
    if(ms-last<33 || cinema.open) return;
    last=ms;
    air.clearRect(0,0,dust.width,dust.height);
    air.fillStyle='#ffd7ff';
    for(const m of motes) {
      const t=(m.offset+ms*.001*m.speed)%1;
      air.globalAlpha=Math.sin(t*Math.PI);
      air.fillRect(m.x+m.dx*t,m.y+m.dy*t+Math.sin(16*t+m.offset*24)*2,m.size,m.size);
    }
  }
  const restart=()=>animate(0);
  const observer=new ResizeObserver(resize);
  const viewport=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    restart();
  });
  viewport.observe(scene);
  observer.observe(scene);
  motion.addEventListener('change',restart);
  document.addEventListener('visibilitychange',restart);
  return ()=>{
    cancelAnimationFrame(batch);
    observer.disconnect();
    viewport.disconnect();
    motion.removeEventListener('change',restart);
    document.removeEventListener('visibilitychange',restart);
    cancelAnimationFrame(frame);
  };
}
