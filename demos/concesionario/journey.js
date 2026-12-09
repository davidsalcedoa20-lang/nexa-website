// A single scroll-driven photographic journey. No WebGL or model downloads.
export function createPhotoJourney(){
  const stage=document.querySelector('.photo-stage');
  const slides=[...stage.querySelectorAll('.photo-slide')];
  const chapters=[...document.querySelectorAll('section[data-chapter]')];
  const links=[...document.querySelectorAll('.journey-nav a,.site-header nav a')];
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let tops=[],frame=0;
  const clamp=v=>Math.max(0,Math.min(1,v));
  function render(){
    frame=0;
    let index=0;
    for(let i=1;i<tops.length;i++)if(scrollY>=tops[i])index=i;
    const next=Math.min(index+1,slides.length-1);
    const length=(tops[next]-tops[index])||innerHeight;
    const local=clamp((scrollY-tops[index])/length);
    // The outgoing photograph grows toward the visitor; the cockpit arrives
    // before its text enters, keeping the transition in the open space.
    const transition=index===next?0:clamp((local-.35)/.35);
    const blend=motion.matches?(local>.55?1:0):transition*transition*(3-2*transition);
    slides.forEach((slide,i)=>{
      const opacity=i===index?1:i===next?blend:0;
      slide.style.opacity=String(opacity);
      const depth=motion.matches?1:1.025+local*.075;
      slide.style.transform=`scale(${motion.matches?1:i===index?depth:1.025})`;
      slide.classList.toggle('active',i===(blend>.5?next:index));
    });
    const current=blend>.5?next:index;
    stage.dataset.current=String(current);
    document.documentElement.style.setProperty('--journey-progress',`${clamp(scrollY/(tops.at(-1)||1))*100}%`);
    links.forEach(link=>{const selected=link.hash===`#${chapters[current].id}`;link.classList.toggle('active',selected);if(selected)link.setAttribute('aria-current','step');else link.removeAttribute('aria-current');});
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(render);}
  function resize(){tops=chapters.map(el=>el.getBoundingClientRect().top+scrollY);schedule();}
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',resize);
  motion.addEventListener('change',schedule);document.fonts?.ready.then(resize);
  const captions={body:'Te escuchamos antes de recomendarte. Tu próximo vehículo debe ir contigo.',wheel:'Revisamos contigo la información y los detalles que importan antes de tomar una decisión.',full:'Resolvemos tus preguntas y te explicamos el proceso, las condiciones y el respaldo de tu elección.'};
  document.querySelectorAll('[data-detail]').forEach(button=>button.addEventListener('click',()=>{
    document.querySelectorAll('[data-detail]').forEach(b=>{b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',String(b===button));});
    document.querySelector('#detail-caption').textContent=captions[button.dataset.detail];
  }));
  resize();
}
