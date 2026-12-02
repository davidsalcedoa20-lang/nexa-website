# Nexa Hub MCP — tareas

Servidor público: `https://www.nexaorigin.com/mcp` (Streamable HTTP).

Administración de conexiones: `https://www.nexaorigin.com/conectar-ia.html`.

## Conexión de cada usuario

1. Añadir un servidor MCP en el cliente compatible e introducir la URL pública.
2. Elegir OAuth. El servidor admite registro dinámico de clientes públicos y PKCE S256; no hace falta compartir claves de Supabase ni un secreto de cliente.
3. Iniciar sesión en Nexa y revisar el nombre del cliente y su dirección de retorno.
4. Autorizar consulta y edición o limitar a solo consultas.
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

Los empleados consultan sus proyectos y actualizan el estado de sus entregas; crear entregas y modificar su planificación o descripción requiere `can_manage_employees()`. Las tareas de proyectos usan `can_access_project()`/`is_own_project()` del Hub. No hay herramientas de borrado, finanzas, administración de usuarios, correo ni WhatsApp.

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

Comprobaciones: `npm run test:mcp` (12 pruebas); `tests/mcp/database.sql` contra Nexa dentro de una transacción con rollback; pruebas HTTP públicas de discovery, registro y rechazo de solicitudes sin autorización; revisión móvil y escritorio de la pantalla de acceso. `npm run test:mcp:browser` valida acceso, historial, desconexión, consentimiento, solo consulta y retorno con una cuenta simulada en localhost a 390/1440px (requiere Playwright y Chrome, o `MCP_TEST_BROWSER` con otro ejecutable compatible). No se crearon usuarios administrativos de prueba en producción. La autorización completa desde un cliente real y la llamada de Dot quedan pendientes de que el usuario conecte su cuenta.

Despliegue: aplicar la migración, desplegar `nexa-mcp` con `verify_jwt=false` (autenticación dentro del handler) y publicar el frontend/rewrite. Las variables de servidor usan los secretos integrados de Edge Functions. No requiere claves nuevas en Vercel.
