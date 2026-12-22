'use client';

import { useEffect, useRef, useState } from 'react';
import { lightProjector } from './projection';
import './proyector.css';

const projects = [
  {id:'dron',name:'Pilotaje de dron'},
  {id:'evento',name:'Cubrimiento de eventos',portrait:true},
  {id:'marca',name:'Videos de marca'},
  {id:'montaje',name:'Posproducción',portrait:true},
];

function poster(id) {
  return <img className={'nx-'+id} src={'/libro/'+id+'.webp'} alt="" draggable="false" loading="lazy"/>;
}

export default function PortafolioAudiovisual() {
  const [index,select]=useState(()=>projects.findIndex(p=>p.id==='marca'));
  const [failed,setFailed]=useState(false);
  const scene=useRef(null), cinema=useRef(null), player=useRef(null);
  const gesture=useRef(null);
  const project=projects[index];
  const file='/libro/'+project.id+'.mp4';
  useEffect(()=>lightProjector(scene.current),[]);

  function play() {
    const video=player.current;
    setFailed(false);
    video.src=file;
    cinema.current.showModal();
    video.play().catch(()=>{
      // Native controls remain available if autoplay is restricted.
      if(video.error) setFailed(true);
    });
  }
  function stop() {
    const video=player.current;
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
  function move(delta,focus=false) {
    const next=(index+delta+projects.length)%projects.length;
    select(next);
    if(focus) scene.current.querySelectorAll('.nx-thumb')[next].focus({preventScroll:true});
  }
  function keydown(e) {
    if(e.key!=='ArrowRight' && e.key!=='ArrowLeft') return;
    e.preventDefault();
    move(e.key==='ArrowRight'?1:-1,e.target.matches('.nx-thumb'));
  }
  function swipe(e) {
    const start=gesture.current;
    if(!start || e.pointerId!==start.pointerId) return;
    const dx=e.clientX-start.clientX, dy=e.clientY-start.clientY;
    if(Math.abs(dx)>32 && Math.abs(dx)>1.4*Math.abs(dy)) {
      move(dx<0?1:-1);
      start.moved=true;
    }
  }

  return <section className="nx-projection" id="portafolio-audiovisual" aria-labelledby="nx-heading">
    <div className="nx-view">
      <h2 id="nx-heading">Portafolio <em>audiovisual</em></h2>
      <div className="nx-scene" ref={scene} onKeyDown={keydown}>
        <div className="nx-projector" aria-hidden="true"/>
        <button type="button" className="nx-screen" aria-label={'Reproducir '+project.name}
          aria-haspopup="dialog"
          onPointerDown={e=>{
            gesture.current={clientX:e.clientX,clientY:e.clientY,pointerId:e.pointerId};
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerUp={swipe} onPointerCancel={()=>{gesture.current=null}}
          onClick={e=>{if(!e.detail || !gesture.current?.moved) play()}}>
          {projects.map(({id},i)=><span key={id} className="nx-frame" data-active={i===index}>{poster(id)}</span>)}
          <span className="nx-play">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 3.6a1 1 0 0 1 1.6-.9L21 11a1.14 1.14 0 0 1 0 2L6.6 21.3a1 1 0 0 1-1.6-.9z"/></svg>
          </span>
        </button>
        <canvas className="nx-light" aria-hidden="true"/>
        <canvas className="nx-dust" aria-hidden="true"/>
        <div className="nx-caption" data-clip={project.id}>
          <h3 aria-live="polite" className="nx-project-title">{project.name}</h3>
          <button type="button" className="pill" onClick={play} aria-haspopup="dialog">
            Ver video
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 20 19 5M6 5h13v13"/></svg>
          </button>
        </div>
        <div className="nx-films" role="group" aria-label="Seleccionar video">
          {projects.map(({id,name},i)=>
            <button key={id} type="button" className="nx-thumb" aria-label={name} title={name}
              aria-pressed={i===index} onClick={()=>select(i)}>
              {poster(id)}
            </button>
          )}
        </div>
      </div>
    </div>
    <dialog ref={cinema} className="nx-cinema" aria-labelledby="nx-film-title"
      data-portrait={project.portrait} onClose={stop}
      onClick={e=>{if(e.target===e.currentTarget) cinema.current.close()}}>
      <div>
        <strong id="nx-film-title">{project.name}</strong>
        <button type="button" aria-label="Cerrar video" onClick={()=>cinema.current.close()}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m5 5 14 14M5 19 19 5"/></svg>
        </button>
      </div>
      <video ref={player} controls playsInline preload="none" aria-labelledby="nx-film-title"
        onError={e=>{if(e.currentTarget.hasAttribute('src')) setFailed(true)}}/>
      {failed && <p className="nx-error" role="alert">No se pudo reproducir el video. <a href={file} target="_blank" rel="noopener">Abrir el archivo</a></p>}
    </dialog>
  </section>;
}
