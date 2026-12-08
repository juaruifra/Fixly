# Fixly IA
Servidor independiente Express 5 / JavaScript ES modules, sin MongoDB. Node 22 o superior. Arquitectura ruta → controlador → servicio. El contrato de contexto se basa en los endpoints públicos Shop Detail del backend principal.

## Organización por agentes

- FAQ: `faq.routes.js` → `faq.controller.js` → `faq.service.js` → `faq.prompt.js`.
  Gestiona tanto las cinco preguntas sugeridas como el chat personalizado.
- Recommendations: `recommendations.routes.js` → `recommendations.controller.js`
  → `recommendations.service.js` → `recommendations.prompt.js`.
- Ambos utilizan una única instancia de `ai-runtime.service.js`, que controla la
  cuota diaria, concurrencia, caché y sesiones. `provider.service.js` realiza HTTP.
- `app.js` conecta las capas. Los controladores validan la entrada y delegan;
  los servicios construyen mensajes y validan la respuesta del modelo.
- No existen entidades persistentes ni repositorios. Los contratos HTTP
  corresponden a la integración actual mediante el backend principal y el Gateway.

## Instalación (PowerShell)
Desde la carpeta backend_IA:

```powershell
node -v
npm install
Copy-Item .env.example .env
npm test
npm run dev
```

Editar `.env` localmente antes de probar IA: introducir GROQ_API_KEY y OPENROUTER_API_KEY. No compartir ni subir `.env`. El servidor arranca sin clave para comprobar `/health`, pero las consultas IA devuelven 503. Abrir http://localhost:3001/health y http://localhost:3001/api/docs. Importar Fixly-IA.postman_collection.json en Postman. Los ejemplos son ficticios. Cambiar AI_PROVIDER y reiniciar para probar el otro proveedor. La gestión de CORS está centralizada en el API Gateway. El backend IA no aplica su propio middleware CORS. El origen permitido del frontend se configura mediante FRONTEND_ORIGIN en el archivo .env del API Gateway.

## Contratos
POST /api/ai/faq y /api/ai/recommendations reciben `{service, variants}`: service contiene slug, name, description, category:{name}; variants contiene name, description, duration y price. Se descartan imágenes y otros campos; priceFrom se recalcula. Duración en minutos, precio en euros (convención de catálogo). Máximo 30 variantes, no se truncan silenciosamente. FAQ devuelve `{questions:[{question,answer}]}` (5); recomendaciones `{recommendations:[{title,description}]}` (3). Chat recibe además question (300 caracteres), sessionId (UUID recomendado) y history opcional (pares user/assistant, hasta 10 mensajes). Devuelve `{answer}`. El frontend debe generar un sessionId al abrir una nueva conversación, mantenerlo al limpiar el historial si quiere conservar el límite y descartar historial al cambiar servicio. Renderizar texto como texto, no HTML.

## Consumo y seguridad
Groq exige conservar plan Free; el código no puede verificar el plan. OpenRouter solo admite openrouter/free o identificadores :free. Sin fallback automático. Se permite un único reintento controlado. Los modelos iniciales deben comprobarse con las cuentas reales. Caché FAQ/recomendaciones 24 h, 200 entradas, clave hash del contexto/proveedor/modelo/tipo; deduplicación de peticiones simultáneas. Chat no se cachea. Máximo 40 llamadas al proveedor por día UTC, 3 simultáneas, 12 peticiones HTTP/minuto/IP, 5 consultas chat por identificador durante una hora. Son límites locales en memoria: reiniciar borra todo, identificadores son manipulables, no son protección suficiente para producción. No exponer a Internet sin controles adicionales; escucha local por defecto. CORS se gestiona exclusivamente en el API Gateway y no sustituye a la autenticación ni impide el acceso directo al backend IA. El contexto del frontend es manipulable y los prompts no garantizan exactitud ni resistencia a inyección. No enviar información personal; preguntas e historial se transmiten al proveedor externo. No se guarda historial en servidor. El frontend actual ya muestra estos agentes en Shop Detail y presenta sus respuestas como orientativas. No usar respuestas para fijar precios ni ejecutar contrataciones.

## Pruebas
`npm test` usa Node y proveedores simulados, sin claves ni tokens. No exige credenciales reales ni modifica MongoDB. El frontend y el backend principal están integrados; el proveedor externo real puede requerir verificaciones manuales adicionales.

## Diagnóstico del proveedor

Añade `AI_DEBUG=true` al archivo `.env` y reinicia el servidor.
Por defecto está desactivado. Los registros muestran el proveedor, modelo,
tiempo, tokens y motivo de finalización cuando están disponibles.
Los eventos son `response_received`, `empty_response`, `http_error`,
`timeout` y `communication_error`. No se imprimen claves, conversaciones
ni cuerpos completos de errores. Un HTTP 200 no garantiza contenido válido.

## Reintentos controlados (fase 2)

Cada consulta puede realizar hasta dos llamadas al mismo proveedor, con una
espera de 250 ms entre ellas. Se repiten respuestas vacías, JSON o estructura
inválidos, errores de comunicación, timeout, HTTP 408/500/502/503/504 y el
código explícito `json_validate_failed` en HTTP 400. No se repiten errores de
clave, permisos, cuota ni otros errores HTTP 400. Cada intento reserva cuota
local; una consulta de chat cuenta una sola vez. El cupo concurrente permanece
ocupado durante toda la operación. Solo se cachean resultados validados.
Con AI_DEBUG=true se registra `retry_scheduled` sin contenido privado.
El timeout es por intento: una consulta puede durar hasta dos timeouts más
la espera. Los prompts y contratos HTTP no cambian. La validación estructural
no garantiza que las afirmaciones del modelo sean verdaderas.


### Fase 3: instrucciones de los agentes

Los prompts comunes establecen castellano natural, precios en euros y duración
en minutos. Las FAQ priorizan dudas de contratación; el chat usa el historial
como referencia y el asesor diferencia consejos orientativos de ofertas reales.
Los datos enviados al modelo se mantienen separados del mensaje de sistema.
Estas instrucciones no garantizan la exactitud semántica de la IA: las pruebas
locales comprueban estructura y reglas, no la obediencia de un modelo real.
Se mantienen los contratos HTTP, cuotas, caché y reintentos de la fase anterior.

### Fase 3.2: simplificación y diagnóstico

Groq utiliza GPT-OSS 120B por defecto. Si ya existe GROQ_MODEL en .env,
se respeta ese valor. OpenRouter sigue siendo una alternativa manual gratuita.
Se elimina la comprobación numérica de la fase 3.1 porque podía rechazar
respuestas correctas. Se conserva la validación de JSON, campos y cantidades
de elementos, no la veracidad comercial. El símbolo € se coloca después del
importe cuando aparece delante de una cifra; no se modifica su valor.

AI_DEBUG_CLEAR_CONSOLE=true limpia la terminal al iniciar una generación real
si AI_DEBUG=true y no hay otras generaciones activas. No limpia entre intentos
ni al servir una respuesta de caché. Por defecto está desactivado.
Los registros incluyen requestId, kind y attempt; attempt_started,
attempt_succeeded, attempt_failed y retry_scheduled permiten seguir el flujo.
No se registran preguntas ni respuestas. La consola no es un registro persistente.
La IA sigue siendo orientativa: el backend comercial determina las condiciones
reales de contratación. Las pruebas simuladas no garantizan exactitud semántica.
