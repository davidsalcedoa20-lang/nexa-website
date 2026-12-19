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
  const arrive = h * (stacked ? .415 : .32);
  // Each pair delimits the part of the scroll during which the destinations blend.
  const spans = [
    [end+(stacked ? .28 : .1)*h, web-.17*h],
    [web+.11*h, marketing-arrive],
    [Math.max(marketing-arrive,contact-.9*h), contact-.12*h]
  ];
  return { top, h, end, max, hero, services, docks, line, stacked, spans };
}

export function sampleJourney(layout, scroll) {
  const { top, h, end, max, hero, services, docks, line, stacked, spans } = layout;
  const y = scroll - top;
  const enter = clamp(y/h);
  const step = max * clamp((y-h)/(end-h));
  // Only the card selection is discrete. The particle timeline stays reversible,
  // including when the user stops in the middle of assembling an object.
  const card = Math.round(step);
  const leave = ease((enter-.06)/.72);
  let x = mix(hero.x,services.x,leave);
  let cy = mix(hero.y,services.y,leave);
  let size = mix(hero.size,services.size,leave);
  let progress = clamp((enter-.38)/.62) + step;
  let cover = 0;
  if (y > end) {
    for (const [i,[start,finish]] of spans.entries()) {
      const travel = clamp((y-start)/(finish-start));
      const t = ease(travel);
      progress += travel;
      x = mix(x,docks[i].x,t);
      // Follow the opening of the 3D ring as it scrolls past the viewport.
      // Ease into and out of the opening without moving over the copy.
      const center = docks[0].y-y;
      const orbitalY = stacked ? Math.max(line,center) : Math.max(h*.27,center);
      const destination = i===0 ? orbitalY : line;
      cy = mix(cy,destination,t);
      size = mix(size,docks[i].size,t);
      if(i<2) size *= 1-.25*4*t*(1-t);
      if(i===1 && !stacked) x = mix(docks[0].x,docks[1].x,ease(travel*1.2));
    }
    if (stacked) {
      const release = ease((y-docks[2].y+line+.13*h)/(.12*h));
      const outgoing = ease((y-end)/(.15*h)) * (1-ease((y-end-.31*h)/(.2*h)));
      cover = Math.max(outgoing, ease((y-docks[0].y+line+.06*h)/(.13*h))) * (1-release);
    }
    // Once the X has reached its reserved area, let it scroll away with the CTA.
    cy = Math.min(cy, docks[2].y-y);
  }
  return { enter, card, progress, x, y:cy, size, cover, following:y>end };
}
