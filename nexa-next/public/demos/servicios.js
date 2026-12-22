// Both views share the template's catalog, but isolate their styles from its 3D scenes.
(() => {
  const host = document.querySelector('nexa-agenda');
  const opinions = document.querySelector('nexa-reviews');
  const {site} = host.dataset;
  const data = host.catalog;
  const clinical = site === 'clarena';
  const studio = site === 'usta';
  const dental = site === 'puresmile';
  const brand = {atlas:'ATLAS',clarena:'Clarena',usta:'USTA',puresmile:'PureSmile'}[site];
  const sheet = '<link rel="stylesheet" href="/demos/servicios.css">';
  const root = host.attachShadow({mode:'open'});
  const wall = opinions.attachShadow({mode:'open'});
  const visibility=new IntersectionObserver(([entry])=>{
    document.body.toggleAttribute('data-choosing-slot',entry.isIntersecting);
  });
  visibility.observe(host);
  const $ = selector => root.querySelector(selector);
  const it = () => document.documentElement.lang === 'it';
  const tr = (en,italian) => it() ? italian : en;
  const arrow = back => `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path transform="rotate(${back?180:0} 12 12)" d="M3 12h17m-7-7 7 7-7 7"/></svg>`;
  const fmt = (d, options) => d.toLocaleDateString(tr('en-US','it-IT'),options);
  const dateAt = (d, offset) => new Date(d.getFullYear(),d.getMonth(),d.getDate()+offset,12);
  const today = () => dateAt(new Date(),0);
  const pad = x => String(x).padStart(2,'0');
  const ymd = day => day.getFullYear()+pad(day.getMonth()+1)+pad(day.getDate());
  const monthOf = date => new Date(date.getFullYear(),date.getMonth(),1,12);
  const scroll = el => el.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
  const make = (tag,text,cls) => {
    const node=document.createElement(tag);
    if(text!=null) node.textContent=text;
    if(cls) node.className=cls;
    return node;
  };
  const hours = {
    clarena:[540,630,720,870,960], atlas:[480,540,660,840,900,990],
    puresmile:[540,690,840,960], usta:[600,660,870,960]
  };
  function slots(day) {
    if(day<today() || day>dateAt(today(),180) || !day.getDay() || (studio && day.getDay()===6)) return [];
    return hours[site].filter(min => (day.getDay()!==6 || min<=720) && startTime(day,min)>new Date());
  }
  function startTime(day,min) {
    const date = new Date(day);
    date.setHours(0,min,0,0);
    return date;
  }
  const labelTime = minutes => startTime(selected,minutes).toLocaleTimeString(tr('en-US','it-IT'),{hour:'numeric',minute:'2-digit'});
  function firstDay(date) {
    let result = date;
    while(result<=dateAt(today(),180) && !slots(result).length) result=dateAt(result,1);
    return result;
  }
  let selected=firstDay(today()), month=monthOf(selected), time=null, service=0, branch=0;
  const types = () => {
    if(site==='atlas') return data.doctors.map(([person,specialty])=>person+' · '+specialty);
    const items=(it()?data.italian:data.services).map(s=>s[0]);
    if(dental) items.unshift('First consultation');
    return items;
  };
  const appointment = () => studio?tr('Book a call','Prenota una call'):dental?'Plan your consultation':clinical?'Book an appointment':'Plan your visit';
  const heading = () => studio?tr('Project focus','Argomento'):dental?'Treatment':clinical?'Service':'Specialist';
  const desc = () => clinical?data.doctors[data.services[service][2]][0]+' · '+data.places[branch][0]:
    studio?tr('Video call','Videochiamata'):brand;
  function mount() {
    root.innerHTML=sheet+`
      <section aria-labelledby="title">
        <div class="intro"><div><span class="label">${studio?tr('Discovery call','Prima chiamata'):'Appointments'}</span>
          <h2 id="title" tabindex="-1">${appointment()}</h2></div>
          <p class="legend">${tr('Choose a date and time for this demo. No booking will be sent.','Scegli data e ora per una simulazione. Nessuna prenotazione sarà inviata.')}</p>
        </div>
        <div class="schedule">
          <div class="calendar">
            <div class="month"><h3 aria-live="polite"></h3>
              <button class="back" aria-label="${tr('Previous month','Mese precedente')}">${arrow(true)}</button>
              <button class="next" aria-label="${tr('Next month','Mese successivo')}">${arrow(false)}</button>
            </div>
            <div class="week" aria-hidden="true"></div>
            <div class="days" role="group" aria-label="${tr('Select date','Scegli data')}"></div>
          </div>
          <div class="choices">
            <div class="fields"><label>${heading()}<select id="care"></select></label>
              ${clinical?'<label>Location<select id="location"></select></label><p class="doctor"></p>':''}
            </div>
            <div class="when">
              <h3 class="date"></h3>
              <div class="times" role="group" aria-label="${tr('Select time','Scegli orario')}"></div>
            </div>
            <button class="cta" disabled>${tr(studio?'Preview call':'Preview appointment','Anteprima chiamata')}${arrow(false)}</button>
            <div class="preview" role="status" hidden></div>
          </div>
        </div>
      </section>`;
    for(let i=0;i<7;i++) $('.week').append(make('span',fmt(new Date(2024,0,i+1),{weekday:'short'})));
    function fill(select,names,current) {
      names.forEach((name,i)=>select.add(new Option(name,String(i))));
      select.selectedIndex=current;
    }
    fill($('#care'),types(),service);
    if(clinical) fill($('#location'),data.places.map(x=>x[0]),branch);
    $('.fields').onchange=()=>{
      service=$('#care').selectedIndex;
      if(clinical) branch=$('#location').selectedIndex;
      time=null;
      renderDetails();
    };
    $('.back').onclick=()=>moveMonth(-1);
    $('.next').onclick=()=>moveMonth(1);
    $('.cta').onclick=preview;
    drawMonth();
    renderDetails();
  }

  function moveMonth(step) {
    month=new Date(month.getFullYear(),month.getMonth()+step,1,12);
    selected=firstDay(month<today()?today():month);
    time=null;
    drawMonth();
    renderDetails();
  }
  function drawMonth() {
    $('.month h3').textContent=fmt(month,{month:'long',year:'numeric'});
    $('.back').disabled=month<=monthOf(today());
    const tomorrowMonth=new Date(month.getFullYear(),month.getMonth()+1,1,12);
    $('.next').disabled=firstDay(tomorrowMonth)>dateAt(today(),180);
    const days=$('.days');
    days.replaceChildren();
    for(let i=0;i<(month.getDay()+6)%7;i++) days.append(make('span'));
    for(let d=month; d.getMonth()===month.getMonth(); d=dateAt(d,1)) {
      const b=make('button',d.getDate());
      b.dataset.date=ymd(d);
      b.setAttribute('aria-label',fmt(d,{dateStyle:'full'}));
      b.setAttribute('aria-pressed',+d===+selected);
      if(+d===+today()) b.setAttribute('aria-current','date');
      b.disabled=!slots(d).length;
      b.onclick=()=>{
        selected=d;
        time=null;
        days.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
        b.setAttribute('aria-pressed','true');
        renderDetails();
        if($('.times').getBoundingClientRect().top>innerHeight-90) scroll($('.choices'));
      };
      days.append(b);
    }
  }
  function renderDetails() {
    if(clinical) $('.doctor').textContent=data.doctors[data.services[service][2]][0];
    $('.date').textContent=fmt(selected,{weekday:'long',month:'long',day:'numeric'});
    $('.preview').hidden=true;
    const times=$('.times');
    times.replaceChildren();
    const options=slots(selected);
    if(!options.includes(time)) time=null;
    $('.cta').disabled=time===null;
    for(const minutes of options) {
      const b=make('button',labelTime(minutes));
      b.setAttribute('aria-pressed',time===minutes);
      b.onclick=()=>{
        time=minutes;
        times.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
        b.setAttribute('aria-pressed','true');
        $('.preview').hidden=true;
        $('.cta').disabled=false;
      };
      times.append(b);
    }
  }

  function preview() {
    if(!slots(selected).includes(time)) {
      selected=firstDay(today());month=monthOf(selected);time=null;
      drawMonth();renderDetails();return;
    }
    const box=$('.preview');
    box.replaceChildren(make('strong',types()[service]),make('p',desc()),
      make('p',fmt(selected,{dateStyle:'long'})+' · '+labelTime(time)),
      make('small',tr('Demo only. No reservation has been made.','Solo anteprima. Nessuna prenotazione effettuata.')));
    const save=make('button',tr('Save demo to calendar (.ics)','Salva la demo nel calendario (.ics)'),'save');
    save.onclick=download;
    box.append(save);
    box.hidden=false;
    box.scrollIntoView({block:'nearest'});
  }
  function download() {
    const start=startTime(selected,time);
    const stamp=d=>d.toISOString().replace(/[-:]|\.\d{3}/g,'');
    const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Nexa//Service demo//EN','BEGIN:VEVENT',
      'UID:'+crypto.randomUUID()+'@nexaorigin.com','DTSTAMP:'+stamp(new Date()),
      'DTSTART:'+stamp(start),'DTEND:'+stamp(new Date(+start+1800000)),
      'SUMMARY:Demo - '+brand+' - '+types()[service].replace(/[,;\\]/g,'\\$&'),
      'STATUS:TENTATIVE','END:VEVENT','END:VCALENDAR',''].join('\r\n');
    const a=make('a');
    a.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar;charset=utf-8'}));
    a.download=site+'-demo.ics';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  }
  host.choose=(idx,location)=>{
    document.querySelector('dialog[open]')?.close();
    service=Number(idx)||0;
    branch=Number(location)||0;
    $('#care').selectedIndex=service;
    if(clinical) $('#location').selectedIndex=branch;
    time=null;
    renderDetails();
    $('#title').focus({preventScroll:true});
    scroll(host);
  };
  mount();

  // Demonstration quotes are kept entirely separate from the Places response.
  function examples() {
    const quotes=clinical ? data.reviews : site==='atlas' ? [
      ['The team showed me my scan and explained which movements we would work on first.','Eva M.','Spine care'],
      ['I left with a clear plan for the next few weeks and a date to check my progress.','Leo R.','Sports medicine'],
      ['My therapist asked about the walks I missed and built our sessions around them.','Grace S.','Rehabilitation']
    ] : dental ? [
      ['I could see the scan on screen while the dentist explained each step.','Sofia L.','Digital scanning'],
      ['They made time for all my questions before we started the cleaning.','Noah T.','Preventive care'],
      ['We compared shades together. I liked being part of that decision.','Maya R.','Cosmetic dentistry']
    ] : [
      [tr('The first call helped us turn a rough idea into a brief that the whole team understood.','La prima chiamata ci ha aiutato a trasformare un’idea in un brief chiaro per tutti.'),'Luca B.',tr('Strategy','Strategia')],
      [tr('We tested the prototype on our phones before deciding how the new site should move.','Abbiamo provato il prototipo sui nostri telefoni prima di scegliere le animazioni del sito.'),'Elisa M.',tr('Web design','Design web')],
      [tr('The motion studies gave our identity a rhythm of its own, from the launch film to the site.','Gli studi sul movimento hanno dato ritmo alla nostra identità, dal film di lancio al sito.'),'Giulia T.',tr('Motion design','Animazione')]
    ];
    return quotes.map(([text,author,when])=>({text,author,when,rating:5}));
  }
  function link(parent,url,label) {
    if(!url) return;
    const a=make('a',label);
    a.href=url;
    if(a.protocol!=='https:' || !/(^|\.)(google\.com|googleusercontent\.com|googleapis\.com|goo\.gl|g\.page)$/.test(a.hostname)) return;
    a.target='_blank';
    a.rel='noopener noreferrer';
    parent.append(a);
    return a;
  }
  function reviewCard(item) {
    const card=make('article');
    const person=make('div',null,'person');
    if(item.photo) {
      const photo=make('img');
      photo.alt='';
      photo.referrerPolicy='no-referrer';
      photo.src=item.photo;
      photo.onerror=()=>photo.remove();
      person.append(photo);
    } else if(!item.link) {
      person.append(make('span',item.author?.[0],'avatar'));
    }
    const byline=make('div');
    if(!link(byline,item.profile,item.author)) byline.append(make('strong',item.author));
    const visit=item.visit?.month ? ' · '+item.visit.month+'/'+item.visit.year : '';
    byline.append(make('small',(item.when||'')+visit));
    person.append(byline);
    if(item.rating) {
      const stars=make('span','★'.repeat(Math.round(item.rating)),'stars');
      stars.setAttribute('aria-label',item.rating+' / 5');
      person.append(stars);
    }
    card.append(person);
    if(item.text) card.append(make('p',item.text));
    const links=make('div',null,'sources');
    link(links,item.link,tr('View on Google Maps','Apri su Google Maps'));
    link(links,item.report,tr('Report','Segnala'));
    if(links.childElementCount) card.append(links);
    return card;
  }

  let request;
  async function loadReviews() {
    request?.abort();
    const controller=new AbortController();
    request=controller;
    wall.innerHTML=sheet+`<section aria-labelledby="reviews-title">
      <div class="intro"><div><span class="label"></span><h2 id="reviews-title"></h2></div>
      <div class="navigation"><button aria-label="${tr('Previous review','Recensione precedente')}">${arrow(true)}</button><button aria-label="${tr('Next review','Recensione successiva')}">${arrow(false)}</button></div></div>
      <div class="reviews" aria-live="polite"></div>
      <div class="source"><small></small><div class="actions"></div></div>
    </section>`;
    const get=s=>wall.querySelector(s);
    get('h2').textContent=studio?tr('Client reviews','Recensioni dei clienti'):'Patient reviews';
    get('.navigation').hidden=true;
    const strip=get('.reviews'),note=get('.source small'),actions=get('.actions');
    note.textContent=tr('Loading reviews…','Caricamento recensioni…');
    let response;
    try {
      const res=await fetch('/api/demo-reviews?site='+site+'&lang='+tr('en','it'),{signal:controller.signal});
      if(!res.ok && res.status!==404) throw Error('Reviews unavailable');
      response=res.status===404 ? {mode:'demo'} : await res.json();
    } catch { response={mode:'unavailable'}; }
    if(controller.signal.aborted) return;
    const demo=response.mode==='demo';
    get('.label').textContent=demo?tr('Google reviews · Demo','Recensioni Google · Demo'):'Google Maps';
    let entries=[];
    if(demo) {
      entries=examples();
      note.textContent=tr('Sample reviews for this concept. These are not Google Maps reviews.','Recensioni di esempio. Non provengono da Google Maps.');
    } else if(response.mode==='unavailable') {
      note.textContent=tr('Google Maps reviews are unavailable right now.','Le recensioni di Google Maps non sono disponibili.');
      const retry=make('button',tr('Try again','Riprova'),'save');
      retry.onclick=loadReviews;
      actions.append(retry);
    } else {
      const {name,rating,total,links,attributions}=response;
      entries=response.reviews||[];
      if(response.mode==='links') note.textContent=tr('Read customer reviews on Google Maps.','Leggi le recensioni su Google Maps.');
      else {
        const summary=[name, rating?rating+' / 5':'',total+' '+tr('ratings','valutazioni')].filter(Boolean).join(' · ');
        get('.label').textContent='Google Maps · '+summary;
        note.textContent=entries.length ? tr('Google Maps · Sorted by relevance','Google Maps · In ordine di pertinenza') : tr('No written reviews yet.','Nessuna recensione scritta.');
        for(const source of attributions||[]) {
          if(!link(note,source.providerUri,source.provider)) note.append(' '+source.provider);
        }
        if(clinical && rating) {
          const badge=document.querySelector('#about .rating');
          badge.querySelector('strong').textContent=rating;
          badge.querySelector('small').textContent='Google Maps';
          badge.querySelector('.stars').setAttribute('aria-label',rating+' / 5');
          badge.querySelector('.stars').textContent='★'.repeat(Math.round(rating));
        }
      }
      link(actions,links?.reviewsUri||links?.placeUri,tr('Read on Google Maps ↗','Leggi su Google Maps ↗'));
      link(actions,links?.writeAReviewUri,tr('Write a review ↗','Scrivi una recensione ↗'));
    }
    let index=0;
    function show(step) {
      if(controller.signal.aborted) return;
      const columns=window.matchMedia('(max-width:760px)').matches ? 1 : 2;
      get('.navigation').hidden=entries.length<=columns;
      strip.replaceChildren();
      if(!entries.length) return;
      index=(index+step+entries.length)%entries.length;
      for(let i=0;i<Math.min(columns,entries.length);i++) strip.append(reviewCard(entries[(index+i)%entries.length]));
    }
    get('.navigation button').onclick=()=>show(-1);
    get('.navigation button:last-child').onclick=()=>show(1);
    window.matchMedia('(max-width:760px)').addEventListener('change',()=>show(0),{signal:controller.signal});
    show(0);
  }
  const observe=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting) return;
    observe.disconnect();
    loadReviews();
  },{rootMargin:'600px'});
  observe.observe(opinions);
  if(studio) new MutationObserver(()=>{
    mount();
    if(request) loadReviews();
  }).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
