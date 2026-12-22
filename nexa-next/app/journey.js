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
  const web = main.querySelector('#web').getBoundingClientRect().top + pageY;
  const marketing = main.querySelector('#marketing .section-head').getBoundingClientRect().top + pageY;
  const section = main.querySelector('.nx-projection').getBoundingClientRect();
  const anchor = main.querySelector('.nx-projector').getBoundingClientRect();
  const projector = {
    x: anchor.left + anchor.width/2,
    y: anchor.top + anchor.height/2 + pageY,
    size: anchor.width * 300/250,
    at: section.top + pageY,
    exit: section.bottom + pageY - h
  };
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
  return { top, h, end, web, max, hero, services, docks, line, stacked, arrive, projector };
}

// A single timeline follows the page in both directions. Positions are
// relative to the start of the audiovisual cards, including the earlier stops.
export function sampleJourney(layout, scroll) {
  const { top, h, end, web, max, hero, services, docks, line, stacked, arrive, projector } = layout;
  const [portal,graph,logo] = docks;
  const y = scroll - top;
  const enter = clamp(scroll/h);
  const step = max * clamp(y/end);
  const card = Math.round(step);
  if(y<web){
    // Meet the moving centre of the ring before it settles in the viewport.
    const progress = clamp((enter-.07)/.85);
    const t = ease(progress);
    const x = mix(hero.x,portal.x,ease(progress*1.25));
    const cy = mix(hero.y,Math.min(h*.86,portal.y-y),t);
    const size = mix(hero.size,portal.size,t);
    return {enter,card,progress,x,y:cy,size,cover:0,following:true};
  }
  if(y<0){
    const start = Math.max(web+.1*h,portal.y-.39*h);
    const travel = clamp((y-start)/Math.max(1,arrive-start));
    const t = ease(travel);
    const next = clamp(1+y/(h*(stacked ? .58 : .82)));
    const toDrone = ease(next);
    const center = Math.max(stacked ? line : h*.27,portal.y-y);
    const x = mix(mix(portal.x,graph.x,ease(travel*1.15)),services.x,toDrone);
    const cy = mix(mix(center,line,t),services.y,toDrone);
    const size = mix(mix(portal.size,graph.size,t)*(1-t*(1-t)),services.size,toDrone);
    const cover = stacked ? ease((y-portal.y+line+.06*h)/(.13*h))*(1-ease(next*2)) : 0;
    return {enter,card,progress:1+travel+next,x,y:cy,size,cover,following:next===0};
  }
  // Lock the cloud to the physical lens while the gallery crosses the viewport.
  const travel = clamp((y-end)/Math.max(1,projector.at-end-.34*h));
  const leaveAt = projector.exit + (stacked ? .32 : .24)*h;
  const leave = clamp((y-leaveAt)/Math.max(1,logo.y-leaveAt-.54*h));
  const t = ease(travel), u = ease(leave);
  const x = mix(mix(services.x,projector.x,t),logo.x,u);
  const cy = mix(mix(services.y,projector.y-y,t),Math.min(logo.y-y,h*.52),u);
  const size = mix(mix(services.size,projector.size,t),logo.size,u);
  const progress = 3 + step + travel + leave;
  const reveal = ease((travel-.84)/.16);
  const light = reveal*(1-ease(leave/.16));
  return {enter,card,progress,x,y:cy,size,light,reveal,cover:0,following:y>end+.58*h};
}
