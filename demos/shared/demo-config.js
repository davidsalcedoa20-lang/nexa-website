export const DEMO_DEFAULTS = Object.freeze({
  brand: 'VÉRTICE AUTO', logo: '', primary: '#365ef5', background: '#090c13',
  heroTitle: 'El camino empieza\ncon confianza.',
  heroDescription: 'Vehículos seleccionados. Asesoría honesta. Un equipo que te acompaña en cada decisión.',
  modelName: 'nuestros vehículos', modelSubtitle: 'Elige con tranquilidad. Conduce con confianza.',
  detailsTitle: 'Todo empieza\nal volante.', detailsDescription: 'Imagina tu próximo trayecto. Nosotros te ayudamos a encontrar el vehículo que encaja con tu vida, con información clara y atención personal.',
  exploreTitle: 'La diferencia\nestá en el respaldo.', exploreDescription: 'Profesionalismo para orientarte. Transparencia para decidir. Garantía con condiciones claras y por escrito para que sepas qué estás eligiendo.',
  contactTitle: 'Tu próximo paso.\nBien acompañado.', contactDescription: 'Ven, conoce los vehículos y resuelve tus preguntas con un asesor. La mejor decisión empieza con una buena conversación.',
  whatsapp: '573132932194', address: 'Visítanos con cita previa', city: 'Colombia', hours: 'Lunes a sábado · Atención con cita',
  spec1Label: 'Selección', spec1Value: 'Cuidada', spec2Label: 'Atención', spec2Value: 'Personalizada',
  spec3Label: 'Garantía', spec3Value: 'Por escrito', spec4Label: 'Proceso', spec4Value: 'Transparente'
});

export const DEMO_FIELDS = Object.freeze([
  ['brand','Nombre del concesionario',60], ['heroTitle','Título de portada',120],
  ['heroDescription','Descripción de portada',260], ['modelName','Nombre del vehículo',80],
  ['modelSubtitle','Presentación del vehículo',140], ['detailsTitle','Título de detalles',100],
  ['detailsDescription','Descripción de detalles',260], ['exploreTitle','Título de exploración',100],
  ['exploreDescription','Descripción de exploración',260], ['contactTitle','Título de contacto',100],
  ['contactDescription','Descripción de contacto',260], ['whatsapp','WhatsApp con código de país',18],
  ['address','Dirección',160], ['city','Ciudad',70], ['hours','Horario',140],
  ['spec1Label','Dato 1 · título',45], ['spec1Value','Dato 1 · valor',80],
  ['spec2Label','Dato 2 · título',45], ['spec2Value','Dato 2 · valor',80],
  ['spec3Label','Dato 3 · título',45], ['spec3Value','Dato 3 · valor',80],
  ['spec4Label','Dato 4 · título',45], ['spec4Value','Dato 4 · valor',80]
]);
const COLOR = /^#[0-9a-f]{6}$/i;
const LOGO = /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/;
export function normalizeDemoConfig(input = {}) {
  const result = {...DEMO_DEFAULTS};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return result;
  for (const [key,,max] of DEMO_FIELDS) if(typeof input[key] === 'string') result[key] = input[key].trim().slice(0,max);
  for(const key of ['primary','background']) if(COLOR.test(input[key]||'')) result[key]=input[key];
  const background=result.background.slice(1).match(/../g).map(x=>parseInt(x,16)),peak=Math.max(...background);
  if(peak>85)result.background='#'+background.map(x=>Math.round(x*85/peak).toString(16).padStart(2,'0')).join('');
  if(typeof input.logo==='string' && input.logo.length<350000 && (input.logo===''||LOGO.test(input.logo)))result.logo=input.logo;
  result.brand = result.brand || DEMO_DEFAULTS.brand;
  result.whatsapp = result.whatsapp.replace(/\D/g,'').slice(0,15);
  return result;
}
export function primaryInk(hex) {
  const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#080c12':'#ffffff';
}
export function applyDemoConfig(input, root=document) {
  const config=normalizeDemoConfig(input);
  root.documentElement.style.setProperty('--accent',config.primary);
  root.documentElement.style.setProperty('--accent-ink',primaryInk(config.primary));
  root.documentElement.style.setProperty('--page-background',config.background);
  root.querySelectorAll('[data-copy]').forEach(el=>{const key=el.dataset.copy;if(key in config)el.textContent=config[key];});
  root.querySelectorAll('[data-brand-logo]').forEach(el=>{el.hidden=!config.logo;if(config.logo)el.src=config.logo;else el.removeAttribute('src');});
  root.querySelectorAll('[data-brand-mark]').forEach(el=>el.toggleAttribute('hidden',!!config.logo));
  root.title = `${config.brand} · Experiencia automotriz`;
  root.dispatchEvent(new CustomEvent('demo:config',{detail:config}));
  return config;
}
