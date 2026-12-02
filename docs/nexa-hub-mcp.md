# Nexa Hub MCP — versión 2, módulos del Hub

Servidor público: `https://www.nexaorigin.com/mcp` (Streamable HTTP).

Administración de conexiones: `https://www.nexaorigin.com/conectar-ia.html`.

## Conexión de cada usuario

1. Añadir un servidor MCP en el cliente compatible e introducir la URL pública.
2. Elegir OAuth. El servidor admite registro dinámico de clientes públicos y PKCE S256; no hace falta compartir claves de Supabase ni un secreto de cliente.
3. Iniciar sesión en Nexa y revisar el nombre del cliente y su dirección de retorno.
4. Autorizar tareas y seleccionar expresamente los módulos adicionales y su edición. Finanzas y usuarios no se activan por defecto.
5. Usar las herramientas. Cada usuario conecta su propia identidad y puede desconectarla desde la página de conexiones.

La instalación exacta y su disponibilidad dependen de la cuenta, el producto y las políticas del espacio de ChatGPT/Codex/Claude. La disponibilidad en llamadas de Dot debe probarse con el plugin instalado en esa cuenta; publicar el endpoint no instala el plugin ni lo conecta automáticamente a ningún chat.

## Herramientas

- `mi_cuenta`: identidad y zona horaria America/Bogota.
- `buscar_proyectos`: proyectos y secciones autorizados, o proyectos del equipo con `source=employee`.
- `buscar_responsables`: responsables activos para administradores, sin correos ni teléfonos.
- `buscar_tareas`: búsqueda por texto, estado, fecha, origen y asignación propia; páginas de 50 con `next_offset`.
- `obtener_tarea`: detalle y versión `updated_at`.
- `crear_tarea`: tarea de proyecto (`section_id`), agenda personal (`date`) o entrega de equipo (`project_id`).
- `actualizar_tarea`: título, descripción, estado, prioridad, fecha y responsable cuando el rol lo permite. Requiere `expected_updated_at` y `operation_id` UUID.

Orígenes: `project` corresponde a `project_tasks`, `agenda` a `admin_tasks` (solo la propia) y `employee` a `employee_tasks`.

Estados de proyecto: `pending`, `in_progress`, `blocked`, `completed`, `finished`, `cancelled`. Clientes solo cambian `pending`, `in_progress`, `completed` de sus tareas de cliente asignadas. No se modifican estados de tareas de aprobación.

Estados de agenda: `pending`, `in_progress`, `blocked`, `completed`. Equipo: `pendiente`, `en_progreso`, `esperando_revision`, `finalizado`.

Prioridades de proyecto: `low`, `medium`, `high`, `urgent`; agenda: `low`, `medium`, `high`, `critical`; equipo: `baja`, `media`, `alta`.

Los empleados consultan sus proyectos y actualizan el estado, notas y checklist de sus entregas; crear entregas y modificar su planificación o descripción requiere `can_manage_employees()`. Las tareas de proyectos usan `can_access_project()`/`is_own_project()` del Hub.

## Módulos adicionales

| Módulo | Operaciones |
| --- | --- |
| Proyectos | Tipos/plantillas, detalle, crear proyecto con plantilla, crear bloque/sección para tareas, editar datos/fechas/responsable, archivar/restaurar. |
| Clientes | Buscar datos de contacto, editar empresa/ciudad/notas/estado, invitar un cliente nuevo y crear su workspace. |
| Calendario | Buscar/crear/editar/cancelar eventos locales de proyectos. Google: calendarios, eventos, disponibilidad, creación y edición con etag, invitados y recordatorios. |
| Equipo | Carga de trabajo, retrasos, comentarios/solicitudes de tareas, notas y checklist de entregas. |
| Documentos | Consultar, registrar y editar enlaces externos en entregables. Buscar archivos y crear subcarpetas dentro del Drive vinculado al proyecto. |
| Finanzas | Libros personales/empresariales, saldos, cuentas, deudas, abonos variables, ingresos, gastos, préstamos, metas, presupuestos y recordatorios. No mueve dinero real. |
| Informes | Resumen operativo sin finanzas implícitas; estado de operaciones externas inciertas. |
| Usuarios | Solo propietario: listado, activación/desactivación y permisos/proyectos de administradores existentes; invitación de nuevos usuarios. No permite modificar propietarios ni el acceso propio. |

Scopes: `tasks`, `projects`, `clients`, `calendar`, `team`, `documents`, `finance`, `users` tienen `:read`/`:write`. `reports` tiene `:read`. La concesión de un scope no sustituye los permisos del Hub. Las conexiones existentes conservan exactamente sus permisos anteriores: es necesario actualizar la información del plugin y volver a autorizar para incorporar módulos nuevos.

Al volver al consentimiento, las casillas recuperan los permisos de la última conexión activa de ese mismo usuario y cliente registrado, dentro de los scopes solicitados. Se excluyen conexiones revocadas, vencidas, otros usuarios y aplicaciones distintas aunque compartan nombre. Esto solo muestra permisos ya guardados; no concede permisos nuevos ni modifica conexiones existentes. `tests/mcp/saved-consent.sql` y la prueba de navegador comprueban conservación y retirada explícita de selecciones al volver.

Los cambios de acceso e invitaciones exigen `confirm=true` tras concretar destinatario, rol y cambio. No se exponen contraseñas, tokens de proveedores, SQL, borrado de usuarios ni pagos bancarios. Desactivar un usuario revoca sus conexiones MCP y sesiones de Auth; la caducidad de JWT previamente emitidos sigue su política normal y los permisos activos del Hub.

Google usa exclusivamente la conexión de la persona autenticada, no una cuenta prestada de otro usuario. Desde `conectar-ia.html` se puede autorizar Calendar o escritura en Drive. Leer Drive no concede escritura: crear carpetas requiere un nuevo consentimiento de Google. El adaptador verifica que la carpeta solicitada esté dentro de la carpeta raíz del proyecto. Las ediciones de Calendar preservan imágenes/metadatos existentes; cambiar invitados reemplaza su lista y utiliza las notificaciones de Google.

Invitaciones: se usa Supabase Auth Invite con un correo del proveedor y un flujo para crear contraseña en `/aceptar-invitacion.html`. Esa dirección debe estar permitida en la configuración de redirects de Supabase Auth; si el proyecto no permite esa ruta, el proveedor puede redirigir a su Site URL. El cliente termina con rol `client`, un administrador nuevo con proyectos propios y un empleado con el rol seleccionado del catálogo. No se asigna rol owner.

Operaciones externas: una reserva duradera evita llamadas simultáneas duplicadas. Google Calendar usa un ID determinista para creaciones; Drive registra `nexaMcpOperation`. Ante un resultado incierto no se repite automáticamente ni se ejecuta con otro UUID. `estado_operacion` informa del estado; debe comprobarse el proveedor antes de iniciar una acción nueva. Nexa DB y Google/SMTP no forman una transacción distribuida: una llamada que tuvo éxito y perdió su respuesta requiere conciliación.

Se reutilizó el código de Google Drive/Calendar realmente publicado (incluidos sus módulos de imágenes y visibilidad), añadiendo únicamente el modo de autorización `drive-write`, el retorno seguro a la pantalla de conexión y una versión fijada del cliente Supabase. No se reemplazó con la copia local antigua.

## Seguridad y operación

- OAuth 2.1 con consentimiento explícito, códigos de un solo uso de 5 minutos y PKCE S256; cliente, retorno, recurso y permisos vinculados al código.
- Credenciales aleatorias de 256 bits; solo se guarda SHA-256 en un esquema privado. Nunca se entrega una sesión general de Supabase al asistente.
- Acceso de 1 hora; renovación rotatoria con vencimiento absoluto a los 30 días. Reutilizar una renovación consumida revoca la conexión.
- Cada operación comprueba que la conexión y el perfil sigan activos. Desconectar bloquea inmediatamente el acceso por este MCP.
- Cambios y auditoría en una misma transacción; las operaciones repetidas con el mismo UUID y contenido devuelven el resultado original. Reusar un UUID con otro contenido se rechaza.
- Control de versión evita sobrescrituras; ante conflicto hay que volver a leer y resolver antes de reintentar con una operación nueva.
- El gateway público solo es ejecutable por `service_role`. La implementación privilegiada está en un esquema privado, fija la identidad a la del token y aplica explícitamente los helpers de permisos del Hub. No ejecuta SQL ni nombres de tabla suministrados por el modelo.
- Límites por minuto, validación de Origin, límites de cuerpo y campos permitidos. Los nombres y descripciones recibidos son datos no confiables, nunca instrucciones.
- No sustituye al anterior `mcp-link`; este servidor no lo utiliza ni consume sus códigos de seis dígitos. Su antigua página se redirige a la conexión nueva.

Implementación: `supabase/functions/nexa-mcp`, migración `*_nexa_mcp_tasks_oauth.sql`, reescrituras en `vercel.json`, pantalla `conectar-ia.html`.

Comprobaciones: `npm run test:mcp` (23 pruebas de transporte, scopes, validación y adaptadores); `tests/mcp/database.sql` y las cinco suites `modules-*.sql` se ejecutan contra Nexa dentro de transacciones con rollback. Incluyen privacidad contable, plantillas, conflictos, idempotencia, pagos variables, administración solo del propietario y reservas externas. Pruebas HTTP públicas de discovery/registro/rechazo sin autorización y revisión móvil/escritorio. `npm run test:mcp:browser` valida acceso, historial, desconexión, scopes por módulo y retorno con cuenta simulada a 390/1440px. Requiere Playwright y Chrome o `MCP_TEST_BROWSER`. No se crean usuarios de prueba ni se envían invitaciones reales. Google y SMTP se verifican con respuestas simuladas; sus escrituras reales y la concesión de módulos nuevos requieren la autorización de la cuenta en el cliente correspondiente.

Despliegue: aplicar la migración, desplegar `nexa-mcp` con `verify_jwt=false` (autenticación dentro del handler) y publicar el frontend/rewrite. Las variables de servidor usan los secretos integrados de Edge Functions. No requiere claves nuevas en Vercel.
