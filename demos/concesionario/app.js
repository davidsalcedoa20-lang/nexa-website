import {DEMO_DEFAULTS,applyDemoConfig,normalizeDemoConfig} from '../shared/demo-config.js';
import {createShowroom} from './showroom.js';

let config=applyDemoConfig(DEMO_DEFAULTS),showroom;
const params=new URLSearchParams(location.search),slug=params.get('demo');
if(slug)document.body.classList.add('config-loading');
const notice=document.querySelector('#demo-notice');
function showNotice(text){notice.textContent=text;notice.hidden=false;}
function unavailable(text){document.body.classList.remove('config-loading');document.body.classList.add('demo-unavailable');showNotice(text);document.querySelector('main').inert=true;document.querySelector('#whatsapp-link').hidden=true;}
function refreshContact(){
  const link=document.querySelector('#whatsapp-link');const message=`Hola, ${config.brand}. Quiero más información sobre ${config.modelName}.`;
  if(config.whatsapp.length>=8){link.href=`https://wa.me/${config.whatsapp}?text=${encodeURIComponent(message)}`;link.target='_blank';link.rel='noopener noreferrer';link.hidden=false;}else link.hidden=true;
}
function update(next){config=applyDemoConfig(next);refreshContact();}
refreshContact();
if(params.get('editor')==='1'&&parent!==window){
  window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==parent||event.data?.type!=='nexa:demo-preview')return;update(event.data.config);});
  parent.postMessage({type:'nexa:demo-ready'},location.origin);
}
async function loadSavedDemo(){
  if(!slug)return;
  if(!/^[a-z0-9][a-z0-9-]{2,69}$/.test(slug)){unavailable('Este enlace de presentación no es válido.');return;}
  try{
    const {loadPublicDemo}=await import('../../js/services/immersiveDemoService.js');
    const demo=await loadPublicDemo(slug);
    if(!demo){unavailable('Esta presentación no está publicada o el enlace ya no está disponible.');return;}
    update(demo.config);document.body.classList.remove('config-loading');
  }catch{unavailable('No se pudo cargar la presentación personalizada. Intenta recargar la página.');}
}
const feedback=document.querySelector('#contact-feedback');
const dateField=document.querySelector('[name="date"]');
const now=new Date();dateField.min=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
document.querySelector('#contact-form').addEventListener('submit',event=>{
  event.preventDefault();const form=event.currentTarget;if(!form.reportValidity())return;
  if(config.whatsapp.length<8){feedback.textContent='Por favor, consulta los datos de contacto del concesionario.';return;}
  const data=new FormData(form),phone=String(data.get('phone')).replace(/\D/g,'');
  if(phone.length<8||phone.length>15){feedback.textContent='Escribe un número de WhatsApp válido con código de país.';return;}
  if(String(data.get('date'))<dateField.min){feedback.textContent='Elige una fecha de hoy en adelante.';return;}
  const message=`Hola, ${config.brand}. Soy ${data.get('name')}. Quisiera agendar una visita para conocer ${config.modelName} el ${data.get('date')}. Mi WhatsApp es ${phone}. ¿Podemos confirmar disponibilidad?`;
  const url=`https://wa.me/${config.whatsapp}?text=${encodeURIComponent(message)}`;
  const opened=window.open(url,'_blank','noopener,noreferrer');
  feedback.textContent='Confirma tu cita con el asesor en WhatsApp. La solicitud no es una reserva automática.';
  if(!opened){const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=' Abrir WhatsApp ↗';feedback.append(link);}
});
const chapters=[...document.querySelectorAll('section[data-chapter]')];
const nav=[...document.querySelectorAll('.site-header nav a')];
const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting)nav.forEach(a=>a.classList.toggle('active',a.hash===`#${entry.target.id}`));},{rootMargin:'-30% 0px -50% 0px'});chapters.forEach(el=>observer.observe(el));
const indicator=document.querySelector('#load-indicator');const retry=document.querySelector('#retry-load');
async function boot(){
  retry.hidden=true;document.querySelector('#showroom').dataset.state='loading';
  try{showroom=await createShowroom({onProgress:value=>document.querySelector('#load-percent').textContent=`${value}%`,onError:fail});document.dispatchEvent(new CustomEvent('demo:config',{detail:config}));}
  catch(error){fail(error);}
}
function fail(error){console.warn('[Nexa demo] Vista de respaldo:',error.message);document.querySelector('#showroom').dataset.state='error';document.querySelector('#load-percent').textContent='Vista previa';retry.hidden=false;indicator.style.opacity='1';}
retry.addEventListener('click',()=>{showroom?.dispose();boot();});
loadSavedDemo();boot();
export function captureVehiclePoster(){return showroom?.capture();}
