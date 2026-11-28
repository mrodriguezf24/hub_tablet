# Arranca el hub completo con un solo comando: backend (FastAPI) y frontend (Vite)
# en dos ventanas de PowerShell, para ver el registro de cada uno por separado.
#
# Uso, desde cualquier carpeta:
#   .\scripts\arrancar.ps1
#
# Para apagarlo: cierra las dos ventanas o pulsa Ctrl+C en cada una.

$ErrorActionPreference = 'Stop'

# La raíz del repositorio es la carpeta que contiene a scripts\
$raiz = Split-Path -Parent $PSScriptRoot

# --- Comprobaciones previas: avisan con un mensaje claro en vez de fallar en silencio ---

$activar = Join-Path $raiz '.venv\Scripts\Activate.ps1'
if (-not (Test-Path -LiteralPath $activar)) {
    Write-Host 'No encuentro el entorno virtual (.venv). Créalo e instala las dependencias:' -ForegroundColor Red
    Write-Host '  python -m venv .venv'
    Write-Host '  .\.venv\Scripts\Activate.ps1'
    Write-Host '  pip install -r requirements.txt'
    exit 1
}

if (-not (Test-Path -LiteralPath (Join-Path $raiz 'frontend\node_modules'))) {
    Write-Host 'Faltan las dependencias del frontend. Ejecuta una vez:' -ForegroundColor Red
    Write-Host '  cd frontend'
    Write-Host '  npm install'
    exit 1
}

# Si un puerto ya está en uso, lo más probable es que el hub ya esté encendido.
# Así se evita abrir una segunda copia que falle o que Vite cambie de puerto sin avisar.
$puertos = @(
    @{ Numero = 8000; Nombre = 'backend' },
    @{ Numero = 5173; Nombre = 'frontend' }
)
foreach ($p in $puertos) {
    $uso = Get-NetTCPConnection -LocalPort $p.Numero -State Listen -ErrorAction SilentlyContinue
    if ($uso) {
        Write-Host "El puerto $($p.Numero) ($($p.Nombre)) ya está en uso: ¿el hub ya está encendido?" -ForegroundColor Yellow
        Write-Host 'Cierra las ventanas anteriores del hub y vuelve a intentarlo.'
        if ($p.Numero -eq 8000) {
            Write-Host 'Si es el servicio de arranque automático, páralo con:'
            Write-Host "  Stop-ScheduledTask -TaskName 'Hub personal (backend)'"
            Write-Host 'y cuando termines de programar, vuelve a encenderlo con:'
            Write-Host "  Start-ScheduledTask -TaskName 'Hub personal (backend)'"
        }
        exit 1
    }
}

# --- Arranque: cada servicio en su propia ventana, que se queda abierta (-NoExit) ---

$ordenBackend = "`$Host.UI.RawUI.WindowTitle = 'Hub - backend'; " +
    "Set-Location -LiteralPath '$raiz'; " +
    ". '$activar'; " +
    'python -m uvicorn backend.app.main:app --reload --host 0.0.0.0'

$ordenFrontend = "`$Host.UI.RawUI.WindowTitle = 'Hub - frontend'; " +
    "Set-Location -LiteralPath '$raiz\frontend'; " +
    'npm run dev'

Start-Process powershell -ArgumentList '-NoExit', '-Command', $ordenBackend
Start-Process powershell -ArgumentList '-NoExit', '-Command', $ordenFrontend

Write-Host ''
Write-Host 'Hub encendido en dos ventanas (backend y frontend).' -ForegroundColor Green
Write-Host '  PC:      http://localhost:5173'
Write-Host '  Tablet:  http://IP-DEL-PC:5173 (mismo wifi) o la dirección de Tailscale'
Write-Host 'Para apagarlo, cierra las dos ventanas o pulsa Ctrl+C en cada una.'
