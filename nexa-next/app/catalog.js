'use client';

import { useEffect, useRef, useState } from 'react';
import { projects } from './content';
import Portal from './portal';

const normalize = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');


function Templates({ close, show, initial, engine }) {
  const dialog = useRef(null);
  const stage = useRef(null);
  const indexPanel = useRef(null);
  const tour = useRef(null);
  const [matches,setMatches] = useState(projects);
  const [query, setQuery] = useState('');
  const [grid, setGrid] = useState(false);
  const mosaic=grid || engine===false;
  const [position, setPosition] = useState(initial);
  const count=matches.length;
  const current=matches[position];
  function switchView(showIndex) {
    if(showIndex===mosaic || !tour.current) return;
    tour.current.grid(showIndex,position);
    setGrid(showIndex);
  }
  function search(value) {
    const terms=normalize(value).trim().split(/\s+/);
    const results=projects.filter(p=>{
      const label=normalize([p.name,p.type,p.feature,p.text].join(' '));
      return terms.every(term=>label.includes(term));
    });
    tour.current?.filter(results);
    indexPanel.current?.scrollTo(0,0);
    setMatches(results);
    setPosition(0);
    setQuery(value);
  }
  function exit() {
    if(tour.current) tour.current.exit();
    else dialog.current.close();
  }
  useEffect(()=>{
    const el=dialog.current;
    const prior=document.body.style.overflow;
    el.querySelector('.close').setAttribute('autofocus','');
    el.showModal();
    document.body.style.overflow='hidden';
    return ()=>{ document.body.style.overflow=prior; };
  },[]);
  useEffect(()=>{
    if(!engine) return;
    const el=dialog.current;
    const session=engine.enter({stage:stage.current,projects,initial,select:setPosition,show,close:()=>el.close()});
    tour.current=session;
    return ()=>{session.dispose();tour.current=null};
  },[engine,initial,show]);
  return <dialog className="templates" data-flat={mosaic || !count || engine===null || undefined}
    onCancel={e=>{e.preventDefault();exit()}} ref={dialog} onClose={close} aria-label="Catálogo de plantillas"
    onKeyDown={e=>{
      if(mosaic || !count || e.target.tagName==='INPUT') return;
      if(e.key==='ArrowLeft') tour.current?.move(-1);
      if(e.key==='ArrowRight') tour.current?.move(1);
    }}>
    <div className="world" ref={stage} aria-hidden="true"/>
    <div className="gallery-tools">
      <h2>Portafolio web</h2>
      <label className="find">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <input disabled={engine===null} onFocus={()=>tour.current?.pause()} type="search" aria-label="Buscar plantillas" placeholder="Buscar por sector o función" value={query} onChange={e=>search(e.target.value)}/>
      </label>
      {engine && <div className="view-switch" role="group" aria-label="Vista del portafolio">
        <button aria-pressed={!mosaic} onClick={()=>switchView(false)}>3D</button>
        <button aria-pressed={mosaic} onClick={()=>switchView(true)}>Índice</button>
      </div>}
      <button className="close" aria-label="Cerrar catálogo" onClick={exit}>×</button>
    </div>
    {engine===null ? <p className="no-results" role="status">Cargando portafolio…</p> : !count ? <div className="no-results" role="status">
      <p>No encontramos plantillas para esa búsqueda.</p>
      <button className="pill" onClick={()=>search('')}>Ver todas</button>
    </div> : mosaic ? <section ref={indexPanel} className="project-index" aria-labelledby="projects-title">
      <h3 id="projects-title">Proyectos</h3>
      <div className="mosaic">
        {matches.map((p,i)=><button key={p.image} onClick={()=>{setPosition(i);show(p)}} aria-haspopup="dialog">
          <img loading="lazy" src={'/catalogo/'+p.image+'.webp'} alt=""/>
          <span>{p.name}</span><small>{p.type}</small>
        </button>)}
      </div>
    </section> : <div className="showroom">
      <div className="selection">
        <div className="controls">
          <button aria-label="Plantilla anterior" disabled={count<2} onClick={()=>tour.current?.move(-1)}>←</button>
          {count>1 && <button className="spin" onClick={()=>tour.current?.toggle()}>
            <span className="stop-spin" aria-label="Pausar giro">Ⅱ</span>
            <span className="start-spin" aria-label="Iniciar giro">▶</span>
          </button>}
          <button aria-label="Plantilla siguiente" disabled={count<2} onClick={()=>tour.current?.move(1)}>→</button>
        </div>
        <div aria-live="polite"><h3>{current.name}</h3><p>{current.type} · {current.feature}</p></div>
        <a className="pill" href={current.url} target="_blank" rel="noopener noreferrer"
          onClick={()=>tour.current?.pause()}>Ver demo <span aria-hidden="true">↗</span></a>
      </div>
      {count>1 && <p className="gesture">↔　Arrastra para girar · Toca una plantilla para ampliarla</p>}
    </div>}
  </dialog>;
}

export default function Catalog({show}) {
  const [engine,setEngine] = useState(null);
  const [initial, launch] = useState(null);
  return <section className="wrap catalog chapter" id="web" aria-labelledby="web-heading">
    <div id="planes" className="anchor" style={{top:0}}/>
    <div className="section-head">
      <div className="web-heading">
        <h2 id="web-heading">Desarrollo web</h2>
        <button className="pill" onClick={()=>launch(0)} aria-haspopup="dialog">Ver portafolio <span aria-hidden="true">↗</span></button>
      </div>
      <p>Diseñamos sitios web y tiendas en línea. También creamos aplicaciones móviles y de escritorio a la medida de tu negocio.</p>
      <p>Explora las plantillas y elige tu punto de partida.</p>
    </div>
    <Portal setEngine={setEngine} launch={launch}/>
    {initial!==null && <Templates engine={engine} initial={initial} close={()=>launch(null)} show={show}/>}
  </section>;
}
