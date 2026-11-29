# Cuentas

> Solo informa: muestra en **Ajustes → Cuentas** si cada sesión funciona, caducó o falta. No conecta cuentas.

## Qué muestra
- **Google Calendar y Tareas** (`modules/tablero_vida`) y cada cuenta de **correo** de `modules/correo/config.yaml`.
- Por cuenta: estado (Conectada, Sin iniciar sesión, Caducada, Faltan permisos, No se pudo comprobar, Desactivada), permisos (solo lectura, o lectura y escritura en Google) y, si hace falta, el comando exacto para iniciar sesión, con botón Copiar.

## Cómo conectar o renovar una cuenta
Siempre desde el PC donde corre el hub, en una terminal dentro de la carpeta del proyecto:
```powershell
python -m modules.tablero_vida.backend.google_login --escritura   # Google (Calendar y Tareas)
python -m modules.correo.backend.login personal                    # una cuenta de correo (usa su id)
```
Quien clone el repo necesita su propio `client_secret.json` de un proyecto de Google Cloud en `modules/tablero_vida/`; el repo no incluye ninguno.

## API
`GET /api/cuentas/estado` (con `?forzar=1` ignora lo recordado y vuelve a comprobar). El resultado se recuerda 20 s.

## Seguridad
- Es de **solo lectura**: no inicia sesión, no sube archivos y no cambia ninguna cuenta.
- **Nunca devuelve** tokens, claves, el contenido de `.env` ni direcciones de correo; solo estados y mensajes.
- La comprobación es la misma que hace el hub al leer datos: si el token de acceso expiró, lo renueva con el refresh token y guarda el resultado, como siempre.
- El backend escucha en `0.0.0.0:8000` sin autenticación general, así que cualquiera con acceso a tu red local o Tailscale puede ver este estado (no los secretos). Por eso no hay botones de «Conectar»; ver `docs/modificaciones.md`, bloque 6, opciones B y C.
