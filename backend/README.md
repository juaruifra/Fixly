# Fixly API

API REST de Fixly para gestionar servicios, usuarios y reservas.

La separación entre servicios y variantes y el tratamiento de los campos
históricos se explica en [la documentación del catálogo](../docs/catalogo-publico.md).

## Arranque

1. Tener MongoDB en ejecución.
2. `npm install`
3. Copiar `.env.example` a `.env` si es necesario.
4. `npm run seed` (añade los datos de ejemplo que falten sin borrar ni sobrescribir registros).
5. `npm run dev`

Para usar autenticación, configura `JWT_SECRET` con una cadena aleatoria de al menos 32 caracteres y, opcionalmente, `JWT_EXPIRES_IN` (por defecto, `1h`). El registro público siempre asigna el rol `CLIENT`.

Todas las rutas privadas requieren un JWT válido y autorización por rol. No hay bypass de autenticación en desarrollo.

API: `http://localhost:3000/api/services`  
Swagger: `http://localhost:3000/api/docs`  
Health: `http://localhost:3000/health`

## Mejoras de esta versión

- Validación HTTP con `express-validator` para bodies e IDs.
- Middleware central de validación y errores, incluido 404.
- `AppError` para errores controlados.
- `helmet` para cabeceras de seguridad.
- `morgan` para logging HTTP.
- La gestión de CORS está centralizada en el API Gateway. El backend principal no aplica su propio middleware CORS.
- Separación de `app.js` (Express) y `server.js` (MongoDB + arranque).
- Actualización de dependencias para corregir vulnerabilidades detectadas mediante `npm audit`.
- Configuración independiente del entorno de pruebas mediante `.env.test`.
- Validación previa del entorno de pruebas para evitar conexiones accidentales a la base de datos de desarrollo.
- Ejecución de pruebas unitarias y de integración con posibilidad de generar informes de cobertura.

Se mantienen el modelo, CRUD, `PATCH`, borrado `204`, Swagger, seed, health check y formato de respuestas existentes.

## Seeders

`npm run seed` crea los roles `ADMIN` y `CLIENT` y después las categorías, servicios y variantes relacionadas. No sobrescribe registros existentes ni restaura registros eliminados.

Para crear un administrador inicial, configura `FIXLY_ADMIN_EMAIL` y `FIXLY_ADMIN_PASSWORD` antes de ejecutar el seed. La contraseña se guarda con hash. Si el correo ya existe, el seed conserva esa cuenta y no cambia su contraseña ni su rol.

`npm run seed:reset` elimina físicamente las colecciones de desarrollo (incluidos pedidos, carritos, roles, usuarios, trabajadores, variantes, servicios y categorías) y vuelve a cargar los ejemplos. **No se ha ejecutado.** Para permitirlo deben cumplirse todas estas condiciones:

- `NODE_ENV=development`.
- `ALLOW_DESTRUCTIVE_SEED_RESET=true` como confirmación explícita.
- `MONGODB_URI` apunta a un host local (`localhost`, `127.0.0.1` o `::1`) y a la base `fixly`.
- Después de conectar, el script vuelve a comprobar el host y nombre reales antes de borrar.

En PowerShell, configura `NODE_ENV` y `ALLOW_DESTRUCTIVE_SEED_RESET` para la sesión antes de invocar `npm run seed:reset`. El comando no se ejecuta durante la preparación ni al documentarlo.

## Autenticación y rutas nuevas

- `POST /api/auth/register`: crea una cuenta CLIENT.
- `POST /api/auth/login`: devuelve el usuario y un JWT.
- `GET /api/auth/me`: devuelve el usuario asociado al token.
- `PATCH /api/auth/me`: actualiza el nombre o correo del usuario autenticado; no permite cambiar el rol ni campos internos.
- `PATCH /api/auth/me/default-profile`: selecciona un perfil propio o limpia la selección con `profileId: null`. `defaultProfile` se devuelve como ID string o `null` y no afecta a permisos ni a la identidad del JWT.
- `POST /api/auth/logout`: revoca únicamente el JWT de la petición y devuelve `204` al confirmar la persistencia.
- Las contraseñas de registro, login y cambios propios o administrativos requieren al menos 8 caracteres y no pueden superar 72 bytes UTF-8.
- `PATCH /api/auth/password`: cambia la contraseña propia con JWT y contraseña actual; invalida las sesiones anteriores del usuario.
- `GET /api/profiles`: lista los perfiles del usuario autenticado junto con el avatar opcional de cada uno.
- `POST /api/profiles`: crea un perfil propio con `name`; admite `Idempotency-Key` UUID v4 para devolver el mismo perfil al reintentar una creación.
- `GET`, `PATCH` y `DELETE /api/profiles/:id`: consultan, actualizan o eliminan perfiles propios; el servidor deriva el propietario del JWT y responde `404` ante perfiles ajenos.
- `GET`, `POST`, `PATCH` y `DELETE /api/profiles/:id/avatar`: gestionan el avatar propio. El alta concurrente se limita a uno mediante índice único; el reemplazo se hace editando la imagen existente.
- Las rutas administrativas de categorías, servicios, variantes, imágenes, roles, usuarios y trabajadores requieren Bearer JWT con rol ADMIN.

Cada JWT contiene un `jti` único y la versión de tokens del usuario. `RevokedToken` conserva únicamente `jti`, usuario y caducidad; MongoDB elimina los registros expirados mediante un índice TTL. El backend espera a que se creen sus índices antes de aceptar peticiones y falla cerrado si no puede consultar revocaciones. El logout revoca solo el token actual; las peticiones que ya superaron el middleware pueden terminar. Cambiar una contraseña incrementa `tokenVersion` atómicamente e invalida todas las sesiones anteriores. Los JWT anteriores al despliegue no incluyen los nuevos claims y deben renovarse iniciando sesión.

### Comprobación manual en Postman

1. Inicia sesión dos veces y conserva los JWT como `tokenA` y `tokenB`.
2. Consulta `GET /api/auth/me` con cada token; ambos deben responder `200`.
3. Envía `POST /api/auth/logout` con `Authorization: Bearer {{tokenA}}`; debe responder `204` sin cuerpo.
4. Repite `GET /api/auth/me` con `tokenA`; debe responder `401`. `tokenB` debe seguir respondiendo `200`.
5. Cambia la contraseña con `PATCH /api/auth/password`; las sesiones anteriores del usuario deben responder `401` y un nuevo login debe funcionar.

Si el logout termina con un error de red, el frontend conserva el token para poder reintentar; no informa que la revocación se haya completado.

En Postman, inicia sesión dos veces y conserva ambos tokens. Envía `POST /api/auth/logout` con uno en `Authorization: Bearer <token>`: debe devolver `204`; ese token debe recibir `401` en `/api/auth/me`, mientras el segundo sigue funcionando. Después cambia la contraseña con el endpoint indicado y comprueba que ambos tokens anteriores reciben `401`; inicia sesión otra vez para obtener una sesión válida.

El catálogo público incluye `GET /api/home/categories`, `GET /api/shop/filters`, `GET /api/shop/services`, `GET /api/shopDetail/services/:slug`, `GET /api/shopDetail/services/:slug/variants`, `/api/categories/available`, `/api/categories/slug/:slug`, `/api/services/public`, `/api/services/slug/:slug` y `/api/variants/public`, todos sin autenticación. El listado administrativo paginado `GET /api/categories/paginated` requiere Bearer JWT con rol ADMIN. Home devuelve categorías activas/no eliminadas con al menos un servicio y una variante disponibles. Shop aplica filtros por categoría, búsqueda y precio con orden y paginación; Shop Detail solo muestra servicios y variantes comercialmente disponibles. Para consultar imágenes públicas, usa `GET /api/images/public/entity/:entityType/:entityId`; devuelve `404` si la entidad no es visible en el catálogo. La ruta anterior `/api/images/entity/:entityType/:entityId` queda reservada a ADMIN.

La guía técnica de los contratos y consultas está en [la documentación del catálogo](../docs/catalogo-publico.md). Para la simulación utiliza `MONGODB_TEST_URI` local `fixly_test_*`, confirma `CATALOG_SEARCH_BACKFILL_DB_NAME` y ejecuta `npm run migrate:catalog-search-text -- --dry-run`. La aplicación real está bloqueada salvo `--apply` y `ALLOW_CATALOG_SEARCH_BACKFILL=true`; requiere autorización, volver a revisar la URI y disponer de una copia de seguridad. El backfill no se ha ejecutado contra la base de desarrollo.

El endpoint `GET /api/categories/paginated` acepta `search`, `status=all|active|inactive|deleted`, `limit` entre 1 y 50 y `offset` no negativo. Devuelve `{items,total,limit,offset}` y `serviceCount` por categoría. Conserva intacto `GET /api/categories`, usado por los formularios y proveedores existentes.

Shop List usa `/api/shop` y Shop Detail usa `/api/shopDetail`, con módulos independientes. Detail está dividido en `src/routes/shop-detail.routes.js`, `src/controllers/shop-detail.controller.js`, `src/services/shop-detail.service.js` y `src/repositories/shop-detail.repository.js`; `app.js` monta cada router en su propio prefijo. Las respuestas públicas mantienen su formato.

Los avatares de perfiles no forman parte del catálogo público ni de los endpoints genéricos de administración de imágenes. `Image.entityId` contiene el ID del perfil y la propiedad se comprueba mediante `Profile.owner`. Se guardan como URLs HTTP(S); si la URL externa es pública, la API no puede volverla privada. Al eliminar un perfil se intenta borrar su avatar antes que el documento; MongoDB standalone no garantiza atomicidad entre ambas colecciones.

`User.defaultProfile` es una preferencia opcional, devuelta como ID string o `null`. Al seleccionar un perfil se comprueba su propietario antes y después de guardar; al eliminarlo se limpia la preferencia solo si aún apunta a ese ID. Esta secuencia evita referencias inválidas por carreras entre selección y borrado en la ejecución normal.

Antes de arrancar la API con esta versión, ejecuta `npm run migrate:profile-avatar-index` una vez. La migración comprueba duplicados y reemplaza los índices anteriores sin modificar documentos.

## Carrito y pedidos

El checkout vuelve a comprobar en MongoDB que las variantes, servicios y categorías siguen publicados y disponibles. Calcula el total con los precios actuales del servidor y guarda en el pedido una copia de nombres, SKU, precio y duración para conservar el historial.

La conexión actual usa MongoDB standalone, que no admite transacciones multidocumento. El checkout guarda una clave interna única para recuperar el mismo pedido si se reintenta después de crearlo, y bloquea cambios del carrito mientras procesa. Esto evita duplicar pedidos en los reintentos cubiertos, pero no constituye una transacción que bloquee cambios concurrentes en variantes; esa limitación se conserva explícitamente.

## Dependencias y seguridad

Las dependencias del backend se gestionan mediante `package.json` y `package-lock.json`.

Para comprobar si existen vulnerabilidades conocidas en las dependencias instaladas:

```bash
npm audit
```

El archivo `package.json` incluye una configuración `overrides` para actualizar las dependencias transitivas `glob` y `minimatch` utilizadas por `swagger-jsdoc`.

Esta configuración permite corregir las vulnerabilidades detectadas sin eliminar Swagger ni sustituir la librería de documentación.

Las versiones forzadas mediante `overrides` deben revisarse cuando se actualice `swagger-jsdoc`, comprobando su compatibilidad y el funcionamiento de la documentación.

No se recomienda ejecutar `npm audit fix --force` sin revisar previamente los cambios propuestos, ya que podría introducir incompatibilidades entre dependencias.

## Pruebas

El backend dispone de pruebas unitarias y de integración que utilizan el sistema de pruebas nativo de Node.js (`node:test`).

Las pruebas de integración utilizan una instancia local de MongoDB y una base de datos independiente de la utilizada durante el desarrollo.

### Configuración del entorno de pruebas

Antes de ejecutar las pruebas:

1. Tener instaladas las dependencias mediante `npm install`.
2. Tener MongoDB local en ejecución.
3. Copiar `.env.test.example` a `.env.test`.
4. Comprobar que la configuración corresponde exclusivamente al entorno de pruebas.

En Windows PowerShell, desde el directorio `backend`:

```powershell
Copy-Item .env.test.example .env.test
```

Este comando solo es necesario cuando todavía no existe el archivo `.env.test`.

La configuración del entorno de pruebas es la siguiente:

```dotenv
# Entorno de ejecución de las pruebas.
NODE_ENV=test

# Base de datos local exclusiva para las pruebas de integración.
# Los tests pueden eliminar completamente esta base de datos.
MONGODB_TEST_URI=mongodb://127.0.0.1:27017/fixly_test_db
MONGODB_URI=mongodb://127.0.0.1:27017/fixly_test_db

# Configuración de autenticación exclusiva para las pruebas.
JWT_SECRET=fixly-test-secret-not-for-production
JWT_EXPIRES_IN=1h
AUTH_DISABLED=false

# Impedir el reinicio destructivo mediante el seed.
ALLOW_DESTRUCTIVE_SEED_RESET=false
```

El archivo `.env.test` es independiente de `.env` y está excluido del control de versiones mediante el `.gitignore` general del proyecto.

El archivo `.env.test.example` sí se incluye en el repositorio para facilitar la configuración a otros desarrolladores.

La clave JWT de ejemplo es exclusiva para las pruebas y no debe utilizarse en desarrollo ni en producción.

### Protección de la base de datos

**Advertencia:** las pruebas de integración pueden crear y eliminar completamente la base de datos de pruebas, incluidas sus colecciones y documentos.

No se debe utilizar una base de datos que contenga información que se quiera conservar.

Para reducir el riesgo de utilizar accidentalmente la base de datos de desarrollo o producción, se incorpora una validación previa mediante el archivo:

```text
scripts/validate-test-env.js
```

El script comprueba las siguientes condiciones:

- `NODE_ENV` debe ser `test`.
- `MONGODB_TEST_URI` debe estar definida.
- `MONGODB_URI` y `MONGODB_TEST_URI` deben coincidir.
- La conexión debe utilizar el protocolo `mongodb:`.
- El servidor de MongoDB debe ser local.
- El nombre de la base de datos debe comenzar por `fixly_test_` y ajustarse al patrón permitido.
- La URI no debe contener credenciales, parámetros adicionales ni fragmentos.
- `ALLOW_DESTRUCTIVE_SEED_RESET` debe ser `false`.

Si alguna de estas condiciones no se cumple, el script finaliza con un código de error y npm cancela la ejecución de las pruebas.

La validación no establece conexiones con MongoDB ni modifica datos.

Las variables de entorno previamente definidas en el sistema tienen prioridad sobre las cargadas mediante `--env-file`. Por este motivo, se valida la configuración efectiva del proceso antes de ejecutar las pruebas.

Esta protección constituye una medida adicional de seguridad y no sustituye las comprobaciones realizadas por las propias pruebas de integración ni el aislamiento de las bases de datos.

### Validación independiente del entorno

Para comprobar únicamente la configuración, sin ejecutar las pruebas:

```bash
npm run pretest
```

Si la configuración es correcta, se mostrará:

```text
[TEST] Entorno de pruebas validado correctamente.
```

Si existe algún problema, se mostrará el motivo por el que se ha cancelado la ejecución.

### Ejecución de las pruebas

Desde el directorio `backend`:

```bash
npm test
```

Este comando ejecuta automáticamente la validación previa y, si se supera, inicia las pruebas unitarias y de integración.

Los scripts correspondientes de `package.json` son:

```json
"pretest": "node --env-file=.env.test scripts/validate-test-env.js",
"test": "node --env-file=.env.test --test --test-concurrency=1"
```

La opción `--test-concurrency=1` permite ejecutar los archivos de pruebas secuencialmente, evitando interferencias entre las pruebas de integración que comparten la misma base de datos temporal.

No se recomienda ejecutar directamente `node --test`, ya que de esta forma se omite la validación automática de `pretest`.

No es necesario arrancar manualmente el backend mediante `npm run dev` para ejecutar las pruebas.

### Cobertura de código

## Integridad referencial final

Los borrados lógicos de Category, Service, Variant, Role y User conservan sus documentos relacionados. Category solo puede borrarse sin servicios no eliminados; Service solo sin variantes no eliminadas. Restaurar exige padres existentes y no eliminados. Roles esenciales y cuenta propia/último administrador están protegidos en backend y frontend.

Las sesiones usan `tokenVersion` y se invalidan al desactivar, borrar o cambiar efectivamente el rol de un usuario. La base standalone no ofrece garantías transaccionales entre colecciones. La guía completa está en [Integridad referencial](../docs/integridad-referencial.md).

Para ejecutar las pruebas y obtener un informe de cobertura:

```bash
npm test -- --experimental-test-coverage
```

El informe incluye información sobre:

- Porcentaje de líneas ejecutadas.
- Porcentaje de ramas ejecutadas.
- Porcentaje de funciones ejecutadas.
- Líneas de código no cubiertas.
- Cobertura individual de los archivos incluidos en el informe.

La cobertura permite identificar partes del código que necesitan pruebas adicionales, aunque un porcentaje elevado no garantiza por sí solo la ausencia de errores o vulnerabilidades.

### Guardar los resultados de las pruebas

En Windows PowerShell, se puede guardar la salida de las pruebas en un archivo de texto:

```powershell
npm test 2>&1 | Tee-Object -FilePath tests-result.txt
```

Para guardar los resultados junto con el informe de cobertura:

```powershell
npm test -- --experimental-test-coverage 2>&1 | Tee-Object -FilePath tests-coverage.txt
```

No es necesario ejecutar ambos comandos. El segundo incluye tanto los resultados de las pruebas como la información de cobertura.

Los archivos generados:

- `tests-result.txt`
- `tests-coverage.txt`

están excluidos del control de versiones mediante el `.gitignore` general del proyecto.

### Áreas cubiertas por las pruebas

Las pruebas existentes incluyen, entre otras, las siguientes funcionalidades:

- Autenticación y autorización por roles.
- Registro e inicio de sesión.
- Revocación de tokens JWT.
- Invalidación de sesiones tras cambiar la contraseña.
- Gestión de usuarios, roles y trabajadores.
- Gestión de perfiles y avatares.
- Selección del perfil predeterminado.
- Gestión de categorías, servicios y variantes.
- Generación automática de SKU.
- Gestión y visibilidad de imágenes.
- Catálogo público.
- Home, Shop List y Shop Detail.
- Validación de filtros, búsqueda, ordenación y paginación.
- Carrito y checkout.
- Gestión de pedidos.
- Migraciones del catálogo.
- Documentación Swagger.
- Validación de datos y tratamiento de errores.

### Última ejecución completa verificada

En la ejecución completa con cobertura realizada antes de incorporar el script `pretest`, se obtuvieron los siguientes resultados:

| Indicador | Resultado |
| --- | ---: |
| Pruebas superadas | 80 |
| Pruebas fallidas | 0 |
| Pruebas omitidas | 0 |
| Pruebas canceladas | 0 |
| Cobertura de líneas | 89,51 % |
| Cobertura de ramas | 72,99 % |
| Cobertura de funciones | 80,38 % |

Estos porcentajes corresponden a los archivos incluidos en el informe de cobertura de dicha ejecución y pueden variar conforme evolucione el proyecto.

Posteriormente se incorporó el script de validación previa del entorno, cuyo funcionamiento se comprobó de forma independiente mediante `npm run pretest`, tanto con una configuración incompleta como con una configuración válida.

La ejecución completa de las pruebas no se ha repetido después de incorporar esta validación previa.