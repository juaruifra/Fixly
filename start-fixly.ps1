$ErrorActionPreference = "Stop"

$root = $PSScriptRoot
$stateFile = Join-Path $root ".fixly-processes.json"

$services = @(
    @{
        Name = "Backend principal"
        Folder = "backend"
        Port = 3000
        Url = "http://127.0.0.1:3000/api/docs/"
    },
    @{
        Name = "Backend IA"
        Folder = "backend_IA"
        Port = 3001
        Url = "http://127.0.0.1:3001/health"
    },
    @{
        Name = "API Gateway"
        Folder = "api_gateway"
        Port = 8080
        Url = "http://127.0.0.1:8080/health"
    },
    @{
        Name = "Frontend"
        Folder = "frontend"
        Port = 4200
        Url = "http://localhost:4200"
    }
)

# Espera hasta que el servicio responda correctamente.
function Wait-ServiceReady($service) {
    $deadline = (Get-Date).AddSeconds(60)

    while ((Get-Date) -lt $deadline) {
        try {
            $response = Invoke-WebRequest `
                -Uri $service.Url `
                -UseBasicParsing `
                -TimeoutSec 2

            if ($response.StatusCode -eq 200) {
                return
            }
        }
        catch {
            Start-Sleep -Seconds 1
        }
    }

    throw "No se ha podido iniciar $($service.Name)."
}

Clear-Host

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "           INICIANDO FIXLY" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# Evita iniciar otra instancia gestionada de Fixly.
if (Test-Path $stateFile) {
    throw "Existe un arranque anterior. Ejecuta stop-fixly.ps1."
}

# Comprueba los directorios y los puertos necesarios.
foreach ($service in $services) {
    $folder = Join-Path $root $service.Folder

    if (-not (Test-Path (Join-Path $folder "package.json"))) {
        throw "No se encuentra el proyecto: $folder"
    }

    $listener = Get-NetTCPConnection `
        -LocalPort $service.Port `
        -State Listen `
        -ErrorAction SilentlyContinue

    if ($listener) {
        throw "El puerto $($service.Port) esta ocupado."
    }
}

# Comprueba la disponibilidad del puerto de MongoDB.
Write-Host "`nComprobando MongoDB..." -ForegroundColor Yellow

$mongoReady = Test-NetConnection `
    -ComputerName "127.0.0.1" `
    -Port 27017 `
    -InformationLevel Quiet

if (-not $mongoReady) {
    throw "MongoDB no esta disponible en el puerto 27017."
}

Write-Host "MongoDB disponible." -ForegroundColor Green

$processes = @()

# Arranca cada proyecto en una ventana independiente.
foreach ($service in $services) {
    Write-Host "`nIniciando $($service.Name)..." -ForegroundColor Yellow

    $folder = Join-Path $root $service.Folder
    $command = "`$Host.UI.RawUI.WindowTitle = 'Fixly - $($service.Name)'; npm.cmd run dev"

    $process = Start-Process `
        -FilePath "powershell.exe" `
        -ArgumentList "-NoExit", "-Command", $command `
        -WorkingDirectory $folder `
        -PassThru

    # Guarda la identidad del proceso para detenerlo posteriormente.
    $processes += @{
        Name = $service.Name
        ProcessId = $process.Id
        StartTime = $process.StartTime.ToUniversalTime().Ticks.ToString()
    }

    ConvertTo-Json -InputObject $processes |
        Set-Content -Path $stateFile -Encoding UTF8

    try {
        Wait-ServiceReady $service
    }
    catch {
        Write-Warning "Arranque incompleto. Revisa la terminal del servicio."
        Write-Warning "Ejecuta .\stop-fixly.ps1 para detener los procesos iniciados."
        throw
    }

    Write-Host "$($service.Name) iniciado." -ForegroundColor Green
}

Write-Host "`n========================================" -ForegroundColor Green
Write-Host "       FIXLY INICIADO CORRECTAMENTE" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green

# Abre la aplicacion en el navegador predeterminado.
Start-Process "http://localhost:4200"