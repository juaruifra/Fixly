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