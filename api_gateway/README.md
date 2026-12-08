# Fixly - API Gateway

API Gateway de la plataforma Fixly, desarrollado con Node.js,
Express y http-proxy-middleware.

Actúa como punto de entrada centralizado para las peticiones
del frontend, distribuyéndolas entre el backend principal
y el backend de inteligencia artificial.

## 1. Objetivos

- Centralizar el acceso a los backends desde el frontend.
- Separar las responsabilidades de los distintos servidores.
- Centralizar la configuración de CORS.
- Incorporar cabeceras básicas de seguridad.
- Reenviar correctamente la IP del cliente.
- Gestionar los errores de conexión y tiempos de espera.
- Mantener independientes los backends.
- Facilitar la incorporación de nuevos servicios en el futuro.

## 2. Arquitectura

```text
                    Frontend React
                    localhost:4200
                          |
                          v
                     API Gateway
                    localhost:8080
                          |
             +------------+------------+
             |                         |
             v                         v
      Backend principal            Backend IA
       localhost:3000            localhost:3001
             |                         |
             v                         v
          MongoDB               Proveedor de IA
                               Groq / OpenRouter
```

El frontend realiza sus peticiones a través del API Gateway.

El Gateway determina el backend de destino según la ruta
solicitada y reenvía la petición mediante un proxy HTTP.

No contiene lógica de negocio, no accede directamente a
MongoDB y no realiza llamadas a los proveedores de IA.

Cada backend conserva sus propias responsabilidades,
validaciones y mecanismos de gestión de errores.

## 3. Tecnologías

| Tecnología | Responsabilidad |
|---|---|
| Node.js | Entorno de ejecución |
| Express | Servidor HTTP y middlewares |
| http-proxy-middleware | Reenvío de peticiones HTTP |
| Helmet | Cabeceras de seguridad |
| CORS | Control de acceso entre orígenes |
| node:test | Pruebas automatizadas |
| node:assert | Validación de resultados de pruebas |

El proyecto utiliza JavaScript con módulos ES (ES Modules).

## 4. Requisitos

- Node.js 22 o superior.
- npm.
- Backend principal de Fixly.
- Backend de inteligencia artificial de Fixly.

Para ejecutar las pruebas automatizadas no es necesario
tener los backends reales ni MongoDB en funcionamiento.

## 5. Instalación

Desde la carpeta `api_gateway`:

```bash
npm install
```

Crear el archivo `.env` a partir de `.env.example`.

En PowerShell:

```powershell
Copy-Item .env.example .env
```

Revisar las variables de entorno antes de iniciar el servidor.

## 6. Configuración

### Variables de entorno

```dotenv
HOST=127.0.0.1
PORT=8080

FRONTEND_ORIGIN=http://localhost:4200

BACKEND_URL=http://127.0.0.1:3000
BACKEND_IA_URL=http://127.0.0.1:3001

BACKEND_TIMEOUT_MS=30000
BACKEND_IA_TIMEOUT_MS=63000
```

| Variable | Valor predeterminado | Descripción |
|---|---|---|
| HOST | 127.0.0.1 | Dirección de escucha |
| PORT | 8080 | Puerto del Gateway |
| FRONTEND_ORIGIN | http://localhost:4200 | Origen autorizado mediante CORS |
| BACKEND_URL | http://127.0.0.1:3000 | Dirección del backend principal |
| BACKEND_IA_URL | http://127.0.0.1:3001 | Dirección del backend IA |
| BACKEND_TIMEOUT_MS | 30000 | Timeout del proxy principal en milisegundos |
| BACKEND_IA_TIMEOUT_MS | 63000 | Timeout del proxy IA en milisegundos |

La configuración se centraliza en `src/config/env.js`.

Este archivo valida:

- Que los puertos y tiempos de espera sean enteros positivos.
- Que el puerto no supere 65535.
- Que las direcciones configuradas sean orígenes HTTP o HTTPS válidos.
- Que las direcciones no incluyan credenciales, rutas adicionales,
  parámetros de consulta ni fragmentos.

El archivo `.env` contiene la configuración local y no debe
incluirse en el repositorio Git.

El archivo `.env.example` sirve como plantilla de configuración.

## 7. Arranque del servidor

### Modo desarrollo

```bash
npm run dev
```

Utiliza el modo watch de Node.js para reiniciar el servidor
cuando se modifican los archivos del proyecto.

### Modo normal

```bash
npm start
```

### Comprobar el funcionamiento

Acceder a:

http://localhost:8080/health

Respuesta esperada:

```json
{
  "status": "ok",
  "service": "api-gateway"
}
```

Código HTTP: `200 OK`.

Este endpoint comprueba exclusivamente la disponibilidad
del API Gateway.

No verifica el estado de los backends, MongoDB ni los
proveedores de inteligencia artificial.

## 8. Estructura del proyecto

```text
api_gateway/
├── src/
│   ├── config/
│   │   └── env.js
│   ├── proxies/
│   │   ├── proxy.factory.js
│   │   ├── backend.proxy.js
│   │   └── ai.proxy.js
│   ├── app.js
│   └── server.js
├── test/
│   ├── helpers/
│   │   └── test-server.js
│   ├── client-ip.test.js
│   ├── forwarding.test.js
│   ├── routing.test.js
│   ├── security.test.js
│   └── timeout.test.js
├── .env
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

### Responsabilidad de los archivos

| Archivo | Responsabilidad |
|---|---|
| server.js | Arranque del servidor HTTP |
| app.js | Construcción y configuración de Express |
| config/env.js | Lectura y validación de variables de entorno |
| proxies/proxy.factory.js | Configuración común de los proxies y gestión de errores |
| proxies/backend.proxy.js | Enrutamiento al backend principal |
| proxies/ai.proxy.js | Enrutamiento al backend IA |
| test/helpers/test-server.js | Arranque y cierre de servidores simulados |
| test/*.test.js | Pruebas automatizadas |

La separación entre `app.js` y `server.js` permite crear
instancias de la aplicación con configuraciones diferentes,
facilitando las pruebas automatizadas.

## 9. Enrutamiento

El Gateway distribuye las peticiones según su ruta.

| Ruta | Destino |
|---|---|
| /health | API Gateway |
| /api | Backend principal |
| /api/* | Backend principal, excepto rutas de IA |
| /api/ai | Backend IA |
| /api/ai/* | Backend IA |
| Otras rutas | Error 404 del Gateway |

El proxy de inteligencia artificial se registra antes que
el proxy del backend principal.

Además, el filtro del backend principal excluye expresamente
las rutas correspondientes a inteligencia artificial.

Esto evita que una petición destinada al backend IA sea
procesada por el backend principal.

Los filtros distinguen los segmentos completos de las rutas.

Por ejemplo, `/api/air` pertenece al backend principal,
no al backend IA.

### Ejemplos

| Petición al Gateway | Destino |
|---|---|
| GET /api/home/categories | Backend principal |
| GET /api/shop/services | Backend principal |
| POST /api/auth/login | Backend principal |
| POST /api/auth/register | Backend principal |
| POST /api/ai/faq | Backend IA |
| POST /api/ai/chat | Backend IA |
| POST /api/ai/recommendations | Backend IA |

No se realizan reescrituras de las rutas de la API.

## 10. Funcionamiento de los proxies

La función `createProxy()` de `proxy.factory.js` centraliza
la configuración compartida de los proxies.

Recibe los siguientes parámetros:

| Parámetro | Descripción |
|---|---|
| name | Nombre identificativo del backend |
| target | Dirección del servidor de destino |
| pathFilter | Función que determina las rutas aceptadas |
| timeout | Tiempo de espera del proxy |

Cada proxy proporciona su propia configuración y reutiliza
la implementación común.

### Flujo de una petición

1. El frontend realiza una petición al Gateway.
2. El Gateway elimina las cabeceras de proxy no confiables.
3. Se aplican los middlewares de seguridad y CORS.
4. Se inicia el registro de la petición.
5. Se identifica el backend correspondiente.
6. Se reenvía la petición mediante el proxy HTTP.
7. El backend procesa la petición.
8. El Gateway transmite la respuesta al cliente.
9. Se registra el estado HTTP y la duración de la petición.

Las peticiones preflight de CORS pueden finalizar antes
de llegar a los proxies.

### Información reenviada

El Gateway conserva:

- La ruta solicitada.
- El método HTTP.
- Los parámetros de consulta.
- El cuerpo de la petición.
- La cabecera Authorization.
- Los códigos de respuesta del backend.
- El contenido de la respuesta.

No se utiliza `express.json()` en el Gateway.

El cuerpo de la petición se transmite al backend sin
consumir previamente su flujo de datos.

Cada backend es responsable de interpretar y validar
el contenido recibido.

### Opciones del proxy

- `changeOrigin: true`: adapta la cabecera Host al servidor
  de destino.
- `xfwd: true`: incorpora las cabeceras X-Forwarded-*.
- `proxyTimeout`: configura el tiempo de espera de la
  petición saliente.

## 11. Integración con el frontend

El frontend utiliza dos instancias HTTP independientes:

- `apiService.js`: comunicación con el backend principal.
- `aiApiService.js`: comunicación con el backend IA.

Ambas realizan sus peticiones a través del API Gateway.

Configuración del archivo `.env` del frontend:

```dotenv
VITE_API_URL=http://localhost:8080/api
VITE_AI_API_URL=http://localhost:8080/api/ai
```

No es necesario unificar ambas instancias de Axios.

La separación permite mantener configuraciones independientes,
especialmente los tiempos de espera y el tratamiento de las
peticiones de inteligencia artificial.

## 12. Documentación Swagger

La documentación Swagger continúa siendo responsabilidad
de cada backend.

El Gateway permite acceder a ambas documentaciones sin
generar una especificación OpenAPI propia.

### Acceso mediante el Gateway

| Documentación | URL |
|---|---|
| Backend principal | http://localhost:8080/api/docs |
| Backend IA | http://localhost:8080/api/ai/docs |

Las reglas de integridad aplicadas por los backends están documentadas en [Integridad referencial](../docs/integridad-referencial.md).

### Acceso directo durante el desarrollo

| Documentación | URL |
|---|---|
| Backend principal | http://localhost:3000/api/docs |
| Backend IA | http://localhost:3001/api/docs |

Las especificaciones utilizan direcciones relativas al
origen desde el que se accede a Swagger.

Esto permite ejecutar las peticiones mediante Try it out
tanto desde el Gateway como directamente desde los backends.

En el backend principal, la variable opcional
`SWAGGER_SERVER_URL` permite sobrescribir este comportamiento.

Para mantener el funcionamiento desde ambos accesos,
debe conservarse la configuración relativa predeterminada.

## 13. Seguridad

### 13.1. Helmet

El Gateway utiliza Helmet para incorporar cabeceras
de seguridad HTTP.

Entre ellas:

- Content-Security-Policy.
- X-Content-Type-Options.
- X-Frame-Options.

También elimina la cabecera X-Powered-By de Express
en sus propias respuestas.

Los backends mantienen sus propios middlewares de seguridad.

Las respuestas reenviadas pueden incluir cabeceras
establecidas por el backend correspondiente.

### 13.2. Centralización de CORS

La configuración de CORS se encuentra exclusivamente
en el API Gateway.

El origen autorizado se establece mediante:

```dotenv
FRONTEND_ORIGIN=http://localhost:4200
```

Los backends no necesitan configurar sus propios
middlewares CORS.

El Gateway también gestiona las peticiones preflight
realizadas por el navegador mediante el método OPTIONS.

CORS no es un mecanismo de autenticación ni impide
por sí mismo el acceso directo a una API.

Cuando el origen de una petición no coincide con el
autorizado, el navegador impide que la aplicación
solicitante acceda a la respuesta.

### 13.3. Autenticación y autorización

El Gateway no valida directamente los tokens JWT.

La cabecera Authorization se reenvía al backend
correspondiente.

El backend principal conserva la responsabilidad de:

- Validar los tokens JWT.
- Comprobar la identidad del usuario.
- Gestionar la revocación de tokens.
- Comprobar los roles y permisos.
- Proteger los recursos privados.

El Gateway no sustituye los mecanismos de autenticación
y autorización de los backends.

### 13.4. Protección frente a la manipulación de IP

El Gateway se configura como punto de entrada de
las peticiones y no confía en proxies anteriores.

```javascript
app.set("trust proxy", false);
```

Antes de reenviar una petición, elimina las siguientes
cabeceras que podrían haber sido manipuladas:

- X-Forwarded-For.
- X-Forwarded-Host.
- X-Forwarded-Proto.
- X-Forwarded-Port.
- X-Real-IP.
- Forwarded.

Posteriormente, el proxy genera las cabeceras
X-Forwarded-* mediante la opción `xfwd: true`.

Esto evita que el cliente pueda establecer directamente
una IP falsa mediante las cabeceras eliminadas.

El backend IA utiliza:

```javascript
app.set("trust proxy", "loopback");
```

De esta forma puede obtener la IP reenviada por el
Gateway mediante `req.ip`.

Esto es especialmente importante para el middleware
de limitación de peticiones del backend IA.

Las cabeceras reenviadas no constituyen una prueba
de identidad ni un mecanismo de autenticación.

Por ejemplo, X-Forwarded-Host se genera a partir de
la cabecera Host recibida en la petición original.

### 13.5. Restricción de conexiones

El Gateway y los dos backends escuchan de forma
predeterminada en la dirección:

```text
127.0.0.1
```

Esto restringe las conexiones a la máquina local.

Durante el desarrollo se mantiene la posibilidad de
acceder directamente a los backends mediante Postman
o Swagger.

Esta configuración no impide que otros procesos de
la misma máquina accedan directamente a los backends.

La confianza en loopback del backend IA tampoco permite
distinguir al Gateway de cualquier otro proceso local.

## 14. Gestión de errores

El Gateway diferencia entre los errores devueltos
por los backends y los errores de comunicación.

### 14.1. Errores devueltos por los backends

Si un backend procesa una petición y devuelve un
error HTTP, el Gateway transmite su respuesta.

Por ejemplo:

| Código | Significado |
|---|---|
| 400 | Petición incorrecta |
| 401 | Usuario no autenticado |
| 403 | Acceso no autorizado |
| 404 | Recurso no encontrado |
| 429 | Demasiadas peticiones |
| 500 | Error interno del backend |

El Gateway no sustituye estos errores por un 502.

### 14.2. Backend no disponible

Cuando no es posible establecer una conexión con
el backend o la conexión se interrumpe inesperadamente,
el Gateway devuelve:

```text
502 Bad Gateway
```

Ejemplo:

```json
{
  "message": "No se pudo contactar con Backend IA."
}
```

La indisponibilidad de un backend no debe impedir
que el Gateway siga procesando peticiones destinadas
al otro backend.

### 14.3. Tiempo de espera agotado

Cuando la petición saliente supera el timeout del
proxy antes de enviar una respuesta al cliente,
el Gateway devuelve:

```text
504 Gateway Timeout
```

Ejemplo:

```json
{
  "message": "Tiempo de espera de Backend IA agotado."
}
```

### 14.4. Diferenciación entre timeout y desconexión

La dependencia interna utilizada por
http-proxy-middleware puede generar un error ECONNRESET
al cancelar una conexión por timeout.

Sin embargo, ECONNRESET también puede producirse
cuando un backend interrumpe inesperadamente una conexión.

Por tanto, no es correcto interpretar todos los errores
ECONNRESET como timeouts.

Para resolver este problema, `proxy.factory.js` utiliza
un WeakSet que registra las peticiones cuyo evento
timeout ha sido detectado.

El funcionamiento es el siguiente:

1. Se registra un listener para el evento timeout
   de la petición saliente.
2. Si se produce el evento, se registra la petición
   original en el WeakSet.
3. Cuando se produce un error de comunicación,
   se comprueba si la petición estaba registrada.
4. Si se ha detectado un timeout, se devuelve 504.
5. En caso contrario, se devuelve 502, salvo que
   el código de error identifique directamente un timeout.

También se reconocen los códigos:

- ETIMEDOUT.
- ESOCKETTIMEDOUT.

WeakSet permite mantener referencias débiles a las
peticiones sin impedir su liberación por el recolector
de basura de JavaScript.

No se ha modificado el código de las dependencias externas.

Este comportamiento se ha comprobado con:

- http-proxy-middleware 4.2.2.
- httpxy 0.5.6.

### 14.5. Respuestas iniciadas

Si las cabeceras de la respuesta ya se han enviado
o la respuesta está destruida, no se intenta enviar
una nueva respuesta JSON de error.

En este caso se destruye la conexión de respuesta.

Esto evita intentar modificar una respuesta HTTP
que ya no puede enviarse correctamente.

### 14.6. Rutas no reconocidas

Cuando una petición no corresponde a ningún proxy
ni a una ruta propia del Gateway, se devuelve:

```text
404 Not Found
```

```json
{
  "message": "Ruta no encontrada en el API Gateway."
}
```

## 15. Tiempos de espera

Los tiempos de espera se configuran de forma
independiente para cada backend.

| Componente | Timeout configurado |
|---|---:|
| Axios del backend principal | 15 segundos |
| Axios del backend IA | 65 segundos |
| Proxy del backend principal | 30 segundos |
| Proxy del backend IA | 63 segundos |

El backend IA dispone de un tiempo de espera superior
debido a la naturaleza de las peticiones a proveedores
de inteligencia artificial.

Su configuración contempla también la posibilidad
de realizar un segundo intento ante determinados errores.

El timeout del proxy controla la espera de la conexión
saliente según el comportamiento de la librería HTTP.

No debe interpretarse como una garantía absoluta de
duración máxima de toda la operación.

En el backend principal, el frontend puede cancelar
una petición antes de que se alcance el timeout
configurado en el Gateway.

El Gateway no realiza reintentos automáticos de las
peticiones reenviadas.

## 16. Registro de peticiones

El Gateway incorpora un registro básico de las
peticiones HTTP que alcanzan su middleware de logging.

Ejemplo:

```text
[Gateway] GET /api/home/categories - 200 - 12 ms
[Gateway] POST /api/ai/faq - 200 - 106 ms
[Gateway] GET /api/services - 502 - 8 ms
```

Cada registro contiene:

- Método HTTP.
- Ruta solicitada.
- Código de respuesta.
- Duración en milisegundos.

Los errores de comunicación incluyen el nombre
del backend afectado y el código de error.

```text
[Gateway][Backend IA] GET ECONNREFUSED
[Gateway][Backend principal] GET ECONNRESET
```

No se registran los cuerpos de las peticiones,
los tokens JWT ni las claves de los proveedores de IA.

Las peticiones preflight resueltas directamente por
CORS pueden no aparecer en el registro.

El registro de peticiones completadas utiliza el
evento finish de la respuesta HTTP.

## 17. Pruebas automatizadas

El proyecto utiliza el sistema de pruebas integrado
en Node.js.

No requiere Jest, Supertest ni otras dependencias
adicionales para ejecutar las pruebas.

### 17.1. Entorno de pruebas

Las pruebas utilizan servidores HTTP simulados
creados mediante Express.

Estos servidores permiten comprobar el funcionamiento
real de los proxies sin depender de los backends reales.

Las pruebas:

- No utilizan MongoDB.
- No modifican los datos de Fixly.
- No realizan llamadas a proveedores de IA.
- No consumen tokens de inteligencia artificial.
- No necesitan credenciales reales.
- No modifican el archivo .env.
- No requieren detener los servidores de desarrollo.
- Utilizan puertos locales asignados automáticamente.

### 17.2. Utilidades compartidas

El archivo `test/helpers/test-server.js` proporciona
la función `startTestServer()`.

Esta función permite:

- Iniciar una aplicación en un puerto libre.
- Obtener su dirección HTTP.
- Registrar el cierre automático del servidor.
- Liberar las conexiones utilizadas.
- Evitar intentar cerrar nuevamente servidores
  que ya se encuentran cerrados.

Se utiliza para evitar duplicidades en los archivos
de pruebas.

### 17.3. Ejecutar todas las pruebas

Desde la carpeta `api_gateway`:

```bash
npm test
```

El script de pruebas selecciona los archivos
`test/*.test.js`, excluyendo las utilidades auxiliares.

### 17.4. Ejecutar pruebas individuales

```bash
node --test test/routing.test.js
node --test test/forwarding.test.js
node --test test/security.test.js
node --test test/client-ip.test.js
node --test test/timeout.test.js
```

### 17.5. Pruebas de enrutamiento

Archivo: `test/routing.test.js`.

Comprueba:

1. Funcionamiento del health check.
2. Enrutamiento al backend principal.
3. Enrutamiento al backend IA.
4. Diferenciación de rutas con prefijos similares.
5. Respuesta 404 para rutas ajenas a la API.

Total: 5 pruebas.

### 17.6. Pruebas de reenvío

Archivo: `test/forwarding.test.js`.

Comprueba:

1. Conservación de los parámetros de consulta.
2. Conservación del cuerpo JSON y del método HTTP.
3. Conservación de la cabecera Authorization.
4. Reenvío del cuerpo JSON al backend IA.
5. Conservación de errores HTTP del backend.

Total: 5 pruebas.

### 17.7. Pruebas de seguridad

Archivo: `test/security.test.js`.

Comprueba:

1. Autorización del origen configurado mediante CORS.
2. No autorización de otros orígenes.
3. Gestión de peticiones preflight.
4. Aplicación de cabeceras básicas de Helmet.

Total: 4 pruebas.

### 17.8. Pruebas de identificación del cliente

Archivo: `test/client-ip.test.js`.

Comprueba:

1. Reenvío correcto de la IP del cliente local.
2. Eliminación de cabeceras de proxy manipuladas
   en ambos backends.

Total: 2 pruebas.

### 17.9. Pruebas de errores de conexión

Archivo: `test/timeout.test.js`.

Comprueba:

1. Respuesta 504 cuando se supera el timeout.
2. Respuesta 502 cuando el backend interrumpe
   inesperadamente una conexión.
3. Continuidad del backend principal y del Gateway
   cuando el backend IA no está disponible.

Total: 3 pruebas.

### 17.10. Resultados

Última ejecución conjunta verificada: 7 de diciembre de 2026.

| Grupo de pruebas | Superadas | Fallidas |
|---|---:|---:|
| Enrutamiento | 5 | 0 |
| Reenvío de peticiones | 5 | 0 |
| Seguridad y CORS | 4 | 0 |
| Identificación del cliente | 2 | 0 |
| Timeouts y errores de conexión | 3 | 0 |
| **Total** | **19** | **0** |

Tiempo de ejecución aproximado: 4,23 segundos.

El comando de pruebas selecciona exclusivamente los
archivos terminados en .test.js, excluyendo las
utilidades auxiliares.

### 17.11. Cobertura de código

Para obtener el informe de cobertura, ejecutar desde
la carpeta api_gateway:

```powershell
node --test --experimental-test-coverage --test-coverage-include="src/**/*.js" "test/*.test.js"
```

Resultados obtenidos:

| Archivo | Líneas | Ramas | Funciones |
|---|---:|---:|---:|
| app.js | 100 % | 100 % | 100 % |
| config/env.js | 89,87 % | 42,86 % | 100 % |
| proxies/ai.proxy.js | 100 % | 100 % | 100 % |
| proxies/backend.proxy.js | 100 % | 100 % | 100 % |
| proxies/proxy.factory.js | 95,38 % | 83,33 % | 100 % |
| **Total** | **95,79 %** | **83,33 %** | **100 %** |

La cobertura corresponde a los módulos del código fuente
cargados durante las pruebas automatizadas.

El archivo server.js no está incluido en el informe,
ya que las pruebas crean sus propias instancias
de la aplicación mediante createApp().

Se considera que la cobertura obtenida es suficiente
para el alcance actual del proyecto.

## 18. Limitaciones actuales

El API Gateway está diseñado para las necesidades
actuales de la plataforma Fixly.

Actualmente:

- No incorpora balanceo de carga.
- No realiza reintentos automáticos.
- No dispone de circuit breaker.
- No implementa una caché propia.
- No realiza validaciones de negocio.
- No valida directamente los tokens JWT.
- No incorpora un limitador global de peticiones.
- No realiza comprobaciones activas del estado
  de los backends.
- No dispone de un sistema persistente de logs.
- No incorpora métricas avanzadas de monitorización.

La limitación de peticiones de inteligencia artificial
continúa siendo responsabilidad del backend IA.

Las pruebas de identificación del cliente se realizan
mediante conexiones locales y no verifican clientes
con diferentes direcciones IP reales.

La prueba automatizada de indisponibilidad verifica
la caída del backend IA y la continuidad del backend
principal, no el escenario inverso.

Estas limitaciones se documentan para delimitar el
alcance actual del proyecto y facilitar su mantenimiento.

## 19. Decisiones de arquitectura

### Separación de responsabilidades

El Gateway se ocupa de la comunicación, el enrutamiento
y determinadas medidas comunes de seguridad.

Los backends mantienen la lógica de negocio y sus
propias validaciones.

### Configuración centralizada

Las direcciones de los servidores y los tiempos de
espera se configuran mediante variables de entorno.

No es necesario modificar el código para cambiar
los destinos de los proxies.

### Reutilización de código

La configuración compartida de los proxies se
centraliza en `proxy.factory.js`.

Esto facilita el mantenimiento y la incorporación
de nuevos proxies.

### Independencia de los backends

Los dos backends mantienen sus propios procesos,
configuraciones y responsabilidades.

La indisponibilidad de los agentes de inteligencia
artificial no debe impedir el funcionamiento de
las funcionalidades principales de Fixly.

### Pruebas aisladas

Las pruebas utilizan servidores simulados para
comprobar el comportamiento del Gateway sin afectar
a los datos ni a los servicios reales.

## 20. Resumen

El API Gateway proporciona un punto de acceso
centralizado a los servicios de Fixly.

Permite mantener una arquitectura modular, separar
responsabilidades y gestionar de forma común el
enrutamiento, CORS, las cabeceras de proxy y los
errores de comunicación.

Su integración permite que el frontend se comunique
con ambos backends mediante una única dirección
de acceso, manteniendo la independencia funcional
de cada servidor.