# Servicio del hub: deja el backend encendido en segundo plano (puerto 8000).
#
# El backend también sirve la pantalla ya compilada (frontend\dist), así que la tablet
# solo necesita este proceso; Vite (puerto 5173) es solo para programar.
# Lo lanza la tarea programada 'Hub personal (backend)' al iniciar sesión.
#
# - Espera a que haya red (sin ella, la primera renovación del token de Google falla).
# - Si el backend se cae, lo vuelve a levantar a los pocos segundos.
# - Si el puerto 8000 está ocupado (por ejemplo, con scripts\arrancar.ps1 abierto),
#   espera y toma el relevo cuando se libere; no arranca una segunda copia.
# - Registro con fecha: %LOCALAPPDATA%\HubPersonal\servidor.log (UTF-8)
#
# Para desarrollar con recarga automática, usa scripts\arrancar.ps1.

# En Windows PowerShell 5.1, los mensajes de uvicorn (que van por stderr) no deben
# tratarse como errores que detienen el script.
$ErrorActionPreference = 'Continue'

$raiz = Split-Path -Parent $PSScriptRoot
$python = Join-Path $raiz '.venv\Scripts\python.exe'
$carpetaLog = Join-Path $env:LOCALAPPDATA 'HubPersonal'
$log = Join-Path $carpetaLog 'servidor.log'
New-Item -ItemType Directory -Force $carpetaLog | Out-Null

# La tarea anterior escribía backend.log en UTF-16; mezclarlo con texto UTF-8 estropea
# los acentos y deja caracteres raros. Se aparta una sola vez y este script usa servidor.log.
$logAntiguo = Join-Path $carpetaLog 'backend.log'
if (Test-Path -LiteralPath $logAntiguo) {
    Move-Item -LiteralPath $logAntiguo -Destination "$logAntiguo.antiguo" -Force
}

function Escribir-Registro {
    param([string]$Texto)
    $marca = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    Add-Content -LiteralPath $log -Value "[$marca] $Texto" -Encoding UTF8
}

if (-not (Test-Path -LiteralPath $python)) {
    Escribir-Registro "No encuentro $python. Revisa el entorno virtual (.venv)."
    exit 1
}

# Tras iniciar sesión la red puede tardar unos segundos: espera hasta 60 s
Escribir-Registro 'Esperando la red.'
for ($i = 0; $i -lt 12; $i++) {
    try {
        [void][System.Net.Dns]::GetHostAddresses('oauth2.googleapis.com')
        break
    } catch {
        Start-Sleep -Seconds 5
    }
}

while ($true) {
    # Un puerto ocupado significa que ya hay un backend encendido: no arrancar otro
    if (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue) {
        Escribir-Registro 'El puerto 8000 ya está en uso; no se arranca otra copia. Se reintenta en 30 s.'
        Start-Sleep -Seconds 30
        continue
    }

    # Evita que el registro crezca sin límite: al pasar de 5 MB se guarda como .old
    if ((Test-Path -LiteralPath $log) -and ((Get-Item -LiteralPath $log).Length -gt 5MB)) {
        Move-Item -LiteralPath $log -Destination "$log.old" -Force
    }

    Escribir-Registro 'Arrancando el backend.'
    Set-Location -LiteralPath $raiz
    & $python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 2>&1 |
        ForEach-Object { "$_" } |
        Out-File -LiteralPath $log -Append -Encoding utf8
    Escribir-Registro "El backend se detuvo (código $LASTEXITCODE). Se reintenta en 10 s."
    Start-Sleep -Seconds 10
}
