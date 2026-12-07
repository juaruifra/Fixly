$ErrorActionPreference = "Stop"

$root = $PSScriptRoot
$stateFile = Join-Path $root ".fixly-processes.json"

if (-not (Test-Path $stateFile)) {
    Write-Host "No hay procesos de Fixly registrados." -ForegroundColor Yellow
    return
}

# Lee el JSON y convierte su contenido en una coleccion.
$data = Get-Content $stateFile -Raw | ConvertFrom-Json
$processes = @($data)
$remaining = @()

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "           DETENIENDO FIXLY" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# Recorre los procesos en orden inverso al arranque.
for ($i = $processes.Count - 1; $i -ge 0; $i--) {
    $entry = $processes[$i]

    $process = Get-Process `
        -Id $entry.ProcessId `
        -ErrorAction SilentlyContinue

    if (-not $process) {
        Write-Host "$($entry.Name) ya estaba detenido."
        continue
    }

    # Evita detener otro proceso que haya reutilizado el PID.
    $startTime = $process.StartTime.ToUniversalTime().Ticks.ToString()

    if ($startTime -ne $entry.StartTime) {
        Write-Warning "El proceso original de $($entry.Name) ya no existe."
        continue
    }

    Write-Host "Deteniendo $($entry.Name)..." -ForegroundColor Yellow

    # Cierra la terminal y todos sus procesos descendientes.
    taskkill.exe /PID $entry.ProcessId /T /F

    if ($LASTEXITCODE -eq 0) {
        Write-Host "$($entry.Name) detenido." -ForegroundColor Green
    }
    else {
        $remaining += $entry
        Write-Warning "No se ha podido detener $($entry.Name)."
    }
}

Start-Sleep -Seconds 1

# Comprueba que los puertos de Fixly han quedado libres.
$listeners = Get-NetTCPConnection `
    -LocalPort 3000,3001,4200,8080 `
    -State Listen `
    -ErrorAction SilentlyContinue

if ($remaining.Count -gt 0) {
    ConvertTo-Json -InputObject $remaining |
        Set-Content -Path $stateFile -Encoding UTF8

    Write-Warning "Algunos procesos no se han podido detener."
}
else {
    Remove-Item $stateFile -Force
}

if ($listeners) {
    Write-Warning "Todavia existen puertos ocupados."

    $listeners |
        Select-Object LocalAddress, LocalPort, OwningProcess |
        Format-Table
}
elseif ($remaining.Count -eq 0) {
    Write-Host "`nFIXLY DETENIDO CORRECTAMENTE" -ForegroundColor Green
}