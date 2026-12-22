const clamp = x => Math.min(1, Math.max(0, x));
const mix = (a, b, t) => a + (b - a) * t;
function ease(x) {
  const u = clamp(x);
  return u*u*(3-2*u);
}

// Measure the space left for the cloud only on layout changes. Screen coordinates
// are in CSS pixels, independently of the renderer and its pixel ratio.
export function measureJourney(main, box, stage, max) {
  const w = stage.clientWidth;
  const h = stage.offsetHeight;
  const top = box.getBoundingClientRect().top + window.scrollY;
  // matchMedia includes the browser scrollbar, just like the CSS breakpoints.
  const short = window.matchMedia('(orientation:landscape) and (max-height:590px)').matches;
  const stacked = window.matchMedia('(max-width:760px)').matches && !short;
  const end = box.offsetHeight - h;
  const pageY = window.scrollY - top;
  const marketing = main.querySelector('#marketing .section-head').getBoundingClientRect().top + pageY;
  const contact = main.querySelector('.banner').getBoundingClientRect().top + pageY;
  const docks = [...main.querySelectorAll('.dock')].map(el=>{
    const r = el.getBoundingClientRect();
    return {
      x:r.left+r.width/2,
      y:r.top+r.height/2+pageY,
      size:Math.min(r.width, h*(stacked ? .32 : .66))
    };
  });
  const hero = {
    x: w/2,
    y: h * (stacked ? (h <= 710 ? .37 : .39) : short ? .46 : .5),
    size: stacked ? Math.min(w*1.11,h*.55) : Math.min(w*.55,h*.74)
  };
  const services = {
    x: w * (stacked ? .5 : w<=1100 ? .2 : .21),
    y: h * (stacked ? (h<=710 ? .22 : .25) : .5),
    size: stacked ? Math.min(w*.8,h*.385) : Math.min(w*.41,h*.66)
  };
  const line = h * (stacked ? .195 : .5);
  const arrive = marketing - h*(stacked ? .415 : .32);
  return { top, h, end, max, hero, services, docks, line, stacked, arrive, contact };
}

// All distances are measured from the audiovisual introduction. Negative
// offsets run through the web portal and marketing before reaching the sphere.
export function sampleJourney(layout, scroll) {
  const { top, h, end, max, hero, services, docks, line, stacked, arrive, contact } = layout;
  const [portal,graph,logo] = docks;
  const y = scroll - top;
  const enter = clamp(y/h);
  const step = max * clamp((y-h)/(end-h));
  const card = Math.round(step);
  if(y<0){
    const start = Math.max(-top+.1*h,portal.y-.39*h);
    const travel = clamp((y-start)/Math.max(1,arrive-start));
    const t = ease(travel);
    const next = clamp(1+y/(h*(stacked ? .58 : .82)));
    const toHero = ease(next);
    const center = Math.max(stacked ? line : h*.27,portal.y-y);
    const x = mix(mix(portal.x,graph.x,ease(travel*1.15)),hero.x,toHero);
    const cy = mix(mix(center,line,t),hero.y,toHero);
    const size = mix(mix(portal.size,graph.size,t)*(1-t*(1-t)),hero.size,toHero);
    // Reserve a strip for the graph on small screens as the copy passes below.
    const cover = stacked ? ease((y-portal.y+line+.06*h)/(.13*h))*(1-ease(next*2)) : 0;
    return {enter,card,progress:travel+next,x,y:cy,size,cover,following:next===0};
  }
  const leave = ease((enter-.06)/.72);
  const after = clamp((y-end)/Math.max(1,contact-end-.28*h));
  const finish = ease(after);
  const x = mix(mix(hero.x,services.x,leave),logo.x,finish);
  const cy = Math.min(mix(mix(hero.y,services.y,leave),line,finish),logo.y-y);
  const size = mix(mix(hero.size,services.size,leave),logo.size,finish);
  const progress = 2 + clamp((enter-.38)/.62) + step + after;
  return {enter,card,progress,x,y:cy,size,cover:0,following:y>end};
}
