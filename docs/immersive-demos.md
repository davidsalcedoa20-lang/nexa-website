# Demos inmersivas para clientes

Primera plantilla: concesionario. Las futuras plantillas de joyería y calzado todavía no están implementadas.

- Plantilla pública: `/demos/concesionario/`.
- Editor del Hub: `/admin/demos.html`, con la sesión habitual de un propietario o administrador activo.
- Presentación personalizada: `/demos/concesionario/?demo=<slug>`.

El editor permite crear presentaciones independientes por cliente y ajustar su logo, color principal, fondo oscuro, textos, datos del vehículo, WhatsApp, dirección y horario. La estructura, las cámaras y el modelo permanecen preparados. Cada presentación se guarda inicialmente como borrador; activar el enlace permite consultarla sin sesión. Desactivarlo retira el acceso público. La edición y eliminación se limitan al creador activo mediante RLS. Los enlaces activos son públicos, no enlaces confidenciales ni protegidos por contraseña.

La tabla `public.immersive_demos` está definida en la migración `20261209162636_immersive_client_demos.sql`. Los cambios usan control de versión para evitar sobrescribir otra ventana. No requiere claves privadas en el navegador ni cambios en tablas existentes.

El logo se decodifica y se convierte en WebP de hasta 512 px antes de guardarse; únicamente se aceptan imágenes PNG/JPG/WebP. El contenido editable se normaliza mediante una lista de campos permitidos y se inserta con `textContent`. Los mensajes de vista previa solo se aceptan desde el padre y el mismo origen.

## Modelo y experiencia

Modelo original aportado por el usuario: `GLB/Meshy_AI_Secret_20261204_texture.glb` (110.324.880 bytes, aproximadamente 2,8 millones de triángulos). Se conserva fuera del checkout, sin modificaciones.

Copia web: `demos/concesionario/assets/coupe.glb`, 6.857.244 bytes y 169.368 triángulos. Preparada con glTF Transform 4.5.1, simplificación 0,06/error 0,001 y texturas WebP de hasta 2048 px. No necesita decodificadores externos. Conserva las características geométricas y de textura de la fuente; no incluye una reconstrucción del interior.

El recorrido cambia de cámara con el desplazamiento; incluye vistas de carrocería/rines, giro manual, zoom, giro automático opcional y acabados de referencia. Los acabados son una simulación visual, no un inventario real. El formulario prepara una solicitud de cita en WhatsApp; el visitante debe enviarla y confirmar con el asesor. No crea reservas ni envía mensajes automáticamente.

Incluye cartel WebP si WebGL o el modelo fallan, reintento, recuperación del contexto gráfico y soporte para movimiento reducido. Three.js y sus utilidades están alojados en el proyecto, con su licencia en `js/vendor/three-r187/`.

## Validación de esta entrega

Se verificaron con Chrome automatizado pantallas de 1440 y 390 px, cámaras por sección, controles, colores, formulario de WhatsApp sin enviar mensajes, movimiento reducido, pérdida/restauración del contexto y respaldo si falla el GLB.

El editor se probó con autenticación y REST simulados: creación, guardado, reapertura, logo, colores efectivos de botones, dimensiones de la vista previa, publicación, desactivación, conflicto de versiones, eliminación y diseño móvil. Las políticas reales se probaron por separado en Supabase dentro de una transacción revertida: creador, visitante anónimo, otra cuenta, borradores y campos protegidos. No se utilizó una sesión real de usuario en la interfaz del editor ni se probaron dispositivos físicos.
