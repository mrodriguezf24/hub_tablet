# Sonidos del hub

Cada carpeta es un **lote**: un juego completo de sonidos con el mismo estilo. El hub podrá elegir lote (y, si se quiere, ligarlo a un tema). El manifiesto `lotes.json` describe los lotes y los papeles que cubre cada uno.

> **Estado:** conectados. El reproductor es `frontend/src/core/sonidos.js`; el selector de lote, el volumen y los interruptores están en **Ajustes → Pantalla → Sonidos**. Lo elegido se guarda en el dispositivo (`localStorage`, clave `hub.sonidos`).

## Dónde suena cada papel
- **Alarmas** (`alarma-reposo` … `alarma-critico`): la pantalla de alarma reproduce el papel de su nivel; urgente y crítico en bucle hasta apagarla (o 3 minutos). Si la alarma viene de un hábito o del reloj con aviso previo, empieza con `aviso-previo`.
- **Reloj de Hoy** (alarma, temporizador, pomodoro): usan `alarma-urgente`, `alarma-aviso` y `alarma-reposo`, repetidos hasta detenerlos. Una alarma del reloj con aviso previo suena desde su pantalla de alarma, no dos veces.
- **Interfaz** (solo con «Sonidos al tocar»): `ui-clic`, `ui-toggle-on/off`, `ui-deslizar` (cambio de página), `ui-hecho` (hábito o rutina hecha), `ui-error` (una acción que falla) y `reloj-flip` (giro de cifra en el tema Reloj flip).
- `reloj-tic` y los extras de `descargados/` (`despertador`, `alarma-timbre-antiguo`) todavía no se usan en ningún sitio.

## Qué lote suena
Con «Seguir al tema» (por defecto): Yoru → `neon`, terminal Ámbar CRT → `neon`, E-Ink → `minimal`, Periódico y El Diario → `periodico`, el resto (Reloj flip) → `base`. Elegir un lote a mano deja de seguir al tema. Si a un lote le falta un archivo, suena el de `base`.

## Lotes

| Carpeta | Estilo | Tema que le pega | Origen |
|---|---|---|---|
| `base/` | Campanas suaves y bips limpios | cualquiera | propio (síntesis) |
| `neon/` | Cyberpunk futurista: sintetizador, FM, ecos, sonido digital áspero | Yoru y la familia terminal | propio (síntesis) |
| `minimal/` | Notas sueltas de tono puro, cortas y discretas | E-Ink | propio (síntesis) |
| `periodico/` | Máquina de escribir, campanilla, papel y telégrafo | Periódico / El Diario | propio (síntesis) |
| `descargados/` | Los que eligió Mike | cualquiera | terceros (ver Créditos) |

## Papeles (el mismo nombre de archivo en todos los lotes)

| Archivo | Para qué | Bucle |
|---|---|---|
| `alarma-reposo.ogg` | Alarma en nivel REPOSO | |
| `alarma-aviso.ogg` | Nivel AVISO | |
| `alarma-urgente.ogg` | Nivel URGENTE | **sí** (1,2 s justos) |
| `alarma-critico.ogg` | Nivel CRÍTICO | **sí** |
| `aviso-previo.ogg` | Aviso previo de un hábito o alarma (5/10/15/30 min antes) | |
| `reloj-tic.ogg` | Tic del reloj (un segundo) | |
| `reloj-flip.ogg` | Giro de una tarjeta del tema Reloj flip | |
| `ui-clic.ogg` | Toque de botón | |
| `ui-toggle-on.ogg` / `ui-toggle-off.ogg` | Casilla activada / desactivada | |
| `ui-deslizar.ogg` | Cambio de página (deslizar o rueda) | |
| `ui-hecho.ogg` | Tarea, rutina o hábito completado | |
| `ui-error.ogg` | Error (PIN incorrecto, sin sincronizar) | |

**Regla de respaldo:** si un lote no tiene un archivo, el hub usa el de `base/` (`"respaldo": "base"` en `lotes.json`). Así `descargados/` puede tener solo algunos papeles.

`descargados/` además trae dos extras que ningún otro lote tiene: `despertador.ogg` (alarma lo-fi de la mañana) y `alarma-timbre-antiguo.ogg` (sin asignar).

## Volúmenes

Cada sonido está normalizado dentro de su lote: las alarmas son lo más fuerte (la crítica, lo que más) y los clics de interfaz, lo más discreto. Los de `descargados/` se igualaron a un volumen parecido. Si algo se oye fuerte o flojo, se ajusta el segundo valor que devuelve su función en `scripts/generar_sonidos.py` y se vuelve a generar.

## Regenerar o cambiar un sonido

```powershell
cd C:\Mikes\hub_tablet
.\.venv\Scripts\Activate.ps1
pip install numpy scipy
python scripts/generar_sonidos.py frontend/public/sounds            # los cuatro lotes propios
python scripts/generar_sonidos.py frontend/public/sounds neon       # solo uno
```

Hace falta `ffmpeg` en el PATH para obtener los `.ogg`; sin él se quedan los `.wav`. El script no toca `descargados/`.

## Añadir sonidos grabados o un lote nuevo

- Guardarlos con el mismo nombre de papel, en `.ogg` y cortos, dentro de una carpeta nueva, y añadir el lote a `lotes.json`.
- Preferir licencia **CC0**. Si la licencia pide atribución, anotarla en Créditos.
- No usar sonidos de juegos, películas o anime.

## Créditos de sonidos de terceros

Solo `descargados/`. Los nombres de los archivos originales sugieren que vienen de Pixabay; **confirmar la licencia de cada uno antes de hacer público el repo** (hasta donde sé, permite usarlos en un proyecto, pero no redistribuirlos como archivos de sonido sueltos).

| Archivo en `descargados/` | Autor (según el nombre del original) | Original |
|---|---|---|
| `alarma-reposo.ogg` | Universfield | message-notification-199577 |
| `aviso-previo.ogg` | Universfield | new-notification-040-493469 |
| `alarma-aviso.ogg` | Universfield | new-notification-054-494259 |
| `alarma-urgente.ogg` | Universfield | digital-alarm-clock-151920 (recortado a 6 pulsos) |
| `alarma-critico.ogg` | freesound_community | alarm-clock-short-6402 (recortado a 2 s) |
| `despertador.ogg` | Lesiakower | lo-fi-alarm-clock-243766 (primeros 12 s) |
| `alarma-timbre-antiguo.ogg` | Linhmitto | alarmclockring03-254788 (solo el timbrazo) |

Los cuatro lotes propios son síntesis original: sin licencia ni atribución.
