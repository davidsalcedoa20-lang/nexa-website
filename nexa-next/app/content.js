export const services = [
  {
    title: 'Pilotaje de dron',
    intro: 'Mostramos la escala de un lugar, desde una panorámica del entorno hasta un recorrido que termina en la puerta.',
    items: ['Fotografía aérea', 'Recorridos de propiedades', 'Seguimiento de obra'],
    detail: 'Planeamos la ruta de vuelo según la ubicación, la luz y los permisos necesarios. Seleccionamos y editamos las tomas para presentar tu espacio en redes, en la web o en una sala de ventas.',
  },
  {
    title: 'Cubrimiento de eventos',
    intro: 'Seguimos el ritmo del evento para capturar las intervenciones, las reacciones del público y lo que ocurre detrás del escenario.',
    items: ['Fotografía y video', 'Entrevistas', 'Resumen del evento'],
    detail: 'Coordinamos la cobertura con tu agenda y definimos qué momentos deben quedar registrados. Preparamos un video resumen y cortes breves para compartir los momentos clave con tu audiencia.',
  },
  {
    title: 'Videos de marca',
    intro: 'Convertimos lo que hace único a tu negocio en una historia con guion, dirección, sonido e imagen propios.',
    items: ['Comerciales de producto', 'Videos corporativos', 'Reels para redes'],
    detail: 'Trabajamos contigo en el concepto, el guion y el plan de rodaje. Dirigimos la grabación y adaptamos cada pieza a su canal, desde una presentación horizontal hasta un anuncio vertical.',
  },
  {
    title: 'Posproducción',
    intro: 'Damos forma al material grabado con montaje, color y sonido para que cada escena tenga el ritmo adecuado.',
    items: ['Edición y color', 'Diseño sonoro', 'Animación y subtítulos'],
    detail: 'Revisamos el material, armamos un primer corte y afinamos la mezcla, los gráficos y la corrección de color. Entregamos las versiones finales en los formatos y duraciones que necesitas.',
  },
];

export const projects = [
  {
    name: 'Majesté Parfums', image: 'majeste', type: 'Perfumería', feature: 'Colección interactiva',
    text: 'Cinco fragancias de The Night Collection se presentan en vitrinas iluminadas. Selecciona un frasco para descubrir su perfume.',
  },
  {
    name: 'Clarena', image: 'clarena', type: 'Centro médico', feature: 'Citas y especialistas',
    text: 'Recorre la clínica, conoce al equipo médico y explora los servicios antes de reservar una cita.',
  },
  {
    name: 'ATLAS', image: 'atlas', type: 'Ortopedia', feature: 'Anatomía 3D',
    text: 'Una columna vertebral en 3D acompaña el recorrido por el instituto de ortopedia, sus especialistas y su tecnología.',
  },
  {
    name: 'USTA', image: 'usta', type: 'Agencia creativa', feature: 'Partículas 3D',
    text: 'Un cohete formado por partículas en movimiento abre la presentación de los proyectos de esta agencia digital.',
  },
  {
    name: 'Orbit', image: 'orbit', type: 'Portafolio', feature: 'Galería 360°',
    text: 'Gira el anillo de proyectos digitales para explorar el portafolio en 3D o cambia al índice para buscar un proyecto.',
  },
  {
    name: 'PureSmile', image: 'puresmile', type: 'Odontología', feature: 'Tratamientos y citas',
    text: 'Un modelo de un diente muestra su anatomía e introduce los tratamientos, la tecnología y la reserva de citas del estudio dental.',
  },
  {
    name: 'AURELIA', image: 'aurelia', type: 'Óptica', feature: 'Montaje interactivo',
    text: 'Descubre cómo se ensamblan las gafas de carey y metal, desde las primeras piezas hasta la montura dentro del estuche.',
  },
  {
    name: 'Dra. Erika Cárdenas', image: 'erika-cardenas', type: 'Odontología estética', feature: 'Partículas 3D',
    text: 'Las partículas doradas reaccionan al cursor y se transforman en dientes, carillas y sonrisas. Conoce a la Dra. Erika Cárdenas, explora sus tratamientos y solicita una cita en Cúcuta o Pamplona.',
  },
  {
    name: 'JAA AutoNation', image: 'jaa-autonation', type: 'Concesionario de carros usados', feature: 'Recorrido 3D',
    text: 'Gira el auto 360°, abre la puerta y entra a la cabina. Explora los vehículos usados en Orlando, compara precios y millas, y consulta la disponibilidad por WhatsApp.',
  },
].map(project => ({ ...project, url: '/demos/' + project.image + '/' }));

export const marketing = [
  ['Campañas en Meta Ads', 'Elegimos el objetivo, el público y el presupuesto de tus anuncios en Facebook e Instagram. Probamos versiones de cada pieza para identificar cuál genera más consultas o ventas.'],
  ['Contenido para redes', 'Planeamos el calendario de publicaciones y producimos reels, historias y carruseles con un mensaje propio para cada audiencia.'],
  ['Medición y optimización', 'Configuramos los eventos de conversión y revisamos el costo por resultado. Con esos datos ajustamos los anuncios, la segmentación y la inversión.'],
];

const whatsapp = 'https://wa.me/573132932194?text=';

export function contact(topic) {
  return whatsapp + encodeURIComponent('Hola, Nexa. Quiero hablar sobre ' + topic + '.');
}

export function demoContact({ name, url }) {
  return whatsapp + encodeURIComponent(
    'Hola, Nexa. Quiero una página como esta (' + name + '). ¿Me pueden cotizar el desarrollo?\nhttps://www.nexaorigin.com' + url
  );
}
