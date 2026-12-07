# Fixly Frontend

Frontend React + Vite para gestionar el catálogo de servicios de Fixly.

El contrato de Service y la explicación de los cambios de la fase 1 están en
[la documentación del catálogo](../docs/catalogo-publico.md).

## Arranque

1. Arranca el backend principal en el puerto 3000.
2. Arranca el backend IA en el puerto 3001.
3. Arranca el API Gateway en el puerto 8080.
4. Ejecuta `npm install` desde el directorio frontend.
5. Ejecuta `npm run dev`.
6. Abre `http://localhost:4200`.

### Variables de entorno

- `VITE_API_URL=http://localhost:8080/api`
- `VITE_AI_API_URL=http://localhost:8080/api/ai`

### Comunicación con el API Gateway

El frontend centraliza las peticiones a las API de Fixly a través
del API Gateway, utilizando dos instancias independientes de Axios:

- `apiService.js`: comunicación con el backend principal,
  gestión del Bearer Token y autenticación.
- `aiApiService.js`: comunicación con el backend IA,
  sin autenticación y con un tiempo de espera superior.

Ambas instancias comparten la normalización de errores mediante
`errorHandler.js`.

## Home pública

`/` muestra las categorías disponibles mediante `GET /api/home/categories`,
sin exigir sesión. Si la petición falla se puede reintentar; las categorías sin
imagen o con una imagen inaccesible muestran una alternativa.

Tras iniciar sesión, CLIENT vuelve a `/` y ADMIN accede a `/services`. Desde la
navegación pública, ambos pueden abrir su cuenta y perfiles; ADMIN también puede
volver al panel. El cierre de sesión confirmado regresa a `/`. Las categorías
enlazan a Shop List con la categoría seleccionada.

Para probar el renderizado de Home y la navegación por rol desde `frontend`:

```powershell
node --test test/home-public.render.test.js
```

## Shop List

`/shop` muestra servicios públicos y permite filtrar por categorías, búsqueda y
precio, ordenar y paginar. Los filtros aplicados viven en la URL y admiten los
botones de navegación del navegador. Los límites de precio se adaptan a las
categorías y la búsqueda; se aplican mediante el botón de precio. Una URL
inválida muestra un error y permite limpiar los filtros sin corregirla sola.

Cada tarjeta enlaza a su detalle y conserva los filtros en la dirección. Para
ejecutar las pruebas de Shop desde `frontend`:

```powershell
node --test test/shop-query.test.js test/shop-list.render.test.js
```

## Shop Detail

`/shop/:slug` consulta detalle y variantes públicas, muestra la galería y permite
seleccionar una modalidad en la pantalla. La selección es temporal: el contrato
público no incluye IDs de variantes y no se conecta al carrito. Al volver al
listado se conservan los filtros y la página incluidos en la dirección.

Desde `frontend`, `node --test test/shop-detail.render.test.js` comprueba las
consultas y el renderizado. Prueba también en el navegador la galería, la
selección, el retorno, errores y presentación móvil.

## Agentes de inteligencia artificial

Shop Detail incorpora dos agentes de inteligencia artificial
que utilizan el contexto del servicio y sus variantes disponibles.

### Asistente de servicios

- Generación automática de cinco preguntas frecuentes y sus respuestas.
- Chat interactivo para resolver dudas sobre el servicio.
- Límite de cinco consultas personalizadas por sesión de chat.
- Posibilidad de reiniciar la conversación.

Endpoints:

- `POST /api/ai/faq`
- `POST /api/ai/chat`

### Asesor de servicios

- Generación automática de tres recomendaciones personalizadas.
- Recomendaciones basadas en el servicio y sus variantes.

Endpoint:

- `POST /api/ai/recommendations`

### Integración

Ambos agentes utilizan `aiApiService.js` para comunicarse con
el backend IA a través del API Gateway.

Gestionan de forma independiente los estados de carga, error
y reintento. Si el backend IA no está disponible, el catálogo
y el detalle del servicio pueden seguir funcionando.

Las respuestas de los agentes son orientativas y no sustituyen
la información comercial del catálogo.

## Registro público de clientes

`/register` permite crear una cuenta de cliente mediante el endpoint existente
`POST /api/auth/register`, a través de `apiService` y el API Gateway. El servidor
asigna el rol CLIENT. Tras recibir el JWT, el frontend consulta `/auth/me` y solo
guarda el token en `sessionStorage` cuando el servidor confirma la identidad y
el rol. Si la verificación falla después de crear la cuenta, se indica iniciar
sesión en vez de enviar de nuevo el registro.

La navegación muestra «Crear cuenta» solo cuando la sesión es anónima. Reglas,
errores y detalles del flujo están en [la guía técnica de registro](../docs/registro-clientes.md).
Las pruebas focales se ejecutan desde `frontend` con:

```powershell
node --test --test-concurrency=1 test/register-form.test.js test/home-public.render.test.js
```
