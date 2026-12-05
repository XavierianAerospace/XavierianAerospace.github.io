# XAE · Portal web

La web y XAEApp usan el mismo proyecto de Supabase para autenticación, datos, archivos y funciones. Vercel sirve Angular, entrega la configuración pública y reenvía las solicitudes de una lista cerrada de Edge Functions. Supabase recibe el token del miembro y aplica los permisos de cada operación.

## Configuración

- Define `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` en el proyecto Vercel. El navegador recibe estos dos valores mediante `/api/config`. Las claves de servicio y de integraciones se administran en Supabase.
- Usa Node 24 o posterior y ejecuta `npm ci`. Para desarrollar con las funciones HTTP, enlaza el proyecto Vercel y ejecuta `vercel dev`. Los datos se obtienen de Supabase.
- Ejecuta `npm run build`, `npm test -- --watch=false` y `node --test test/portal-api.test.mjs`.

## Comprobaciones por módulo

| Módulo | Operaciones compartidas |
| --- | --- |
| Acceso | Inicio de sesión, recuperación por código, enlace de invitación y confirmación de correo. |
| Proyectos | Árbol de proyectos, módulos y equipos, creación de apartados, miembros, roles, logos y archivos del apartado. |
| Tareas | Pendientes personales y del equipo, asignación, delegación, cambio de fecha, finalización y estado de GitHub. |
| Documentos | Formularios, adjuntos, envíos, plantillas, informes con audio y evidencia, revisiones y PDF con verificación de integridad. |
| Inventario | Catálogo, ubicaciones, fotos, modelos disponibles, apartados y calendario. |
| Laboratorio | Presencia y asistencia en navegadores compatibles con Web NFC. |
| Perfil | Foto, carreras, horas, credencial temporal, vinculación con GitHub e invitaciones autorizadas. |
| Coordinación | Calendario de Outlook, lanzamientos, entregas, métricas, revisiones, cargos y notificaciones en el portal. |

Los códigos de registro y recuperación dependen del correo configurado en Supabase. Outlook y la transcripción dependen de la configuración de sus funciones existentes. La marcación NFC en iOS, la biometría nativa y las notificaciones del sistema móvil se usan desde XAEApp.
