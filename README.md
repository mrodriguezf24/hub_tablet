# Hub personal para tablet

Pantalla personal (PWA) para tablet: agenda, tareas, clima y más, con datos propios.
Cada página es un módulo independiente que se puede clonar, ver con datos de ejemplo y luego conectar a tus cuentas.

## Estado
Fase 1 (sin IA), en construcción. Semana 1: preparación.

## Estructura
- `backend/`: FastAPI, configuración común, caché y sesión de Google.
- `frontend/`: Vite + React, navegación y shell de la PWA.
- `modules/`: un módulo por página (`inicio`, `tablero_vida`), cada uno con README, `.env.example`, `config.yaml` y `data/sample/`.
- `docs/`, `scripts/`: documentación y arranque.

## Privacidad
`.env`, credenciales y `data/` (salvo `data/sample/`) están en `.gitignore`: tus datos y claves nunca se suben.

## Arranque rápido
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
python -m uvicorn backend.app.main:app --reload
```
Abre http://localhost:8000/docs para ver la API con datos de ejemplo. (El frontend se añade en el paso 3.)
