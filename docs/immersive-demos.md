# Presentaciones inmersivas para clientes

## Diseño actual: concesionario fotográfico

- Plantilla pública: `/demos/concesionario/`.
- Editor: `/admin/demos.html`, usando la sesión habitual del Hub.
- Presentación por cliente: `/demos/concesionario/?demo=<slug>`.

El recorrido actual utiliza cuatro imágenes a pantalla completa: exterior, tablero, acabados del interior y sala de exhibición. Las fotografías se aproximan y se funden con el desplazamiento para acompañar cuatro mensajes: bienvenida, asesoría, garantía/transparencia y visita. La página no solicita modelos GLB, Three.js ni WebGL. Los archivos de la versión 3D anterior se conservan sin uso.

Las imágenes son ilustraciones fotorealistas generadas para esta demo, no fotografías de un establecimiento real ni un inventario ofrecido a la venta. Los textos de garantía son editables y no fijan plazos, coberturas, certificaciones ni condiciones comerciales concretas.

El editor permite guardar varias presentaciones y cambiar logo, colores, títulos, descripciones, datos de respaldo, contacto y horario. Las imágenes, las transiciones y la estructura están preparadas. Los cambios visuales aparecen en la vista previa; guardar actualiza la presentación. Un borrador no tiene acceso público; activar el enlace permite compartirlo sin sesión. Los enlaces activos son públicos, sin contraseña.

El campo de nombre del vehículo se conserva para el mensaje de consulta de WhatsApp. En la plantilla nueva usa “nuestros vehículos”. Los contenidos de presentaciones ya guardadas se conservan; únicamente cambian los valores predeterminados de las nuevas.

El formulario prepara un mensaje de WhatsApp. El visitante debe enviarlo y acordar la visita con el asesor; no existe una reserva automática. No se envían mensajes desde la página.

## Datos y permisos

La tabla `public.immersive_demos` está definida en `supabase/migrations/20261209162636_immersive_client_demos.sql`. Solo un propietario o administrador activo puede crear presentaciones, y solo su creador puede editarlas o eliminarlas. RLS limita el acceso a borradores. Las actualizaciones incluyen versión para detectar cambios desde otra ventana. Este rediseño no modifica el esquema ni los registros existentes.

El logo se convierte a WebP de hasta 512 px. Se aceptan PNG/JPG/WebP. El contenido editable utiliza campos permitidos y se inserta con `textContent`; la vista previa acepta mensajes únicamente del padre y del mismo origen.

## Imágenes y prompts de producción

Se utilizó la herramienta integrada `image_gen`, sin API ni claves adicionales. Archivos finales en `demos/concesionario/assets/`, convertidos a WebP calidad 88, manteniendo intactos los originales generados. Las cuatro imágenes suman aproximadamente 537 KB.

Prompts de la serie: fotografías comerciales automotrices fotorealistas, formato apaisado 16:9, sin texto, logos ni marcas de agua; paleta carbón, plata e iluminación cálida, ambiente de concesionario al anochecer. Se especificó una zona oscura libre para superponer el texto.

1. `exterior.webp`: cupé gran turismo plateado grafito, vista baja de tres cuartos frontal hacia la izquierda, vehículo en los dos tercios derechos, showroom oscuro con paredes de cristal e iluminación arquitectónica, suelo pulido con reflejos suaves. Lente de 35 mm, sin personas, espacio negativo a la izquierda.
2. `dashboard.webp`: interior visto desde los asientos traseros hacia volante izquierdo, tablero completo y consola central; cuero negro, aluminio cepillado, luz ambiental cálida y cristalería del showroom al fondo. Instrumentos sencillos sin texto legible; lado derecho oscuro para el contenido.
3. `detail.webp`: acercamiento desde la puerta del pasajero a asiento de cuero negro con costuras, consola plateada y tirador de puerta; luz ambiental tenue y profundidad de campo. Materiales en la mitad derecha, mitad izquierda oscura, fotografía comercial con lente de 50 mm.
4. `showroom.webp`: sala de exhibición de lujo al anochecer, ventanales y luz arquitectónica cálida, cupés plata y grafito espaciados, asesor pequeño al fondo de espaldas con traje oscuro; sensación de bienvenida y profesionalismo, centro e izquierda oscuros para superposición.

## Verificación

Chrome automatizado, anchos 1440 y 390 px: cuatro imágenes cargadas, ninguna petición GLB/Three.js, transiciones ligadas al desplazamiento, enlaces y navegación por secciones, pestañas de información, formulario de WhatsApp sin enviar mensajes, ausencia de desbordamiento horizontal y movimiento reducido.

Editor con sesión y REST simulados: logo, colores visibles, vista previa de computador/celular, creación, guardado, reapertura, publicación, desactivación, conflicto de versiones y eliminación. Las políticas de Supabase se comprobaron en la entrega inicial mediante transacciones revertidas. No se probaron dispositivos físicos ni se inició sesión como el usuario real desde el editor.
