'use client';

import { useEffect, useRef } from 'react';
import { mountBook } from './libro';
import './libro.css';

export default function PortafolioAudiovisual() {
  const album = useRef(null);
  useEffect(() => mountBook(album.current), []);
  return <section id="portafolio-audiovisual" aria-label="Portafolio audiovisual" className="nx-album" ref={album} />;
}
