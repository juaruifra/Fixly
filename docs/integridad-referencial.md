# Auditoría de integridad referencial

## 1. Introducción

El objetivo de esta guía es explicar cómo Fixly mantiene relaciones y reglas de negocio en MongoDB. MongoDB no aplica claves foráneas automáticamente: Mongoose define referencias con `ref`, pero la consulta, validación y conservación deben implementarlas los servicios y repositorios.

Una referencia Mongoose evita parte de la escritura inconsistente solo si la aplicación la valida. Tampoco convierte automáticamente en transacción el borrado de varias colecciones. Las reglas de esta auditoría se aplican antes de cambiar el estado y revalidan referencias importantes antes de restaurar.

## 2. Modelo de relaciones

| Origen | Campo | Destino | Cardinalidad | Tipo | Restricciones |
|---|---|---|---|---|---|
| Service | `category` | Category | muchos a uno | referencia Mongoose | categoría existente y no eliminada para nuevas asignaciones; categoría activa para nuevas asignaciones |
| Variant | `service` | Service | muchos a uno | referencia Mongoose | servicio existente y no eliminado; categoría superior no eliminada |
| Role | implícito en User.role | User | uno a muchos | referencia Mongoose | no eliminar roles asignados |
| User | `role` | Role | muchos a uno | referencia Mongoose | rol existente, activo y no eliminado al crear, activar o restaurar |
| User | `defaultProfile` | Profile | uno a uno opcional | ID Mongoose | perfil propio; limpiar al borrar físicamente |
| Profile | `owner` | User | muchos a uno | referencia Mongoose | propietario existente; operaciones restringidas al usuario autenticado |
| Image | `entityId` + `entityType` | Category, Service, Variant o Profile | uno o muchos según entidad | referencia lógica | entidad existente y no eliminada; avatares separados |
| User/Role | referencia autenticada y rol emitido en JWT | RevokedToken | muchos JWT a uno o varios registros revocados | referencia lógica por `jti` | revocación individual; el JWT conserva su estado/versión |
| Cart | referencia histórica a Variant/Service/Category | entidades del catálogo | uno a muchos según diseño existente | referencia lógica sin implementación frontend | fuera de la interfaz actual; no forma parte de esta auditoría |
| Order | snapshot histórico de catálogo/precios | Cart/Variant/User según modelo existente | relación histórica | referencias y copia de datos | fuera de la interfaz actual; no ampliar implementación ni garantizar transacciones |

Cart y Order forman parte de la documentación histórica del backend, pero no están implementados en el frontend y quedan fuera de esta auditoría.

```mermaid
flowchart TD
  RT[RevokedToken] -->|revoca jti| JWT[JWT emitido]
  C[Category] -->|muchos servicios| S[Service]
  S -->|muchas variantes| V[Variant]
  R[Role] -->|muchos usuarios| U[User]
  U -->|perfil predeterminado opcional| P[Profile]
  U -->|posee| P
  P -->|uno avatar| IProfile[Image profile]
  C -->|imágenes públicas| IC[Image]
  S -->|imágenes públicas| IS[Image]
  V -->|imágenes públicas| IV[Image]
```

## 3. Políticas de borrado

Fixly utiliza borrado lógico mediante `deletedAt` en Category, Service, Variant, Role y User. La desactivación usa `active` y no implica borrado, eliminación física ni cascada: conserva `deletedAt` en `null`. Los registros borrados lógicamente pueden conservar `active=false` y la fecha; restaurarlos no reinicia `tokenVersion` en usuarios ni restaura automáticamente sus padres.

| Entidad | Creación/modificación | Eliminación | Desactivación | Restauración |
|---|---|---|---|---|
| Category | valida nombre y slug; no permite editar eliminadas; no tiene campo `status` | rechazada si tiene servicios con `deletedAt:null` | no modifica servicios ni variantes | activa y limpia `deletedAt` |
| Service | valida categoría activa/no eliminada | rechazada si tiene variantes con `deletedAt:null` | no modifica variantes | exige categoría existente y no eliminada |
| Variant | valida servicio y jerarquía superior | borrado lógico físico conservado | no modifica padres | exige servicio y categoría existentes/no eliminados |
| Role | ADMIN/CLIENT protegidos; otros roles normales | rechazada si asignado a usuarios o esencial | esenciales no pueden desactivarse | permitida para esenciales |
| User | valida rol activo/no eliminado | conserva perfiles; incrementa `tokenVersion` | incrementa `tokenVersion` al desactivar efectivamente | exige rol disponible; no reinicia versión |
| Profile | propietario derivado del JWT | borrado físico y limpieza de defaultProfile | no aplica | no aplica |
| Image | valida entidad y propiedad para avatares | borrado físico individual | no aplica | no aplica |

## 4. Integridad del catálogo

Una categoría puede borrarse si no tiene servicios o todos sus servicios tienen `deletedAt` distinto de `null`. Un servicio activo, desactivado o publicado sigue bloqueando el borrado de su categoría mientras no esté eliminado lógicamente. De forma equivalente, un servicio puede borrarse si no tiene variantes o todas están eliminadas.

Ejemplos:

- Categoría con dos servicios activos/eliminados: rechaza si alguno tiene `deletedAt:null`.
- Categoría solo con servicios eliminados: permite borrado lógico y conserva documentos.
- Servicio con una variante desactivada no eliminada: rechaza el borrado.
- Servicio con todas las variantes eliminadas: permite borrado lógico.

El orden administrativo de restauración es: categoría, servicio y variante. Restaurar una variante requiere que su servicio y su categoría existan y no estén eliminados. Un padre desactivado sí puede restaurar y mantener su estado `active=false`; desactivación y borrado lógico son distintos.

La disponibilidad comercial sigue dependiendo de `active`, `status` y `deletedAt` en toda la jerarquía. No existe borrado en cascada ni cambios de estado en cascada.

## 5. Roles y usuarios

`ADMIN` y `CLIENT` son roles esenciales. Permiten modificar su descripción, activarse si corresponden y restaurarse. No permiten cambiar nombre, desactivar ni eliminar. El mismo nombre normalizado o el mismo estado activo no generan una operación efectiva.

Otros roles conservan el CRUD existente, pero no pueden eliminarse si están asignados a usuarios, incluidos usuarios eliminados lógicamente.

Las operaciones administrativas de usuario reciben la identidad de `req.authUser.id`. El body no se usa como identidad. Un administrador no puede eliminarse, desactivarse ni cambiarse su propio rol. Fixly impide además que una operación ordinaria deje cero administradores operativos: activos, no eliminados y con rol ADMIN activo/no eliminado.

Antes de activar o restaurar un usuario se verifica su rol. Restaurar no cambia el rol ni reinicia `tokenVersion`.

## 6. Autenticación y sesiones

El JWT contiene identidad, `jti`, expiración y `tokenVersion`. El middleware relee el usuario y su rol desde MongoDB en cada petición; un usuario inactivo/eliminado, un rol no disponible o una versión distinta invalidan el token.

El borrado lógico, desactivación efectiva y cambio efectivo de rol incrementan `tokenVersion` dentro de la misma actualización de MongoDB que cambia el estado. Cambios de nombre/correo no incrementan; reenviar el mismo rol tampoco. Restaurar/reactivar no reduce el contador, por lo que un JWT antiguo no recupera validez. Logout revoca individualmente mediante `jti`.

## 7. Perfiles, avatares e imágenes

Los perfiles incluyen `owner` y solo pueden gestionarse por ese usuario. La selección predeterminada se valida antes y después de guardar y se limpia si el perfil desaparece. El borrado de perfil elimina físicamente el perfil y su avatar, pero mantiene las referencias cuando se elimina lógicamente el usuario.

Los avatares usan una imagen con `entityType=profile` y mantienen el índice único parcial sobre `entityId`. Los avatares son privados respecto al catálogo público.

Las imágenes públicas validan `entityType`, `entityId` y estado de borrado. Su actualización actual revalida la entidad asociada. Las asociaciones inválidas no se crean ni se modifican a entidades eliminadas.

## 8. Integración con el frontend

Los listados muestran roles protegidos, deshabilitan controles incompatibles y presentan avisos visibles, no solo tooltips. Los usuarios desactivados/eliminados y los roles no disponibles reciben mensajes claros. El frontend usa el usuario autenticado para impedir acciones propias, pero solo el backend puede garantizar la regla.

Los borrados del catálogo explican que existen restricciones por hijos no eliminados. La navegación conserva tema claro/oscuro y componentes visuales existentes. Los errores HTTP 409 se presentan mediante el sistema centralizado en castellano.

## 9. Implementación técnica

- Catálogo: `category.service.js`, `category.repository.js`, `service.service.js`, `variant.service.js` y sus repositorios.
- Roles esenciales: `essential-roles.util.js` y `role.service.js`.
- Usuarios y sesiones: `user.controller.js`, `user.service.js`, `user.repository.js` y `auth.middleware.js`.
- Perfiles: `profile.service.js` y `profile.repository.js`.
- Avatares e imágenes: `image.service.js`, `image.repository.js` y `image.routes.js`.

Flujo típico: Express valida ruta/body; el middleware obtiene identidad y rol; el controlador pasa solo parámetros necesarios; el servicio valida reglas y referencias; el repositorio realiza una consulta/escritura Mongoose. Los contadores de hijos excluyen `deletedAt != null` y las escrituras de usuario incorporan `$inc.tokenVersion` cuando corresponde.

```javascript
// Contador utilizado antes de borrar un servicio
Variant.countDocuments({ service: serviceId, deletedAt: null });
```

```javascript
// Desactivación y borrado efectivo invalidan sesiones en la misma operación
User.findOneAndUpdate(query, {
  $set: { active: false },
  $inc: { tokenVersion: 1 },
});
```

## 10. Pruebas

Se añadió `backend/test/integrity-referential.test.js` para comprobar sin MongoDB:

- Categoría bloqueada por servicio no eliminado y permitida solo con hijos eliminados.
- Servicio bloqueado por variantes no eliminadas y permitido sin variantes activas.
- Restauración rechazada por categoría o servicio eliminado/inexistente.
- Protección de nombre, desactivación y eliminación de ADMIN/CLIENT.
- Protección de cuenta propia y último administrador.
- Rechazo de restauración con rol no disponible.
- Estructura atómica de `tokenVersion` para nombre, rol, desactivación y borrado.

Ejecución histórica previa: una tanda focal backend terminó con 32 pruebas aprobadas y una tanda frontend con 10 aprobadas. En esta última revisión, la batería completa backend (`npm test`) informó 87 pruebas ejecutadas: 86 aprobadas y 1 fallida relacionada con el flujo normal de variantes. Tras aislar la comprobación superior en restauración, la prueba afectada pasó 5/5 con el pretest seguro. Frontend pasó 47/47; `npm run build` pasó con 2363 módulos. No se ejecutaron baterías completas del backend IA ni del API Gateway.

## 11. Limitaciones

- MongoDB no proporciona automáticamente claves foráneas ni restricciones DDL equivalentes.
- Una instalación standalone no permite transacciones multidocumento.
- Contar hijos y escribir después puede sufrir una condición de carrera.
- El recuento del último administrador no garantiza absoluta concurrencia sin bloqueo/operación de MongoDB transversal.
- Modificar MongoDB directamente puede saltarse todas las reglas de aplicación.
- Las limpiezas de perfil/avatar e imagen pueden quedar secuenciadas por fallos o concurrencia.
- La restauración defensiva de variantes devuelve 404 si el servicio fue eliminado físicamente; si el padre existe, mantiene 409 ante borrado lógico.
- Cart y Order quedan fuera de esta auditoría y no deben presentarse como implementados completamente en el frontend.
