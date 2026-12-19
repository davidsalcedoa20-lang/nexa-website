# Nexa

Página independiente en Next.js con producción audiovisual, desarrollo web y marketing digital. No requiere cuentas, claves ni conexión a una base de datos. Se probó con Node.js 24 y npm.

## Vista local

Desde la carpeta del proyecto, ejecuta `npm ci` para instalar las dependencias de una copia nueva. Después ejecuta `npm run dev -- --hostname 127.0.0.1 --port 3211` y abre [la página local](http://127.0.0.1:3211/). Para comprobar la compilación ejecuta `npm run build`.

## Producción

Vercel publica la portada de esta carpeta en [nexaorigin.com](https://www.nexaorigin.com/). La compilación definida en `../vercel.json` activa `NEXA_STATIC=1` y exporta la página a `out/`. El script `../scripts/assemble-public.mjs` agrega las páginas del Hub, las demos y los recursos compartidos. La función de configuración y las rutas MCP se gestionan desde la raíz. El antiguo `index.html` de la raíz queda fuera del directorio publicado.

## Composición

En [el reel de Moncy Yohannan](https://www.instagram.com/reel/DSkOkCVDOwg/) la portada combina un fondo negro, una luz lateral, un nombre de marca de gran tamaño y una esfera de partículas detrás del titular. La letra en cursiva marca el ritmo de las dos líneas. El recorrido de Nexa conserva esa composición y usa los accesos a dron, eventos y videos en el espacio de las cifras.

Entre los segundos 12 y 14 del reel, la esfera se desplaza a la izquierda y empieza a tomar otra forma. En Nexa, una misma nube de puntos acompaña todo el recorrido. Forma un dron, una cámara, un botón de reproducción y una onda de audio. En Desarrollo web se convierte en un símbolo de código. En Marketing digital se transforma en una gráfica y termina en la X de Nexa.

El desplazamiento controla cuánto se ha formado cada figura. Al detenerse, los puntos flotan en esa posición intermedia. Al subir, recorren el mismo camino en sentido inverso. Las tarjetas conservan sus transiciones y se pueden recorrer con las flechas o deslizando el dedo. Si está activada la preferencia de movimiento reducido, el desplazamiento sigue mostrando las figuras intermedias y se desactiva la flotación automática.

La sección Desarrollo web presenta sitios, tiendas en línea y aplicaciones móviles y de escritorio. El anillo 3D se inspira en [la galería circular del segundo reel](https://www.instagram.com/reel/DgXlXriykbn/). El anillo exterior y el interior giran en sentido horario y el central en sentido antihorario. Al pulsar «Ver portafolio» o una miniatura, las tres bandas se despliegan alrededor de la cámara. Las filas superior e inferior se mueven hacia la derecha y la central hacia la izquierda. Puedes pausar el giro, arrastrar con el dedo o el mouse, usar la rueda o las flechas y pulsar una imagen para ver la ficha. Al cerrar el portafolio, la cámara vuelve a la sección. Con movimiento reducido, la vista se abre directamente y el giro automático empieza en pausa. En dispositivos sin WebGL 2 se abre la cuadrícula.

El portafolio reúne siete sitios de Nexa en el orden de la selección original. Majesté Parfums abre el recorrido, seguido de Clarena, ATLAS, USTA, Orbit, PureSmile y AURELIA. Puedes buscar por sector, nombre o función. Las portadas se cargan desde el proyecto local. «Abrir sitio» lleva a la versión de Sites en una pestaña nueva y requiere una cuenta de ChatGPT con acceso. Los permisos de los sitios se gestionan en Sites.

## Agregar plantillas

1. Guarda la captura de portada en `public/catalogo/` en formato WebP, preferiblemente a 1200 × 750 píxeles. Actualiza la captura si cambia la portada.
2. Agrega un objeto a `projects` en `app/content.js`. Usa un nombre de archivo único sin extensión en `image` y completa `name`, `type`, `feature`, `text` y `url`. Usa `restricted: true` si el sitio requiere acceso con ChatGPT.
3. Abre «Ver portafolio» y comprueba la búsqueda, la ficha y el destino de «Abrir sitio». El orden de los objetos define el orden del catálogo. «Ver portafolio» comienza en la primera plantilla. La vista previa carga hasta 16 imágenes. Dentro de la sala, los paneles que quedan detrás de la cámara se reutilizan para que todas las propuestas se puedan recorrer. La cuadrícula y la búsqueda incluyen el catálogo completo.

## Contenidos

- `app/content.js` contiene los textos, el orden de los conceptos y el enlace de consulta por WhatsApp.
- `public/catalogo/` almacena las propuestas visuales. Cada campo `image` en `projects` corresponde al nombre de un archivo WebP sin la extensión.
- `app/page.js` controla la navegación, las fichas y los datos visibles del pie.
- `app/journey.js` calcula las posiciones y el avance según el desplazamiento y las dimensiones de las secciones.
- `app/portal.js` construye el anillo y la sala en la misma escena tridimensional. `app/tour.js` controla la cámara, el giro y los gestos. `app/catalog.js` contiene la búsqueda, los controles y la cuadrícula. Sus estilos están en `app/catalog.css`.
- `app/shapes.js` asocia los puntos cercanos entre figuras. `app/particles.js` dibuja la trayectoria en un único lienzo con WebGL o Canvas 2D.
- Los estilos se encuentran en `app/styles.css` y `app/responsive.css`.

El botón de contacto prepara un mensaje que el visitante debe enviar desde WhatsApp. La sección de marketing describe los servicios de Nexa. El sitio no instala píxeles de seguimiento ni inicia campañas.
