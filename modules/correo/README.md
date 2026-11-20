# Correo

> Página 3: tus correos importantes de varias cuentas, solo lectura.

## Descripción
Una lista con los correos **sin leer o destacados** de la bandeja de entrada de cada cuenta (sin promociones ni redes) y, al tocar uno, su texto completo a la derecha. Un interruptor ("Todo") muestra también los leídos. Cada cuenta se puede filtrar con su botón.

- **Qué es "importante".** En Gmail, lo que Gmail marca como importante y está sin leer, más lo que destacaste (`importance: gmail` en `config.yaml`; con `unread` sería cualquier correo sin leer, que con bandejas llenas deja pasar mucho ruido). Sin Promociones ni Redes. Para ocultar un remitente concreto añádelo a `hide_senders` (un dominio como `aliexpress.com` cubre también sus subdominios); eso **no borra ni mueve nada** de tu correo.
- **Solo lectura.** El hub no puede enviar, borrar, archivar ni marcar nada. Abrir un correo aquí **no** lo marca como leído.
- **Solo texto.** El contenido de un correo se convierte a texto plano: nunca se carga HTML ni imágenes (un correo puede traer imágenes que avisan al remitente de que lo abriste).
- **Sin guardar contenido.** El cuerpo se pide al abrir el correo y vive solo en la pantalla: ni el navegador ni el servidor lo guardan. La lista (remitente, asunto y primera línea) se guarda 60 s en la memoria del backend.
- **Privacidad en casa.** Al pasar a modo ambiente (pantalla sin tocar) la página se cierra sola y no se ven correos.

## Cuentas
Se definen en `config.yaml` (sin direcciones: la dirección se lee de la cuenta al iniciar sesión).

```yaml
accounts:
  - { id: personal, type: gmail, name: Personal }
  - { id: empleo, type: outlook, name: Empleo }
```

Una cuenta con `enabled: false` queda apagada: no se lee ni se muestra (para activarla, ponlo en `true` o quita la clave y conéctala con `login`).

`type: gmail` usa la API de Gmail; `type: outlook` usa Microsoft Graph y vale para Hotmail / Outlook.com **y** para cuentas de trabajo o escuela (Microsoft 365). Una sola app de Microsoft sirve para todas las cuentas `outlook`.

## Dependencias
- Python: ver `requirements.txt` de este módulo. Instálalas **con el mismo Python con el que arrancas el backend**: `pip install -r requirements.txt` desde la raíz del repo.
- Frontend: `frontend/src/modules/correo/`.

## Modo demo
Sin tocar nada se ven correos ficticios (`data/sample/correos.json`). Verás la etiqueta "Correos de ejemplo".

## Conectar tus cuentas
Copia `.env.example` a `.env` (en esta carpeta) y pon `MAIL_SOURCE=live`. Luego conecta cada cuenta **una sola vez, en el PC**. Comprueba el estado cuando quieras:

```
python -m modules.correo.backend.login --lista
```

### Gmail (una o varias cuentas)
1. En el mismo proyecto de Google Cloud que usas para Calendar: activa la **Gmail API**.
2. En *Pantalla de consentimiento de OAuth* (modo de pruebas), añade cada cuenta de Gmail en **Usuarios de prueba**. Sin eso, Google bloquea el acceso.
3. Si ya tienes `modules/tablero_vida/client_secret.json`, se reutiliza solo. Si no, guarda tu JSON como `client_secret.json` en esta carpeta.
4. Inicia sesión en cada cuenta (el navegador te deja **elegir la cuenta**: comprueba que es la correcta antes de aceptar):
   ```
   python -m modules.correo.backend.login personal
   ```
   El permiso que se pide es solo `gmail.readonly`.
5. En modo de pruebas, Google caduca la sesión a los 7 días: repite el paso 4 cuando la pantalla lo avise.

### Microsoft: Hotmail / Outlook.com y cuentas de escuela o trabajo
Microsoft no usa la API de Google: hace falta registrar una app gratuita (una vez).
1. Entra en <https://entra.microsoft.com> con tu cuenta de Hotmail → *Registros de aplicaciones* → *Nuevo registro*. (Puede pedirte crear un directorio gratuito de Microsoft Entra.)
2. Tipos de cuenta compatibles: **Cuentas en cualquier directorio organizativo y cuentas personales de Microsoft** (así valen Hotmail y las de escuela).
3. URI de redirección: plataforma **Cliente público/nativo (móvil y escritorio)** con el valor `http://localhost`.
4. *Permisos de API* → Microsoft Graph → Permisos delegados → **Mail.Read**.
5. Copia el *Id. de aplicación (cliente)* en `.env`: `MS_CLIENT_ID=...`
6. Inicia sesión:
   ```
   python -m modules.correo.backend.login hotmail
   ```
En Outlook se omite lo que Microsoft clasifica como "Otros" (promociones, redes) cuando `exclude_categories` no está vacío.

## Archivos
- `backend/gmail.py`, `backend/outlook.py`: lectura de cada servicio. `backend/texto.py`: HTML a texto. `backend/cuentas.py`: cuentas y rutas de las sesiones.
- `backend/router.py`: `GET /api/correo/correos?todo=` y `GET /api/correo/mensaje?cuenta=&id=`. Si una cuenta falla (sesión caducada, sin conexión), las demás siguen y el problema se muestra en la lista.
- `data/cuentas/<id>.json`: tu sesión de cada cuenta. **Ignorada por Git.** `data/sample/`: ejemplos (sí se suben).

## Límites conocidos
- Los correos se consultan como mucho una vez por minuto por cuenta.
- Los adjuntos no se muestran; si un correo es solo una imagen o un adjunto, verás un aviso.
- Si la sesión de una cuenta caduca, la lista lo indica con el comando exacto para renovarla.
