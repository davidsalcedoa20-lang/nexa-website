# Nexa

Página independiente en Next.js con desarrollo web, marketing digital y producción audiovisual. No requiere cuentas, claves ni conexión a una base de datos. Se probó con Node.js 24 y npm.

## Vista local

Desde la carpeta del proyecto, ejecuta `npm ci` para instalar las dependencias de una copia nueva. Después ejecuta `npm run dev -- --hostname 127.0.0.1 --port 3211` y abre [la página local](http://127.0.0.1:3211/). Para comprobar la compilación ejecuta `npm run build`.

## Producción

Vercel publica la portada de esta carpeta en [nexaorigin.com](https://www.nexaorigin.com/). La compilación definida en `../vercel.json` activa `NEXA_STATIC=1` y exporta la página a `out/`. El script `../scripts/assemble-public.mjs` agrega las páginas del Hub, las demos y los recursos compartidos. La función de configuración y las rutas MCP se gestionan desde la raíz. El antiguo `index.html` de la raíz queda fuera del directorio publicado.

## Composición

En [el reel de Moncy Yohannan](https://www.instagram.com/reel/DSkOkCVDOwg/) la portada combina un fondo negro, una luz lateral, un nombre de marca de gran tamaño y una esfera de partículas detrás del titular. La portada de Nexa conserva esa composición y ofrece accesos directos a dron, eventos y videos de marca.

La portada abre con «Creamos historias que mueven marcas». Al bajar o pulsar «Ver servicios», la esfera se transforma en el símbolo de código del anillo de Desarrollo web. Luego las partículas forman una gráfica en Marketing digital. En Audiovisual aparecen el dron, la cámara, el botón de reproducción y la onda de audio. La onda se transforma en un proyector y luego en la X de Nexa junto al contacto.

El desplazamiento controla cuánto se ha formado cada figura. Al detenerse, los puntos flotan en esa posición intermedia. Al subir, recorren el mismo camino en sentido inverso. Las tarjetas conservan sus transiciones y se pueden recorrer con las flechas o deslizando el dedo. Si está activada la preferencia de movimiento reducido, el desplazamiento sigue mostrando las figuras intermedias y se desactiva la flotación automática.

La sección Desarrollo web presenta sitios, tiendas en línea y aplicaciones móviles y de escritorio. El anillo 3D se inspira en [la galería circular del segundo reel](https://www.instagram.com/reel/DgXlXriykbn/). El anillo exterior y el interior giran en sentido horario y el central en sentido antihorario. Al pulsar «Ver portafolio» o una miniatura, las tres bandas se despliegan alrededor de la cámara. Las filas superior e inferior se mueven hacia la derecha y la central hacia la izquierda. Puedes pausar el giro, arrastrar con el dedo o el mouse, usar la rueda o las flechas y pulsar una imagen para ver la ficha. Al cerrar el portafolio, la cámara vuelve a la sección. Con movimiento reducido, la vista se abre directamente y el giro automático empieza en pausa.

El selector «3D / Índice» conserva el filtro y la selección al cambiar de vista. El [Índice de Orbit](https://www.nexaorigin.com/demos/orbit/) inspira la distribución de las portadas, con tres columnas en computador, dos en tableta y una en celular. En dispositivos sin WebGL 2 se abre directamente el Índice.

El portafolio incluye Majesté Parfums, Clarena, ATLAS, USTA, Orbit, PureSmile, AURELIA y la [Dra. Erika Cárdenas](https://www.nexaorigin.com/demos/erika-cardenas/). «Ver demo» abre cada sitio en una pestaña nueva, bajo `/demos/<plantilla>/`. El visitante puede consultar a Nexa por WhatsApp con el nombre y el enlace de la plantilla. Las demos públicas funcionan independientemente de los proyectos originales.

## Portafolio audiovisual

El [proyector de partículas](https://www.nexaorigin.com/#portafolio-audiovisual) aparece después de Posproducción. Se abre con «Videos de marca». Para cambiar de pieza, elige una miniatura, desliza sobre la pantalla o usa las flechas izquierda y derecha con el foco en la galería. Pulsa la pantalla o «Ver video» para reproducir el clip en su formato original. Al cerrar el reproductor se detiene el video y se conserva la selección.

La nube de la portada forma los dos carretes, la carcasa y la lente. La posición de la lente y la pantalla determinan el ángulo del haz. El navegador usa Canvas 2D cuando WebGL 2 no está disponible. Con movimiento reducido, los carretes y el polvo de luz quedan quietos.

Las cuatro piezas son fragmentos de 16 segundos de Nexa. Para reemplazar una, actualiza su MP4 y WebP en `public/libro/`. La lista `projects` en `app/portafolio.js` define el nombre base en `id`, el título en `name` y el formato vertical con `portrait: true`. Las reglas de `app/proyector.css` ajustan el encuadre de cada portada.

## Agregar plantillas

1. Guarda la captura de portada en `public/catalogo/` en formato WebP, preferiblemente a 1200 × 750 píxeles. Actualiza la captura si cambia la portada.
2. Agrega un objeto a `projects` en `app/content.js`. Completa `name`, `type`, `feature` y `text`. El campo `image` identifica el archivo sin extensión y la carpeta de la demo. El orden de los objetos define el orden de la sala y del Índice.
3. Exporta la versión estática a una carpeta privada fuera del repositorio. Revisa el código y los recursos de la demo antes de publicarla. Comprueba los formularios, las conexiones externas y los enlaces de contacto. Usa datos de ejemplo.
4. Ejecuta la importación y comprueba la búsqueda, la ficha, «Ver demo» y el mensaje de WhatsApp en una ventana privada.

## Agenda y reseñas de las plantillas de servicios

La página de la Dra. Erika Cárdenas conserva su propio calendario y los enlaces a Google Maps de ambas sedes. «Consultar por WhatsApp» prepara la solicitud para el consultorio elegido. El visitante decide si la envía y la sede confirma la disponibilidad. «Quiero una página como esta» dirige las cotizaciones a Nexa.

Clarena, ATLAS, PureSmile y USTA incluyen una agenda al final de cada demo. El botón de reserva conserva el servicio o el especialista. El calendario ofrece horas de ejemplo durante los próximos 180 días, según la hora local del visitante. El archivo ICS crea un recordatorio tentativo de 30 minutos. La demo no guarda datos personales, envía solicitudes ni confirma citas.

Las opiniones de ejemplo se identifican en pantalla. Para usar un negocio real, configura cada plantilla por separado en Vercel. Sustituye `<SITIO>` por `CLARENA`, `ATLAS`, `PURESMILE` o `USTA`.

- Para enlazar la ficha sin descargar opiniones, configura `DEMO_<SITIO>_MAPS_URL` y, opcionalmente, `DEMO_<SITIO>_REVIEW_URL` con los enlaces oficiales de la ficha y del formulario de reseña.
- Para mostrar opiniones dentro de la página, configura `DEMO_<SITIO>_PLACE_ID` y la variable de servidor `DEMO_GOOGLE_PLACES_KEY`. Usa una clave restringida a Places API (New), con cuotas y facturación revisadas. Nunca incluyas la clave en HTML o JavaScript público. La función `api/demo-reviews.js` consulta [Place Details](https://developers.google.com/maps/documentation/places/web-service/place-details) cuando el visitante se acerca a la sección. Las reseñas se muestran con la autoría, enlaces y orden de Google Maps.
- Despliega los cambios y verifica `/api/demo-reviews?site=atlas&lang=en` para la plantilla seleccionada. El campo `mode` indica `demo`, `links`, `live` o `unavailable`. Si la consulta falla con una ficha configurada, se muestran sus enlaces o un botón de reintento.

El despliegue de Nexa incluye la función de servidor. En una exportación exclusivamente estática, publica también la carpeta `api` con un servidor compatible para conectar Google. El calendario y las opiniones de ejemplo funcionan en el alojamiento estático.

## Actualizar una demo

Desde `nexa-next`, ejecuta `node scripts/sync-demos.mjs <carpeta-de-exportaciones> majeste` con la nueva versión. El script busca `majeste/dist` o `majeste/.sites-checkout/dist`, copia los archivos públicos a `public/demos/majeste` e incorpora el enlace de contacto. Omite el último argumento para procesar todo el catálogo. El estilo compartido está en `public/demos/nexa.css`.

Revisa los cambios, actualiza la portada si corresponde y vuelve a desplegar Nexa. Los cambios del proyecto privado se importan de forma explícita. La publicación de Nexa utiliza las copias ya incluidas en el repositorio.

## Contenidos

- `app/content.js` contiene los textos, el orden de los conceptos y el enlace de consulta por WhatsApp.
- `public/catalogo/` almacena las propuestas visuales. Cada campo `image` en `projects` corresponde al nombre de un archivo WebP sin la extensión.
- `app/page.js` controla la navegación, las fichas y los datos visibles del pie.
- `app/journey.js` calcula las posiciones y el avance según el desplazamiento y las dimensiones de las secciones.
- `app/portal.js` construye el anillo y la sala en la misma escena tridimensional. `app/tour.js` controla la cámara, el giro y los gestos. `app/catalog.js` contiene la búsqueda, los controles y el Índice. Sus estilos están en `app/catalog.css`.
- `app/shapes.js` asocia los puntos cercanos entre figuras. `app/particles.js` dibuja la trayectoria en un único lienzo con WebGL o Canvas 2D.
- Los estilos se encuentran en `app/styles.css` y `app/responsive.css`.

El botón de contacto prepara un mensaje que el visitante debe enviar desde WhatsApp. La sección de marketing describe los servicios de Nexa. El sitio no instala píxeles de seguimiento ni inicia campañas.
