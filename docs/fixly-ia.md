# Fixly — Integración de los agentes de inteligencia artificial

Documentación técnica y guía de estudio · 1 de diciembre de 2026

## 1. Objetivo y arquitectura

Fixly incorpora dos agentes orientativos en el detalle público de cada servicio. El asistente genera cinco preguntas frecuentes con sus respuestas y admite preguntas personalizadas. El asesor genera tres recomendaciones. Ninguno contrata servicios, modifica datos ni ejecuta herramientas externas.

```mermaid
flowchart LR
  F[Frontend React :4200] -->|Axios GET| B[Backend principal :3000]
  B --> M[(MongoDB)]
  F -->|Axios POST| I[Backend IA :3001]
  I -->|fetch HTTPS| P[Groq u OpenRouter]
```

El backend principal conserva la autoridad sobre el catálogo. El backend IA es un servidor Express independiente, sin repositorios ni base de datos. Recibe una proyección del catálogo desde el navegador. Esta separación permite que una caída de la IA no impida consultar servicios. También mantiene las claves de los proveedores fuera del navegador.

## 2. Arranque y configuración

Los tres directorios pertenecen al mismo repositorio Git: `frontend`, `backend` y `backend_IA`. Instalar dependencias con `npm install` si todavía no están instaladas. Configurar los respectivos `.env` a partir de sus ejemplos, mantener MongoDB disponible y ejecutar `npm run dev` en tres terminales independientes, una por directorio. El backend IA requiere Node 22 o superior y utiliza módulos ES (`type: module`). Su script de desarrollo es `node --watch --env-file=.env src/server.js`.

Configuración de ejemplo de `backend_IA/.env` (sin secretos):

```dotenv
PORT=3001
HOST=127.0.0.1
CORS_ORIGIN=http://localhost:4200
AI_PROVIDER=groq
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-120b
OPENROUTER_API_KEY=
OPENROUTER_MODEL=openrouter/free
AI_TIMEOUT_MS=30000
AI_CACHE_TTL_MS=86400000
AI_DAILY_LIMIT=40
AI_DEBUG=true
AI_DEBUG_CLEAR_CONSOLE=true
```

Rellenar las claves únicamente en el archivo local. Para cambiar a OpenRouter, modificar `AI_PROVIDER=openrouter` y reiniciar el servidor. No existe conmutación automática. `env.js` rechaza identificadores OpenRouter que no sean `openrouter/free` o terminen en `:free`. Groq valida la sintaxis del modelo, no su tarifa: mantener la cuenta gratuita y verificar las condiciones del proveedor. No subir `.env`, `node_modules` ni `dist` al repositorio. El frontend debe apuntar al backend principal (`VITE_API_URL=http://localhost:3000/api`) y su instancia Axios de IA a `http://127.0.0.1:3001/api/ai` (o localhost equivalente). No introducir claves en variables VITE.

Comprobación: `GET http://127.0.0.1:3001/health` devuelve `ok`, `app`, `provider`, `model`, `configured`. No llama al proveedor: `configured` solo indica presencia de clave. Swagger: `http://127.0.0.1:3001/api/docs`. Colección: `backend_IA/Fixly-IA.postman_collection.json`.

## 3. Mapa de archivos del backend IA

Todas las rutas siguientes son relativas a `backend_IA/src/`.

| Archivo | Responsabilidad |
|---|---|
| `server.js` | Lee configuración, crea aplicación y escucha puerto/host. |
| `config/env.js` | `readConfig`: convierte y valida variables de entorno. |
| `app.js` | Configura Express, CORS, Helmet, JSON, Swagger, dependencias, rutas y errores. |
| `routes/faq.routes.js` | `createFaqRoutes`: POST /faq y /chat. |
| `controllers/faq.controller.js` | `createFaqController`: valida y delega ambas operaciones. |
| `services/faq.service.js` | `createFaqService`: tareas FAQ y chat, parsers y límites de generación. |
| `services/faq.prompt.js` | `buildMessages`: instrucciones específicas del asistente. |
| `routes/recommendations.routes.js` | `createRecommendationsRoutes`: POST /recommendations. |
| `controllers/recommendations.controller.js` | Valida y delega al asesor. |
| `services/recommendations.service.js` | Genera y valida tres recomendaciones. |
| `services/recommendations.prompt.js` | Instrucciones específicas del asesor. |
| `services/shared.prompt.js` | Reglas comunes de comportamiento. |
| `services/ai-runtime.service.js` | `createAiRuntime`: caché, sesiones, cuota, concurrencia, reintentos. |
| `services/provider.service.js` | `createProvider`: comunicación HTTPS con el modelo. |
| `utils/validation.js` | `validateBody`: validación y proyección de entrada. |
| `utils/ai-output.js` | `parseJson`, `text`, `validateItems`: validación de salida. |
| `utils/app-error.js` | Error propio con estado HTTP y posibilidad de reintento. |
| `middlewares/rate-limit.middleware.js` | Límite HTTP por IP. |
| `config/swagger.js` | Contrato OpenAPI. |

### 3.1. Arranque e inyección de dependencias

`server.js` llama a `readConfig()` y después a `createApp(config).listen(...)`. En `app.js`, `createApp(config = readConfig(), complete = createProvider(config))` permite sustituir la comunicación real por una función simulada en tests.

```js
const runtime = createAiRuntime(config, complete);
const faqController = createFaqController(createFaqService(runtime));
const recommendationsController = createRecommendationsController(
  createRecommendationsService(runtime)
);
```

Se crea un único runtime para ambos agentes. Cada agente tiene su propio servicio, controlador y rutas; comparte infraestructura, no instrucciones específicas. Las rutas reciben el controlador como parámetro y los controladores reciben el servicio. Las dependencias se construyen una vez al arrancar, no por petición.

Express aplica CORS al origen configurado, Helmet, desactiva `x-powered-by` y limita JSON a 48 KB. Monta el limitador y ambos routers bajo `/api/ai`. Los errores se convierten centralmente en JSON `{message: ...}`. No hay autenticación de usuario en estas rutas públicas; CORS no sustituye autenticación.

## 4. Contrato HTTP y validación

| Método y ruta | Entrada | Salida 200 |
|---|---|---|
| POST `/api/ai/faq` | Contexto comercial | `{questions: [{question, answer}, ...]}` (5) |
| POST `/api/ai/chat` | Contexto, question, sessionId, history | `{answer: "..."}` |
| POST `/api/ai/recommendations` | Contexto comercial | `{recommendations: [{title, description}, ...]}` (3) |

Ejemplo de contexto (datos ilustrativos basados en la prueba de limpieza vial):

```json
{
  "service": {
    "slug": "limpieza_vial",
    "name": "Limpieza vial",
    "description": "Limpieza en la vía pública",
    "category": {"name": "Limpieza"},
    "priceFrom": 160
  },
  "variants": [
    {"name": "Limpieza vial 12 horas", "description": "", "duration": 720, "price": 300},
    {"name": "Limpieza vial 8 horas", "description": "Limpieza general", "duration": 480, "price": 160}
  ]
}
```

Para chat se añaden al mismo objeto `question: "¿Cuánto dura la opción económica?"`, `sessionId: "sesion_ejemplo_123456"` y `history: []` (o pares de mensajes `{role: "user", content: "..."}` y `{role: "assistant", content: "..."}`).

`validateBody(body, kind)` comprueba objetos, slug con guiones bajos, entre 1 y 30 variantes, precios numéricos finitos >=0, duración >=1, ambos <=10 millones. Limita nombre de servicio y categoría a 200 caracteres, slug a 180, descripción de servicio a 2000, nombre de variante a 120 y descripción de variante a 500. Descripciones ausentes se convierten en cadena vacía. Proyecta solo campos permitidos y recalcula `priceFrom` con `Math.min` sobre variantes. Devuelve `{context}` o `{context, question, history, sessionId}` para chat. Pregunta máximo 300 caracteres; historial máximo 10 mensajes alternos en pares, cada uno máximo 1000; sesión de 16–80 caracteres alfanuméricos, guiones o guiones bajos. No se envían imágenes, SKU ni IDs de usuario. Esto no verifica que los datos aportados por un cliente sean auténticos.

## 5. Recorrido de una FAQ, paso a paso

```mermaid
sequenceDiagram
  participant F as React
  participant R as faq.routes
  participant C as faq.controller
  participant S as faq.service
  participant T as ai-runtime
  participant P as provider
  F->>R: POST /api/ai/faq
  R->>C: generateQuestions(req,res,next)
  C->>C: validateBody(req.body,'faq')
  C->>S: generateQuestions(input)
  S->>S: buildMessages('faq',input)
  S->>T: generate({kind,input,messages,maxTokens,parse})
  alt caché válida
    T-->>S: respuesta guardada
  else generación nueva
    T->>P: complete(messages,maxTokens,details)
    P-->>T: texto JSON del modelo
    T->>T: parseFaq y guardar resultado válido
    T-->>S: objeto validado
  end
  S-->>C: resultado
  C-->>F: res.json(result)
```

El controlador no conoce la API de Groq. Su método `generateQuestions` llama a `validateBody`, espera `service.generateQuestions(input)` y responde con `res.json(result)`. En caso de excepción, `next(error)` delega al middleware central.

El servicio define qué tarea se ejecuta:

```js
return runtime.generate({
  kind: 'faq',
  input,
  messages: buildMessages('faq', input),
  maxTokens: 1800,
  parse: parseFaq
});
```

`parse` es una función pasada como parámetro, no su resultado. El runtime la ejecuta después de recibir texto del proveedor. El chat usa `kind: 'chat'`, `maxTokens: 800`, `parseChat` y `cacheable: false`. El asesor usa `kind: 'recommendations'`, `maxTokens: 1200` y `parseRecommendations`. Así el runtime no necesita conocer los formatos de los agentes.

## 6. Prompts y proveedor

`shared.prompt.js` exporta `base`, una cadena de instrucciones: castellano, servicio actual, contexto como fuente comercial, precios en euros y duración en minutos, reconocer datos desconocidos, no inventar materiales o condiciones, no ejecutar acciones, devolver JSON. Los prompts específicos añaden las tareas y formatos correspondientes. `buildMessages` crea dos mensajes: `system` contiene reglas y tarea; `user` contiene `JSON.stringify` de los datos. El historial y la pregunta se incluyen solo en chat, dentro del mensaje de usuario, no como instrucciones privilegiadas. Esta separación reduce riesgos de manipulación, pero no los elimina.

`createProvider(config, fetchImpl = fetch, logger = console)` devuelve la función asíncrona `complete`. Esta selecciona una URL fija según proveedor (`https://api.groq.com/openai/v1/chat/completions` o `https://openrouter.ai/api/v1/chat/completions`), envía POST con `Authorization: Bearer ...`, modelo, mensajes, `max_tokens`, temperatura 0.3 y `response_format: {type: 'json_object'}`. Para GPT-OSS en Groq añade `reasoning_effort: 'low'`. `AbortSignal.timeout(config.timeout)` limita cada intento. Extrae `data.choices?.[0]?.message?.content`; una respuesta vacía es error reintentable aunque HTTP sea 200.

El texto recibido pasa por `parseJson`, que admite un bloque Markdown exterior, y los parsers específicos. `validateItems` exige exactamente cinco preguntas o tres recomendaciones, títulos/preguntas distintos sin distinguir mayúsculas y campos de texto no vacíos (200 caracteres para título/pregunta, 600 para descripción/respuesta FAQ). Chat admite respuesta hasta 1000. `text` normaliza `€40` a `40 €` sin alterar la cifra. La validación es estructural, no certifica la veracidad comercial. Los límites de longitud sugeridos en los prompts son más restrictivos que algunos límites del parser.

## 7. Runtime: la infraestructura compartida

### 7.1. Caché y consultas simultáneas

`generate` calcula SHA-256 sobre `JSON.stringify([kind, config.provider, config.model, input.context])`. El hash es una clave, no una copia cifrada de los datos. Si cambia un precio, descripción, variante, orden de variantes, modelo o tarea, cambia la clave. `cache` es un Map con valores `{value, expires}`. TTL predeterminado: 24 horas desde la generación; máximo 200 entradas, se elimina la primera clave cuando se alcanza el límite. La expiración se comprueba al consultar la clave. Solo se guardan resultados validados. Chat no usa caché.

`pending` es otro Map: guarda promesas de generaciones FAQ/recomendaciones en curso. Si llega una segunda petición con la misma clave, reutiliza la promesa, evitando duplicar la llamada al modelo. Al finalizar se elimina en `finally`. Es útil también ante efectos duplicados de React en desarrollo.

### 7.2. Sesiones, concurrencia y cuotas

- `sessions`: Map de identificador a `{count, expires}`; cinco consultas personalizadas por sesión, caducidad una hora desde creación, máximo 2000 sesiones. No almacena mensajes. Se purgan sesiones vencidas al procesar chat.
- `active`: máximo tres generaciones simultáneas. Se incrementa antes de ejecutar y se libera en `finally`, incluso ante error. Una espera de reintento mantiene ocupado el cupo.
- `reserveCall`: contador global diario UTC, 40 intentos por defecto. Se reinicia al cambiar la fecha UTC. Cada intento al proveedor reserva una unidad; una FAQ cacheada no consume esta cuota. El contador puede reservarse antes de que exista una llamada efectiva (por ejemplo, si falta clave).
- `rateLimit`: máximo 12 peticiones HTTP por IP en ventana de 60 segundos, hasta 2000 IP registradas; incluye caché y entradas inválidas. Independiente de la cuota diaria.

El chat incrementa su contador de sesión antes de comprobar concurrencia y ejecutar el proveedor. Un error puede consumir una consulta. Reiniciar conversación genera otra sesión; la cuota diaria y el límite IP siguen aplicándose. Todos los contadores y cachés son locales al proceso y se pierden al reiniciar.

### 7.3. Reintentos y diagnóstico

`execute` realiza como máximo dos intentos. Reserva cuota, registra `attempt_started`, ejecuta `parse(await complete(...))` y registra éxito. Ante un `AppError` reintentable y cuota restante, espera 250 ms y repite. Reintenta JSON/estructura inválidos, respuesta vacía, errores de red, timeout y HTTP transitorios 408/500/502/503/504 o 400 con `json_validate_failed`. No reintenta 429, credenciales/permisos/pago ni 400 genérico. El reintento consume otra unidad diaria pero no otra pregunta de sesión. El tiempo total puede superar 60 segundos con dos intentos de 30 segundos y espera.

`AI_DEBUG` activa registros técnicos: requestId, kind, attempt, proveedor, modelo solicitado/real, finishReason, tokens y elapsedMs. No registra claves ni conversaciones completas. `AI_DEBUG_CLEAR_CONSOLE` limpia al iniciar una generación nueva si no hay otra activa; usa secuencias ANSI en terminal real y `logger.clear` en otros entornos. No limpia en caché ni entre reintentos. Los registros no son un historial persistente.

## 8. Integración con el catálogo y React

### 8.1. Datos comerciales existentes

`frontend/src/pages/public/ShopDetail.jsx` obtiene slug mediante `useParams` y search mediante `useLocation`. Llama a `useShopDetail(slug)`. El hook, en `features/shop-detail/useShopDetail.js`, utiliza `Promise.all` para consultar detalle y variantes con `getShopDetail` y `getShopVariants` de `services/shopDetailService.js`. Las llamadas GET son `/api/shopDetail/services/:slug` y `/api/shopDetail/services/:slug/variants` del backend principal. Este utiliza sus rutas, controlador, servicio y repositorio `shop-detail.*.js` para devolver datos comerciales disponibles. El hook cancela esperas obsoletas con AbortController, distingue 404 de otros errores y solo devuelve estado listo para el slug actual.

`ShopDetailView` monta `ShopDetailContent` con `key={slug}` únicamente en estado ready. El componente conserva galería, precio y selección de modalidad. Los agentes reciben `detail` y `variants`, no la modalidad seleccionada: pueden comparar todas las opciones. Cambiar selección no debería regenerar contenido; cambiar servicio desmonta y reinicia el estado.

### 8.2. Archivos incorporados durante la integración

Rutas relativas a `frontend/src/`. Estos archivos se describen según el código incorporado en la conversación posterior al ZIP del frontend.

| Archivo | Función |
|---|---|
| `services/aiApiService.js` | Instancia Axios independiente para backend IA; centraliza configuración y errores. |
| `services/aiAssistantService.js` | `getAiFaq(context, signal)` y `sendAiQuestion(payload, signal)`. |
| `services/aiAdvisorService.js` | `getAiRecommendations(context, signal)`. |
| `utils/buildAiContext.js` | Proyecta detalle y variantes al contrato IA. |
| `features/shop-detail/ai/useAiFaq.js` | Generación automática, estados y reintento FAQ. |
| `features/shop-detail/ai/useAiRecommendations.js` | Generación automática, estados y reintento del asesor. |
| `features/shop-detail/ai/useAiChat.js` | Mensajes, pregunta, sesión, contador, envío y reinicio. |
| `features/shop-detail/ai/AiAssistant.jsx` | Preguntas sugeridas, chat flotante y controles. |
| `features/shop-detail/ai/AiRecommendations.jsx` | Tres tarjetas orientativas. |
| `features/shop-detail/ai/ai.css` | Estilos, temas y adaptación móvil. |
| `features/shop-detail/ShopDetailContent.jsx` | Integra ambos componentes y carga sus estilos. |

`buildAiContext(detail, variants)` selecciona slug, nombre, descripción, nombre de categoría, precio inicial y las propiedades name, description, duration, price de cada variante mediante `map`. No hace HTTP ni modifica los originales. Ambos agentes reutilizan la función.

Los hooks FAQ y recomendaciones usan `useEffect` con dependencias `[detail, variants, attempt]`. Construyen contexto, llaman al servicio Axios, pasan `controller.signal` y actualizan estado `loading`, `ready`, `error` o `unavailable`. `retry` incrementa `attempt` y vuelve a ejecutar el efecto. La limpieza cancela la espera y evita actualizar estado con respuestas obsoletas; no garantiza cancelar el trabajo ya iniciado en el servidor.

### 8.3. Chat y preguntas sugeridas

`AiAssistant` llama a `useAiFaq` y `useAiChat`. Pulsar una sugerencia ejecuta `selectFaq(item)`: añade dos mensajes locales, pregunta y respuesta ya obtenida, y abre la ventana. No hay POST adicional ni decremento del contador. El chat puede abrirse directamente desde su botón flotante.

`sendQuestion` valida texto, límite y ausencia de otra petición. Usa un UUID de sesión, añade el mensaje del usuario, incrementa el contador local y llama a `sendAiQuestion` con contexto, pregunta, sesión y los últimos 10 mensajes anteriores. Al recibir respuesta añade el mensaje de asistente. Si falla, retira el mensaje incompleto, restaura el texto y muestra error; el intento queda contabilizado de forma conservadora. El historial está en memoria React, no en base de datos. `reset` aborta la espera pendiente, limpia estado y crea UUID nuevo. Cerrar la ventana no desmonta el hook, por lo que conserva conversación; cambiar servicio sí la reinicia.

El contador local no es una confirmación exacta de consumo remoto: una desconexión antes de llegar al servidor puede consumir solo el contador local. Las sesiones también caducan en servidor independientemente del navegador. La interfaz limita el texto a 300 caracteres y bloquea envío durante carga o al agotar cinco consultas. El historial de sugerencias también puede utilizarse como contexto de una pregunta posterior.

### 8.4. Independencia visual y funcional

El asesor usa su propio hook y muestra tarjetas, sin depender del chat. Ambos agentes presentan errores y botones de reintento independientes. La página comercial sigue operativa si IA falla. Los estilos se cargan desde ShopDetailContent; usan variables de tema y acentos verdes, tarjetas en tres columnas y una columna en móvil. El chat se desplaza al último mensaje y muestra aviso de contenido orientativo y de no compartir información personal.

## 9. Pruebas y resultados registrados

Resultados comunicados por el desarrollador, no una nueva ejecución durante la redacción:

| Prueba | Resultado |
|---|---|
| `backend_IA`: `npm test` | 27 aprobadas, 0 fallos tras corregir duplicación de limpieza de terminal |
| Groq FAQ / caché / recomendaciones / chat | HTTP 200; 1,03 s / 13 ms / 741 ms / 621 ms |
| OpenRouter FAQ / recomendaciones / chat | HTTP 200; 3,38 s / 14,81 s / 3,57 s |
| Sexta pregunta misma sesión | HTTP 429; no se inició otra generación |
| FAQ y recomendaciones reales en React | Cinco preguntas y tres tarjetas visibles |
| Preguntas sugeridas | Chat abierto, contador 5/5 tras seleccionar sugerencias |
| Backend IA detenido | Detalle comercial operativo; ambos agentes muestran error |
| Reinicio del servidor y reintentar | Recuperación confirmada sin recargar |
| `frontend`: `npm run build` | Vite 8.3.0, 2359 módulos, 3,41 s, sin errores visibles |

ShopDetail JS: 13,55 KB (4,25 KB gzip); CSS: 3,56 KB (1,05 KB gzip). La compilación no certifica seguridad ni exactitud de la IA. Las comprobaciones manuales de chat, reinicio, cambio de servicio, tema oscuro y móvil se dieron por satisfactorias en conjunto; no se dispone de registro individual de cada una.

## 10. Limitaciones y posibles mejoras futuras

- El modelo puede inventar hechos pese a los prompts. Los datos oficiales del catálogo prevalecen. No usar la respuesta para fijar importes de compra ni confirmar disponibilidad.
- El contexto proviene del navegador: un cliente puede modificarlo. Para producción convendría recuperar contexto autorizado desde backend principal o verificarlo allí.
- No existe persistencia distribuida de caché, cuota ni sesiones. Los UUID no son autenticación; reiniciar permite otra sesión. CORS y límites IP no impiden todos los abusos.
- Los proveedores reciben texto de las consultas y contexto comercial; la proyección excluye campos de usuario, pero no detecta automáticamente información personal escrita en texto libre.
- El uso gratuito depende de las condiciones de cuenta y proveedor; OpenRouter puede elegir modelos distintos y presentar latencia variable. No hay fallback automático ni garantía de disponibilidad.
- El timeout del cliente debe contemplar el posible segundo intento del servidor. La cancelación en React no cancela necesariamente el consumo remoto.
- El mensaje de desconexión actual es técnico para el cliente; puede mejorarse en una revisión posterior.

## 11. Guía de estudio para la defensa

Abrir los archivos en este orden y seguir una sola petición FAQ antes de estudiar variantes del flujo:

1. `backend_IA/src/server.js`, `config/env.js`, `app.js`: ¿cómo se crean y conectan las dependencias? ¿Por qué un único runtime?
2. `routes/faq.routes.js`, `controllers/faq.controller.js`, `utils/validation.js`: ¿cómo llega el body y qué se valida antes de llamar a IA?
3. `services/faq.service.js`, `faq.prompt.js`, `shared.prompt.js`: ¿qué diferencia una FAQ de un chat? ¿Qué es la función parse?
4. `services/ai-runtime.service.js`: seguir primero `generate`, después `execute`, finalmente `reserveCall`. ¿Cuándo se evita una llamada? ¿Qué ocurre si falla?
5. `services/provider.service.js`, `utils/ai-output.js`: ¿dónde se usa la clave y cómo vuelve el JSON?
6. Repetir con `recommendations.routes.js`, controlador, servicio y prompt: misma infraestructura, tarea diferente.
7. Frontend: `ShopDetail.jsx` → `useShopDetail.js` → `ShopDetailContent.jsx` → `AiAssistant.jsx` / `AiRecommendations.jsx` → hooks → `buildAiContext.js` → servicios Axios → backend IA. Seguir después el camino inverso de la respuesta.

Resumen para explicar oralmente: «Tenemos dos agentes con sus propias rutas, controladores, servicios y prompts. Ambos comparten un runtime que controla caché, sesiones, cuotas y reintentos, y un adaptador que llama al proveedor configurado. React recupera los datos comerciales del backend principal y envía únicamente el contexto necesario al backend IA. Las respuestas son orientativas y su fallo no bloquea el catálogo».

## 12. Base documental y alcance

Se han inspeccionado `backend_IA_last.zip`, `frontend_last8.zip` y `backend_last8.zip` para los flujos descritos. El ZIP del frontend precede a la incorporación de los agentes; sus nuevos archivos se documentan a partir del código compartido posteriormente en la conversación y de las pruebas comunicadas. No se ha inspeccionado una copia final posterior al build ni ejecutado nuevamente los tests. Esta guía no modifica código ni sustituye los README existentes.
