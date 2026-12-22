'use client';

import { useEffect, useRef, useState } from 'react';
import { services, marketing, contact, demoContact } from './content';
import Catalog from './catalog';
import PortafolioAudiovisual from './portafolio';
import Particles from './particles';
import { measureJourney, sampleJourney } from './journey';

const sections = [['web', 'Desarrollo web'], ['marketing', 'Marketing digital'], ['audiovisual', 'Audiovisual']];
const num = i => String(i + 1).padStart(2, '0');

function Arrow({ direction = 'up' }) {
  return <svg className={'arrow ' + direction} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" aria-hidden="true"><path d="M3 12h17m-8-8 8 8-8 8"/></svg>;
}

function Logo() {
  return <a className="logo" href="#inicio" aria-label="Nexa, volver al inicio"><img src="/nexa.png" alt="Nexa" width="1024" height="683"/></a>;
}

function Header() {
  const [open, setOpen] = useState(false);
  const [hide, setHide] = useState(false);
  const [past, setPast] = useState(false);
  const [current,setCurrent] = useState(null);
  const active=current==='portafolio-audiovisual'?'audiovisual':current;
  const catalog=current==='web'||current==='portafolio-audiovisual';
  const toggle = useRef(null);
  useEffect(()=>{
    const targets=[...sections.map(([id])=>id),'portafolio-audiovisual'].map(id=>document.getElementById(id));
    let observer;
    function observe(){
      observer?.disconnect();
      const inset=Math.floor(window.innerHeight/2)-1;
      observer=new IntersectionObserver(()=>{
        const current=targets.find(el=>{
          const box=el.getBoundingClientRect();
          return box.top<=window.innerHeight/2 && box.bottom>window.innerHeight/2;
        })?.id;
        setCurrent(current);
      },{rootMargin:'-'+inset+'px 0px',threshold:0});
      targets.forEach(el=>observer.observe(el));
    }
    observe();
    window.addEventListener('resize',observe);
    return ()=>{observer.disconnect();window.removeEventListener('resize',observe)};
  },[]);
  useEffect(() => {
    let last = window.scrollY;
    function scroll() {
      const y = window.scrollY;
      setPast(y > 35);
      if (Math.abs(y - last) > 5 || y < 80) {
        setHide(y > 80 && y > last);
        last = y;
      }
    }
    function key(e) {
      if (e.key === 'Escape') {
        setOpen(false);
        toggle.current?.focus();
      }
    }
    scroll();
    window.addEventListener('scroll', scroll);
    if (open) window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('keydown', key);
    };
  }, [open]);
  return <header className={(past ? 'past ' : '') + (open ? 'open' : catalog ? 'in-catalog' : hide ? 'hidden' : '')}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    onClick={e => { if(e.target.closest('a')) setOpen(false); }}>
    <div className="wrap topbar">
      <Logo/>
      <nav id="nav" aria-label="Principal">{sections.map(([id,name]) => <a key={id} href={'#'+id} aria-current={active===id?'location':undefined}>{name}</a>)}</nav>
      <a className="outline" href="#contacto">Hablemos <span><Arrow/></span></a>
      <button className="toggle" ref={toggle} aria-label={open ? 'Cerrar menú' : 'Abrir menú'} aria-controls="nav" aria-expanded={open} onClick={()=>setOpen(!open)}><i/><i/></button>
    </div>
  </header>;
}

function HeroIcon({ index }) {
  return <svg viewBox="0 0 40 40" width="38" height="38" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {index === 0 ? <>
      <path d="M2 9h12m12 0h12M8 9v6l6 4h12l6-4V9M5 15h8l3-2h8l3 2h8M14 19l-4 10H7m19-10 4 10h3M20 19v4"/>
      <rect x="15" y="23" width="10" height="8" rx="2"/><circle cx="20" cy="27" r="1.6"/>
    </> : index===1 ? <>
      <rect x="4" y="12" width="32" height="22" rx="4"/><path d="m12 12 3-5h10l3 5M29 17h2"/><circle cx="20" cy="23" r="7"/>
    </> : <>
      <rect x="3" y="10" width="24" height="20" rx="4"/><path d="m27 17 10-6v18l-10-6Z M12 16l7 4-7 4Z"/>
    </>}
  </svg>;
}

function Journey({show}) {
  const opening = useRef(null);
  const root = useRef(null);
  const stage = useRef(null);
  const touch = useRef(null);
  const tracking = useRef(null);
  const [active,setActive] = useState(0);
  const max = services.length - 1;

  useEffect(() => {
    const box = root.current;
    const intro = opening.current;
    const screen = stage.current;
    const main = box.closest('main');
    const projection = main.querySelector('.nx-projection');
    let layout;
    let raf = 0;
    function update() {
      raf = 0;
      const frame = sampleJourney(layout, window.scrollY);
      const old = tracking.current;
      tracking.current = frame;
      if (frame.reveal !== old?.reveal) projection.style.setProperty('--arrive',frame.reveal ?? 0);
      if (frame.light !== old?.light) projection.style.setProperty('--light', frame.light ?? 0);
      if (frame.enter !== old?.enter) intro.style.setProperty('--enter', frame.enter);
      if ((frame.enter >= .49) !== (old?.enter >= .49)) {
        intro.toggleAttribute('data-past-intro',frame.enter >= .49);
      }
      if (frame.card !== old?.card) {
        screen.style.setProperty('--step', frame.card);
        setActive(frame.card);
      }
    }
    function measure() {
      layout = measureJourney(main, box, screen, max);
      if (raf) cancelAnimationFrame(raf);
      update();
    }
    function schedule() { if(!raf) raf = requestAnimationFrame(update); }
    measure();
    const observer = new ResizeObserver(measure);
    [main, intro, box, screen, ...main.querySelectorAll('.chapter, .banner, .orbit, .nx-projection, .nx-projector')].forEach(el=>observer.observe(el));
    window.addEventListener('scroll',schedule,{passive:true});
    return ()=> {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('scroll',schedule);
    };
  },[max]);

  function slide(index) {
    const h = stage.current.offsetHeight;
    window.scrollTo({top: root.current.offsetTop + (root.current.offsetHeight - h)*index/max});
  }
  return <>
    <section className="opening" ref={opening} id="inicio" aria-labelledby="intro-title">
      <div className="hero-art" aria-hidden="true"><div className="ray"/><div className="giant">NEXA</div></div>
      <Particles tracking={tracking}/>
      <div className="hero wrap">
        <h1 className="story-title" id="intro-title"><span>Creamos <em>historias</em></span><span>que <em>mueven</em> marcas.</span></h1>
        <div className="hero-bottom">
          <div className="intro">
            <p>Producción audiovisual en tierra y desde el aire. Filmamos tu marca, tus espacios y tus eventos.</p>
            <a className="pill" href="#web">Ver servicios <Arrow direction="down"/></a>
          </div>
          <div className="shortcuts">
            {['Pilotaje de dron','Cubrimiento de eventos','Videos de marca'].map((name,i)=>
              <button key={name} onClick={()=>slide(i)}><HeroIcon index={i}/><span>{name}</span></button>)}
          </div>
        </div>
      </div>
    </section>
    <Catalog show={show}/>
    <Marketing/>
    <section className="journey" ref={root} id="audiovisual" aria-label="Producción audiovisual">
      <div id="dron" className="anchor"/>
      <div className="stage" ref={stage}>
        <div className="services">
          <div className="service-head">
            <h2>Audiovisual</h2>
            <div className="controls">
              <span aria-live="polite">{num(active)} <small>/ {num(max)}</small></span>
              <button onClick={()=>slide(active-1)} disabled={active===0} aria-label="Servicio anterior"><Arrow direction="left"/></button>
              <button onClick={()=>slide(active+1)} disabled={active===max} aria-label="Servicio siguiente"><Arrow direction="right"/></button>
            </div>
          </div>
          <div className="track" onTouchStart={e=>{ touch.current=e.touches.length===1?e.touches[0]:null; }}
            onTouchEnd={e=>{
              if (!touch.current) return;
              const dx=touch.current.clientX-e.changedTouches[0].clientX;
              const dy=touch.current.clientY-e.changedTouches[0].clientY;
              touch.current=null;
              if (Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.5) {
                slide(Math.max(0,Math.min(max,active+Math.sign(dx))));
              }
            }}>
            {services.map((s,i)=><button className={'service '+(i===active?'current':'')} key={s.title}
              tabIndex={i===active?0:-1}
              onFocus={e=>{ if(e.target.matches(':focus-visible') && window.scrollY < root.current.offsetTop) slide(i); }}
              onClick={()=> i===active ? show(s) : slide(i)}
              aria-label={(i===active?'Más sobre ':'Mostrar ')+s.title}>
              <span className="number">{num(i)}</span>
              <Arrow/>
              <strong>{s.title}</strong>
              <span className="info">{s.intro}</span>
              <span className="items">{s.items.map(item=><span key={item}>{item}</span>)}</span>
            </button>)}
          </div>
        </div>
      </div>
    </section>
  </>;
}

function Marketing() {
  return <section className="wrap marketing" id="marketing">
    <div className="chapter">
      <div className="dock" aria-hidden="true"/>
      <div className="section-head">
        <h2>Marketing digital</h2>
        <p>Conectamos tus videos y tu página web con campañas que llevan a tu público a escribir, reservar o comprar.</p>
      </div>
      <div className="campaigns">{marketing.map(([title,text],i)=>
        <article key={title}><span>{num(i)}</span><h3>{title}</h3><p>{text}</p></article>)}</div>
    </div>
    <div className="orbit" aria-label="Plataformas de marketing">
      <svg viewBox="0 0 1000 166" aria-hidden="true">
        <defs><path id="curve" d="M 0,124 Q 500,-44 1000,124"/></defs>
        <text><textPath href="#curve" startOffset="50%" textAnchor="middle">∞ Meta Ads　 ·　 Instagram　 ·　 Facebook　 ·　 WhatsApp　 ·　 Google Analytics</textPath></text>
      </svg>
    </div>
  </section>;
}

function Contact() {
  return <section className="wrap contact">
    <div className="banner" id="contacto">
      <div className="dock" aria-hidden="true"/>
      <h2>¿Hablamos de<br/>tu próximo <em>proyecto?</em></h2>
      <a className="pill" href={contact('un proyecto')} target="_blank" rel="noopener noreferrer">Escríbenos por WhatsApp <Arrow/></a>
    </div>
  </section>;
}

function Footer() {
  const [clock,setClock] = useState('');
  useEffect(()=>{
    const fmt = new Intl.DateTimeFormat('es-CO',{timeZone:'America/Bogota', hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});
    const tick = ()=>setClock(fmt.format(new Date()));
    tick();
    const timer = setInterval(tick,1000);
    return ()=>clearInterval(timer);
  },[]);
  return <footer><div className="wrap">
    <div className="foot-main">
      <div><Logo/><p>Colombia · Hora local</p><time>{clock}</time></div>
      <nav aria-label="Servicios"><strong>Servicios</strong>{sections.map(([id,name])=><a key={id} href={'#'+id}>{name}</a>)}</nav>
      <div><strong>Contacto</strong><a href={contact('los servicios de Nexa')} target="_blank" rel="noopener noreferrer">WhatsApp <Arrow/></a><a href="tel:+573132932194">+57 313 293 2194</a></div>
    </div>
    <div className="end">
      <span>© Nexa {new Date().getFullYear()}</span>
      <nav aria-label="Accesos de Nexa">
        <a href="https://www.nexaorigin.com/pages/privacidad.html">Política de privacidad</a>
        <a href="https://www.nexaorigin.com/portal/index.html">NexaHub</a>
      </nav>
      <a href="#inicio">Volver arriba ↑</a>
    </div>
  </div></footer>;
}

function Details({entry, close}) {
  const dialog=useRef(null);
  useEffect(()=>{
    dialog.current.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow='hidden';
    return ()=>{document.body.style.overflow=previous;};
  },[]);
  const name = entry.name || entry.title;
  return <dialog ref={dialog} aria-labelledby="detail-title" onClose={close} onClick={e=>{if(e.target===e.currentTarget) dialog.current.close();}}>
    <div className="detail">
      <button className="close" aria-label="Cerrar" onClick={()=>dialog.current.close()}>×</button>
      <span>{entry.image?'Portafolio web · '+entry.type:'Producción audiovisual'}</span>
      <h2 id="detail-title">{name}</h2>
      <p>{entry.text || entry.detail}</p>
      <div className="detail-actions">
        {entry.url && <a className="pill" href={entry.url} target="_blank" rel="noopener noreferrer">Ver demo <Arrow/></a>}
        <a className="pill" target="_blank" rel="noopener noreferrer" href={entry.image?demoContact(entry):contact(entry.title.toLowerCase())}>Consultar por WhatsApp <Arrow/></a>
      </div>
      {entry.image && <img alt={'Portada de '+name} src={'/catalogo/'+entry.image+'.webp'}/>}
    </div>
  </dialog>;
}

export default function Home() {
  const [entry,show]=useState(null);
  return <>
    <Header/>
    <main>
      <Journey show={show}/>
      <PortafolioAudiovisual/>
      <Contact/>
    </main>
    <Footer/>
    {entry && <Details entry={entry} close={()=>show(null)}/>}
  </>;
}
