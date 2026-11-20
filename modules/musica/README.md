# Música

> Lo que suena en tu Spotify, en su página y en el modo ambiente.

## Descripción
- **Página Música.** La portada, el título, el artista y el álbum de lo que suena, una barra de celdas con el tiempo y los botones anterior, pausa/reproducir y siguiente. Si no suena nada, o Spotify no está conectado, lo dice y explica qué hacer.
- **Modo ambiente.** Cuando la tablet pasa a la vista tenue (pantalla sin tocar), aparece una tarjeta pequeña "Sonando" encima de Próximos. Si no hay música no aparece nada, y la lista de pendientes recupera su sitio.
- **Se adapta al tema.** Usa el marco con tornillos, la franja de peligro, la barra de celdas y los colores del tema activo. En e-ink la portada se pasa a grises (`--portada-filtro`).
- **Qué suena en cualquier aparato.** Spotify informa de lo que suena en tu móvil, PC o altavoz; la tablet solo lo muestra. Los botones mandan la orden al aparato que esté activo.

## Modo ejemplo
Sin tocar nada se ve una canción ficticia ("Midnight City") y los botones la pausan en la pantalla. Es el valor por defecto (`MUSICA_SOURCE=sample`).

## Conectar Spotify (una sola vez, en el PC)
1. **Necesitas Spotify Premium** en la cuenta que crea la app: desde febrero de 2026 Spotify exige que el dueño de una app en modo desarrollo tenga Premium (y limita a 5 usuarios, de sobra para ti). Los botones de control también lo piden. Si el Premium caduca, deja de funcionar.
2. Entra en <https://developer.spotify.com/dashboard> y crea una app. En **Redirect URIs** pon exactamente `http://127.0.0.1:8888/callback` (con `127.0.0.1`, no `localhost`) y marca **Web API**.
3. Copia `modules/musica/.env.example` a `modules/musica/.env`, pega tu **Client ID** en `SPOTIFY_CLIENT_ID` y pon `MUSICA_SOURCE=live`. El Client ID no es un secreto; la app no usa clave secreta.
4. En el PC, desde la raíz del repo: `python -m modules.musica.backend.login`. Se abre el navegador: acepta el permiso. La sesión queda en `modules/musica/data/token.json` (fuera de Git) y el backend la renueva solo.
5. Reinicia el backend.

`python -m modules.musica.backend.login --estado` dice si hay sesión.

## Permisos que pide
Ver lo que suena (`user-read-playback-state`, `user-read-currently-playing`), controlarlo (`user-modify-playback-state`) y guardar canciones en tus Me gusta (`user-library-read` para saber si ya está, `user-library-modify` para guardarla o quitarla). No lee tus listas ni nada más. Si añadiste los Me gusta después de conectar, vuelve a ejecutar el inicio de sesión una vez para dar el permiso nuevo.

## Privacidad
La tablet nunca habla con Spotify: pide al backend, que consulta cada pocos segundos (`cache_seconds` en `config.yaml`) y guarda solo en memoria. La portada se carga directamente desde los servidores de imágenes de Spotify. Nada de música se guarda en disco, salvo el token.

## Dependencias
Ninguna fuera del núcleo del backend (solo biblioteca estándar). Frontend: `frontend/src/modules/musica/`.
