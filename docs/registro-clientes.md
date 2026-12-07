# Registro público de clientes

## 1. Objetivo

Permitir que una persona cree una cuenta CLIENT desde `/register` y, si el
servidor confirma su identidad, iniciar la sesión en la misma pestaña. Se
reutiliza `POST /api/auth/register`; no se añade endpoint ni lógica de usuarios
al frontend.

## 2. Archivos y responsabilidades

### Creados

- `frontend/src/pages/auth/Register.jsx`: formulario, estados de sesión,
  envío, mensajes de error y navegación posterior.
- `frontend/src/pages/auth/registerSchema.js`: reglas Zod de los datos del
  formulario y comparación de las contraseñas.
- `frontend/src/pages/auth/authDestination.js`: destino común al visitar
  pantallas de autenticación con una sesión vigente.
- `frontend/test/register-form.test.js`: pruebas del esquema y del contrato de
  petición del servicio.
- `docs/registro-clientes.md`: esta guía.

### Modificados

- `frontend/src/services/authService.js`: función `registerClient` que envía
  únicamente nombre, correo y contraseña con `apiService`.
- `frontend/src/providers/AuthProvider.jsx`: operación `signUp`, verificación
  de JWT/identidad/rol y establecimiento de la sesión.
- `frontend/src/routes/AppRouter.jsx`: ruta pública lazy `/register` dentro de
  `PublicLayout`.
- `frontend/src/layouts/PublicLayout.jsx`: enlace «Crear cuenta» solo para
  estado `anonymous`.
- `frontend/src/pages/auth/Login.jsx`: enlace al registro y uso del destino
  compartido por rol.
- `frontend/src/styles.css`: estilos pequeños para los enlaces entre
  formularios y el estado de sesión no disponible.
- `frontend/test/home-public.render.test.js`: comprobación de visibilidad del
  enlace en los estados de autenticación.
- `frontend/README.md`: referencia de uso y pruebas.

## 3. Flujo completo

1. `AuthProvider` restaura la sesión. Durante `checking`, `/register` muestra
   `PageLoader`; si la sesión es `unavailable`, solo ofrece reintentar la
   comprobación y no muestra el formulario.
2. Con estado `anonymous`, React Hook Form valida el formulario mediante
   `registerSchema`. El submit usa `registerClient`, no hace una petición HTTP
   desde el componente.
3. `apiService` envía `POST /auth/register` al prefijo configurado para el API
   Gateway. El interceptor no añade un token anterior a esta ruta.
4. En backend, `auth.routes.js` valida la forma básica y llama al controlador;
   `auth.service.js` delega en `user.service.js`. Este normaliza los datos,
   comprueba que CLIENT esté activo, guarda el hash de contraseña mediante el
   repositorio y emite un JWT firmado.
5. El frontend comprueba el formato de tres segmentos del JWT y llama a
   `GET /auth/me` con ese token explícito. No decide la identidad ni los
   permisos leyendo claims sin verificar.
6. Solo si `/auth/me` responde con un usuario cuyo rol es CLIENT y la petición
   sigue siendo la actual, `AuthProvider` persiste el token en
   `sessionStorage` con `SESSION_TOKEN_KEY`, actualiza el usuario/contexto y
   establece `authenticated`. El formulario redirige con `replace` a `/`.

La operación `signUp` comparte `establishVerifiedSession` con `signIn`, usa el
contador `requestId` existente para ignorar respuestas antiguas y comparte una
promesa pendiente para no enviar dos registros simultáneos desde el contexto.
El formulario también deshabilita el submit durante el envío.

## 4. Petición y respuesta

Petición enviada desde el servicio, sin campos adicionales:

```http
POST /api/auth/register
Content-Type: application/json
```

```json
{
  "name": "Ana García",
  "email": "ana@example.com",
  "password": "contraseña segura"
}
```

El endpoint existente responde con HTTP 201 y un objeto `AuthResponse`. La
estructura comprobada en el backend es `{ user, token }`; `user` contiene la
identidad pública, el rol poblado y el perfil predeterminado (inicialmente
`null`). Ejemplo esquemático con valores ilustrativos:

```json
{
  "user": {
    "_id": "<id de MongoDB>",
    "name": "Ana García",
    "email": "ana@example.com",
    "role": {
      "_id": "<id del rol>",
      "name": "CLIENT",
      "active": true,
      "deletedAt": null
    },
    "defaultProfile": null,
    "active": true,
    "deletedAt": null,
    "createdAt": "<fecha ISO>",
    "updatedAt": "<fecha ISO>"
  },
  "token": "<JWT firmado>"
}
```

El frontend no usa el campo `user` de la respuesta de registro para autenticar;
la identidad final se vuelve a consultar mediante `/auth/me`.

## 5. Validaciones

- Nombre: obligatorio, se recortan espacios exteriores, no puede quedar vacío
  y admite hasta 120 unidades de longitud de JavaScript, como el backend.
- Correo: obligatorio, se recortan espacios, se normaliza a minúsculas, se
  valida como dirección de correo y se limita a 254 caracteres.
- Contraseña: no se recorta ni modifica; se cuentan puntos de código Unicode
  (`[...value].length`) para el mínimo de 8. Para el máximo se usa
  `TextEncoder`, porque el backend aplica un límite de 72 **bytes UTF-8**. Por
  ejemplo, un carácter emoji suele ocupar dos unidades UTF-16 y cuatro bytes
  UTF-8; contar caracteres no sustituye contar bytes.
- Confirmación: obligatoria y debe coincidir exactamente. Se elimina antes de
  llamar al servicio y nunca se envía al backend.

No se añaden requisitos de mayúsculas, números ni símbolos.

## 6. Gestión de sesión

`signUp` exige estado `anonymous`. Comprueba que la respuesta incluya un token
con tres segmentos Base64URL no vacíos, consulta `/auth/me` con el token nuevo y
comprueba rol CLIENT. Solo entonces escribe en `sessionStorage`; no hace un
segundo login y no almacena la contraseña ni el token en otro lugar.

La navegación reutiliza el menú `ProfileSelector`. No se crean perfiles ni
avatares durante el registro. Las rutas administrativas continúan protegidas
por `RequireAuth adminOnly`; un CLIENT no obtiene acceso al panel.

## 7. Seguridad y permisos

El backend es la autoridad para asignar CLIENT, normalizar y persistir la
cuenta, hashear la contraseña y validar el JWT. El frontend envía solo los tres
campos permitidos y no interpreta el token para conceder permisos. Los
interceptores, el almacenamiento de sesión, la revocación y los guards
administrativos existentes se conservan.

Es un registro público académico: no se incorporan verificación de correo,
CAPTCHA ni autenticación multifactor. El registro público puede requerir
protecciones adicionales contra abuso antes de una exposición de producción;
esta fase no amplía la infraestructura para resolverlo.

## 8. Errores y registros parciales

- El backend identifica el correo duplicado con HTTP 409 y el mensaje
  `Email already exists`; solo esa respuesta se traduce como correo ya
  registrado. Otros 409 no se clasifican automáticamente como duplicados.
- `Client role is not available` informa que el alta está temporalmente
  bloqueada por la configuración del rol.
- Errores de validación, HTTP y conexión se normalizan mediante
  `errorHandler.js` y se muestran con mensajes en castellano.
- Un timeout, error de red o error de servidor durante el POST no confirma si
  MongoDB alcanzó a crear la cuenta. No hay reintento automático; el aviso pide
  comprobar el correo antes de volver a enviar.
- Si el POST responde correctamente pero falla el formato del token, `/auth/me`
  o el control de CLIENT, el mensaje aclara que la cuenta ya se creó y ofrece
  el enlace a Login. El token no se guarda y el registro no se reenvía.
- Las contraseñas se limpian del formulario al terminar la petición, incluso
  cuando falla. Nombre y correo permanecen para facilitar la corrección.

## 9. Pruebas

Pruebas frontend ejecutadas desde `frontend`:

```powershell
node --test --test-concurrency=1 test/register-form.test.js
node --test --test-concurrency=1 test/home-public.render.test.js
```

La primera verifica normalización, caracteres Unicode, máximo UTF-8,
confirmación y el payload exacto del servicio con el adaptador Axios simulado.
La segunda verifica enlaces de navegación por estado/rol y el destino común.
No requiere MongoDB ni envía credenciales a un servidor.

## 10. Limitaciones actuales

No se verifica el correo ni se ofrece recuperación de contraseña, CAPTCHA,
MFA, OAuth, carrito, pedidos o pagos. El registro usa la respuesta actual del
backend y no crea perfiles automáticamente. La guía no afirma que se haya
probado manualmente contra un backend y una base de datos reales.

## 11. Referencias de backend

El contrato utilizado reside en `backend/src/routes/auth.routes.js` y la
respuesta se forma en `backend/src/services/auth.service.js`. La asignación de
CLIENT, normalización, límites y almacenamiento corresponden a
`backend/src/services/user.service.js` y `backend/src/repositories/user.repository.js`.
No se modificaron archivos del backend para esta funcionalidad.