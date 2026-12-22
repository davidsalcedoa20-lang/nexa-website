# Nexa

Página independiente en Next.js con desarrollo web, marketing digital y producción audiovisual. No requiere cuentas, claves ni conexión a una base de datos. Se probó con Node.js 24 y npm.

## Vista local

Desde la carpeta del proyecto, ejecuta `npm ci` para instalar las dependencias de una copia nueva. Después ejecuta `npm run dev -- --hostname 127.0.0.1 --port 3211` y abre [la página local](http://127.0.0.1:3211/). Para comprobar la compilación ejecuta `npm run build`.

## Producción

Vercel publica la portada de esta carpeta en [nexaorigin.com](https://www.nexaorigin.com/). La compilación definida en `../vercel.json` activa `NEXA_STATIC=1` y exporta la página a `out/`. El script `../scripts/assemble-public.mjs` agrega las páginas del Hub, las demos y los recursos compartidos. La función de configuración y las rutas MCP se gestionan desde la raíz. El antiguo `index.html` de la raíz queda fuera del directorio publicado.

## Composición

En [el reel de Moncy Yohannan](https://www.instagram.com/reel/DSkOkCVDOwg/) la portada combina un fondo negro, una luz lateral, un nombre de marca de gran tamaño y una esfera de partículas detrás del titular. La letra en cursiva marca el ritmo de las dos líneas. La introducción de Audiovisual conserva esa composición y usa los accesos a dron, eventos y videos en el espacio de las cifras.

La página abre con Desarrollo web. Las partículas forman el símbolo de código en el centro del anillo y se transforman en una gráfica para Marketing digital. En Audiovisual, la nube se vuelve una esfera, un dron, una cámara, un botón de reproducción y una onda de audio. Después del libro aparece la X de Nexa junto al contacto.

El desplazamiento controla cuánto se ha formado cada figura. Al detenerse, los puntos flotan en esa posición intermedia. Al subir, recorren el mismo camino en sentido inverso. Las tarjetas conservan sus transiciones y se pueden recorrer con las flechas o deslizando el dedo. Si está activada la preferencia de movimiento reducido, el desplazamiento sigue mostrando las figuras intermedias y se desactiva la flotación automática.

La sección Desarrollo web presenta sitios, tiendas en línea y aplicaciones móviles y de escritorio. El anillo 3D se inspira en [la galería circular del segundo reel](https://www.instagram.com/reel/DgXlXriykbn/). El anillo exterior y el interior giran en sentido horario y el central en sentido antihorario. Al pulsar «Ver portafolio» o una miniatura, las tres bandas se despliegan alrededor de la cámara. Las filas superior e inferior se mueven hacia la derecha y la central hacia la izquierda. Puedes pausar el giro, arrastrar con el dedo o el mouse, usar la rueda o las flechas y pulsar una imagen para ver la ficha. Al cerrar el portafolio, la cámara vuelve a la sección. Con movimiento reducido, la vista se abre directamente y el giro automático empieza en pausa.

El selector «3D / Índice» conserva el filtro y la selección al cambiar de vista. El [Índice de Orbit](https://www.nexaorigin.com/demos/orbit/) inspira la distribución de las portadas, con tres columnas en computador, dos en tableta y una en celular. En dispositivos sin WebGL 2 se abre directamente el Índice.

El portafolio incluye Majesté Parfums, Clarena, ATLAS, USTA, Orbit, PureSmile y AURELIA. «Ver demo» abre cada sitio en una pestaña nueva, bajo `/demos/<plantilla>/`. El visitante puede consultar a Nexa por WhatsApp con el nombre y el enlace de la plantilla. Las demos públicas funcionan independientemente de los proyectos originales.

## Portafolio audiovisual

Después de Posproducción, el [libro de proyectos](https://www.nexaorigin.com/#portafolio-audiovisual) muestra dos páginas en escritorio y una en celular vertical. Se abre al entrar en pantalla. Puedes pasar las hojas arrastrando, deslizando el dedo o usando las flechas en pantalla y del teclado. Con movimiento reducido aparece abierto y cambia de página sin animación.

La hoja se curva desde la esquina que tomas. Un arrastre corto y lento la devuelve a su lugar. La portada es más rígida que las páginas interiores. El navegador carga la vista 3D al acercarse al libro y usa una animación CSS si WebGL 2 no está disponible.

El diseño Sala de cine alterna afiches con detalles azules y fucsias. Pulsa el afiche o «Ver video» para reproducir la pieza en su formato original. Al cerrar el reproductor se detiene la reproducción y se conserva la página actual. Las cuatro piezas iniciales son fragmentos de 16 segundos de material de Nexa.

Los campos opcionales `focus`, `focusY` y `zoom` de cada proyecto ajustan solo el encuadre del afiche. Usa valores de 0 a 1 para los puntos de interés horizontal y vertical y un aumento de 1 o más para el zoom.

Para cambiar o agregar una pieza, guarda el video MP4 y la portada WebP en `public/libro/` con el mismo nombre base. En `app/libro.js` actualiza la lista `projects` con ese nombre en `id`, el título en `name`, la descripción en `text` y la duración en `seconds`. El orden de la lista define el de las páginas. El componente `app/portafolio.js` conecta el libro con React y `app/libro.css` controla el diseño.

## Agregar plantillas

1. Guarda la captura de portada en `public/catalogo/` en formato WebP, preferiblemente a 1200 × 750 píxeles. Actualiza la captura si cambia la portada.
2. Agrega un objeto a `projects` en `app/content.js`. Completa `name`, `type`, `feature` y `text`. El campo `image` identifica el archivo sin extensión y la carpeta de la demo. El orden de los objetos define el orden de la sala y del Índice.
3. Exporta la versión estática a una carpeta privada fuera del repositorio. Revisa el código y los recursos de la demo antes de publicarla. Comprueba los formularios, las conexiones externas y los enlaces de contacto. Usa datos de ejemplo.
4. Ejecuta la importación y comprueba la búsqueda, la ficha, «Ver demo» y el mensaje de WhatsApp en una ventana privada.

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
