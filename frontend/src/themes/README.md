# Temas del hub

Un tema es **un archivo CSS** que define variables bajo `[data-theme="<id>"]`.
Los componentes nunca llevan colores escritos a mano: solo usan estas variables.

## Crear un tema nuevo

1. Copia `yoru.css` a `themes/<id>.css` y cambia el selector a `[data-theme="<id>"]`.
2. Ajusta los valores. **Deben estar todas las variables de la lista de abajo.**
3. Añade una línea en `themes/index.js`:
   ```js
   { id: '<id>', name: 'Nombre visible' },
   ```
4. Listo: aparece en el menú ⋮ de la barra superior. Para que sea el tema por defecto, pon
   `theme: <id>` en `modules/inicio/config.yaml`. (La elección hecha con el
   selector se guarda en `localStorage` y tiene prioridad sobre el YAML.)

No hay que tocar ningún componente.

## Variables obligatorias

| Grupo | Variables |
|---|---|
| Superficies y texto | `--bg` `--panel` `--edge` `--text` `--muted` |
| Siete segmentos | `--seg-on` `--seg-off` `--split-a` `--split-b` |
| Acentos | `--accent` `--accent-solid` `--on-accent` `--kanji` `--ok` `--glow-a` `--glow-b` |
| Panel de salidas (LED) | `--led-text` `--led-row-bg` `--led-dim` `--led-dim-bg` `--led-hot-fg` `--led-hot-bg` `--led-high` `--led-glow` `--board-bg` `--board-edge` |
| Decoración | `--hazard-a` `--hazard-b` `--screw` `--screw-edge` `--bar-empty` `--scanline` `--board-scanline` `--shadow` |
| Alarma | `--alarm-core` `--alarm-off` `--alarm-title` `--alarm-frame-a` `--alarm-frame-b` `--alarm-glow` `--level-off-bg` `--level-off-text` `--level-idle-border` `--btn-secondary` `--stamp-bg` `--stamp-fg` |
| Tipografía | `--font-ui` `--font-jp` `--font-led` `--font-stamp` |
| Forma | `--radius` `--radius-sm` `--border-w` `--seg-skew` |

Notas:

- `--on-accent` es el color del texto sobre `--accent-solid` (botones, pestaña activa).
- `--led-hot-bg` / `--led-hot-fg` pintan la fila "AHORA".
- `--seg-skew` es la inclinación de los dígitos (`0deg` para dígitos rectos).
- Las fuentes se cargan en `src/fonts.js` (autoalojadas con `@fontsource`). Si un
  tema usa otra, instala su paquete `@fontsource/...` e impórtalo allí.
- Contraste mínimo de texto: 4.5:1 sobre su fondo.

## Ejemplo mínimo

```css
[data-theme="papel"] {
  --bg: #f4efe4;  --panel: #fffaf0;  --edge: #cfc6b2;
  --text: #1c1b19;  --muted: #5b5850;
  --seg-on: #1c1b19;  --seg-off: rgba(28, 27, 25, .08);
  --split-a: #c1121f;  --split-b: #1d4e89;
  --accent: #c1121f;  --accent-solid: #c1121f;  --on-accent: #fffaf0;
  --kanji: #c1121f;  --ok: #2a7f3e;
  --glow-a: transparent;  --glow-b: transparent;
  --led-text: #1c1b19;  --led-row-bg: #efe8d6;  --led-dim: #6b6657;
  --led-dim-bg: #e6dfcc;  --led-hot-fg: #fffaf0;  --led-hot-bg: #c1121f;
  --led-high: #c1121f;  --led-glow: transparent;
  --board-bg: #fffaf0;  --board-edge: #cfc6b2;
  --hazard-a: #c1121f;  --hazard-b: #fffaf0;
  --screw: #cfc6b2;  --screw-edge: #a59d89;
  --bar-empty: #ddd5c0;  --scanline: transparent;  --board-scanline: transparent;  --shadow: rgba(0, 0, 0, .15);
  --alarm-core: #c1121f;  --alarm-off: rgba(193, 18, 31, .08);
  --alarm-title: #1c1b19;  --alarm-frame-a: #c1121f;  --alarm-frame-b: #fffaf0;
  --alarm-glow: transparent;  --level-off-bg: #eadfd0;  --level-off-text: #5b3a36;
  --level-idle-border: #cfc6b2;  --btn-secondary: #1c1b19;
  --stamp-bg: #c1121f;  --stamp-fg: #fffaf0;
  --font-ui: "Chakra Petch", "Noto Sans JP", sans-serif;
  --font-jp: "Noto Sans JP", sans-serif;
  --font-led: "Doto", monospace;
  --font-stamp: "Dela Gothic One", sans-serif;
  --radius: 2px;  --radius-sm: 2px;  --border-w: 1px;  --seg-skew: 0deg;
}
```

## Opcional: composición y ajustes finos

- **`layout`** en `themes/index.js`: `'estandar'` (por defecto), `'terminal'`, `'flip'` o `'periodico'` (`flip` y `periodico` traen su propia Hoy; `flip` también su modo ambiente, y `periodico`, cabecera y pie por página).
  Con `'terminal'` la vista Hoy usa la
  composición de consola (reloj/cuenta atrás grande, cuatro niveles de urgencia y módulos laterales). Los temas
  `nerv-neon` y `e-ink` la usan; es la única diferencia con los demás, el resto de variables funciona igual.
- Variables opcionales (si faltan, el comportamiento no cambia):

| Variable | Qué hace | Ejemplo |
|---|---|---|
| `--seg-stretch` | Estrecha los dígitos de siete segmentos (menor de 1 = más altos) | `0.74` |
| `--seg-filter` | Halo (`drop-shadow(...)`) de las cifras; `none` lo quita | `drop-shadow(0 0 .5rem rgba(255,153,0,.7))` |
| `--font-mincho` | Serif japonesa para los kanji grandes de la composición terminal | `"Noto Serif JP", serif` |
| `--led-weight` | Peso de la fuente de las filas LED | `400` |
| `--vencida-mezcla`, `--vencida-texto`, `--vencida-texto-suave`, `--vencida-cifra`, `--vencida-apagado` | Cómo se ve una rutina vencida: cuánto se tiñe el fondo con `--nivel-3` (por defecto 18 %) y los colores de texto, cifras y segmentos apagados sobre él. Un tema monocromo puede invertirla (fondo claro, texto oscuro) | `88%` |
| `--nivel-0` … `--nivel-3` | Color de los cuatro niveles de urgencia de la página Rutinas (reposo, aviso, urgente, crítico). Sin definirlos se usan `--ok`, `--led-text`, `--led-high` y `--accent` | `#25e6d5` |
| `--portada-filtro` | Filtro de las portadas de la página Música y de la tarjeta "Sonando" del modo ambiente (un tema monocromo las pasa a grises). Sin definirlo no se filtran | `grayscale(1) contrast(1.15)` |

- Las fuentes nuevas (Oswald, Share Tech Mono, Noto Serif JP) se cargan en `src/fonts.js`.

## Temas claros y `color-scheme`

`styles/base.css` fija `:root { color-scheme: dark }` para que los controles nativos salgan oscuros. Un tema claro
debe sobrescribirlo con un selector más específico (el orden de carga no ayuda, `base.css` se importa después):

```css
:root[data-theme="<id>"] { color-scheme: light; }
```

`periodico.css` es un ejemplo: un solo archivo con tres paletas (`periodico`, `periodico-sepia`, `periodico-noche`),
lo común en un bloque compartido y solo el color en cada paleta. Cada paleta lleva su línea en `index.js`.
