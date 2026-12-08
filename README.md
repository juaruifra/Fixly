# Fixly

Fixly es una aplicación académica para la consulta de servicios y su administración. El proyecto integra catálogo público, cuentas de usuario, perfiles, administración de entidades y agentes de inteligencia artificial orientativos.

## Arquitectura

| Proyecto | Tecnología principal | Puerto | Responsable |
|---|---|---:|---|
| Backend principal | Express, Mongoose, MongoDB | 3000 | API, autenticación, integridad, catálogo y administración |
| Backend IA | Express, JavaScript | 3001 | FAQ, chat y recomendaciones |
| API Gateway | Express, http-proxy-middleware | 8080 | Enrutamiento, CORS y cabeceras |
| Frontend | React, Vite, JavaScript | 4200 | Interfaz pública y administrativa |

## Funcionalidades implementadas

- Home y Shop List/Detail públicos.
- Registro e inicio de sesión de usuarios; panel administrativo para ADMIN.
- Perfiles personales, perfil predeterminado y avatares.
- CRUD administrativo de categorías, servicios, variantes, roles y usuarios.
- Protección de referencias, roles esenciales y administrador operativo.
- Agentes IA integrados como asistencia orientativa, no como motor de contratación.
- Carritos y pedidos existen en el backend, pero sus funcionalidades no están implementadas en el frontend y quedan fuera de la auditoría actual.

## Requisitos

- Windows con PowerShell.
- Node.js 22 o superior y npm.
- MongoDB local.
- Dependencias instaladas en los cuatro proyectos.
- Archivos `.env` locales configurados sin credenciales en Git.

## Documentación

- [Backend principal](backend/README.md)
- [Frontend](frontend/README.md)
- [Backend IA](backend_IA/README.md)
- [API Gateway](api_gateway/README.md)
- [Catálogo público](docs/catalogo-publico.md)
- [Registro de clientes](docs/registro-clientes.md)
- [Fixly IA](docs/fixly-ia.md)
- [Integridad referencial](docs/integridad-referencial.md)

Swagger: backend principal en `http://localhost:3000/api/docs`, Backend IA en `http://localhost:3001/api/docs` y ambos accesibles a través de `http://localhost:8080/api/docs` y `http://localhost:8080/api/ai/docs`.

## Arranque y parada centralizados

Fixly dispone de dos scripts PowerShell que permiten
gestionar los cuatro proyectos desde un único punto.

### Requisitos previos

- Windows con PowerShell.
- Node.js y npm instalados.
- Dependencias instaladas en los cuatro proyectos.
- Archivos .env configurados.
- MongoDB en funcionamiento.

### Iniciar Fixly

Desde la carpeta raíz del proyecto:

```powershell
.\start-fixly.ps1
```

El script comprueba la disponibilidad de los puertos
y de MongoDB, e inicia secuencialmente:

- Backend principal (3000).
- Backend IA (3001).
- API Gateway (8080).
- Frontend (4200).

Cada proyecto se ejecuta en una ventana independiente
de PowerShell, permitiendo consultar sus logs y errores.

Una vez disponibles los cuatro servidores, se abre
automáticamente Fixly en el navegador.

### Detener Fixly

Desde la carpeta raíz del proyecto:

```powershell
.\stop-fixly.ps1
```

El script detiene los procesos registrados durante
el arranque, cierra sus ventanas y comprueba que
los puertos han quedado libres.

MongoDB permanece en funcionamiento.

### Gestión de procesos

El archivo temporal `.fixly-processes.json` almacena
los identificadores de los procesos iniciados.

Este archivo está excluido del repositorio mediante
.gitignore.

La parada utiliza el cierre forzado de los árboles
de procesos registrados. Si quedan procesos huérfanos,
puede ser necesaria una intervención manual.