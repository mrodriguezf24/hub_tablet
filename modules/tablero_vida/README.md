# Tablero de vida

> Página 2: calendario, correos importantes, tareas y rutinas.

## Descripción
Qué muestra este módulo y para qué sirve.

## Dependencias
- Python: ver `requirements.txt` de este módulo.
- Frontend: componentes en `frontend/`.
- Cuentas o APIs externas: (se completa al implementarlo).

## Cómo ejecutarlo
1. Desde la raíz del repo, activa el entorno virtual e instala dependencias.
2. Modo demo (sin claves): `HUB_MODE=demo` en el `.env` de la raíz. Usa `data/sample/`.
3. Con tus datos: copia `.env.example` a `.env`, rellena los valores y ajusta `config.yaml`.

## Hardware / software utilizado
- Tablet: Samsung Galaxy (Android), Chrome.
- Backend: Python + FastAPI. Frontend: React + Vite (PWA).

## Datos
- `data/sample/`: datos ficticios (se suben a Git).
- `data/` (resto): tus datos reales (ignorados por Git).

## Resultados
Capturas y notas al terminar el módulo.

## Conectar Google Calendar
1. En Google Cloud: proyecto con Calendar API activada y un cliente OAuth de tipo *Aplicación de escritorio*.
2. Guarda el JSON descargado como `client_secret.json` en esta carpeta (está en `.gitignore`).
3. Copia `.env.example` a `.env` y pon `CALENDAR_SOURCE=google`.
4. Instala dependencias e inicia sesión una sola vez (desde la raíz del repo):
   ```
   pip install -r requirements.txt
   python -m modules.tablero_vida.backend.google_login
   ```
5. (Opcional) Para ver también tus **tareas** de Google Calendar/Tasks: activa la *Google Tasks API* en tu proyecto de Google Cloud, pon `TASKS_SOURCE=google_tasks` en `.env` y repite el paso 4 (hay un permiso nuevo de solo lectura). Los eventos de *todos* tus calendarios salen con `CALENDAR_IDS=all`.
6. Arranca el hub. Si en modo de pruebas la sesión caduca (7 días), repite el paso 4.
