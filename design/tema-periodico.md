# Tema Periódico («El Diario»): referencia de diseño

Úsalo como contexto al pedir cambios de diseño. Cada página del hub es una página de periódico, con
distinta tipografía y maquetación según la sección. Las maquetas están en `design/periodico/*.dc.html`
(HTML autocontenido de 1280x800 con datos de ejemplo; ábrelas en el navegador o léelas como referencia visual).

## Dónde está en el código

- `frontend/src/themes/periodico.css`: las tres paletas (variables CSS). Un tema = este `.css` + una línea en `themes/index.js`.
- `frontend/src/themes/index.js`: seis temas. «El Diario» (layout `periodico`, composición propia): `periodico`, `periodico-sepia`, `periodico-noche`.
  «Periódico» (composición estándar de Yoru con el estilo del periódico): `periodico-estandar`, `periodico-estandar-sepia`, `periodico-estandar-noche`.
  Comparten paletas; `useTheme` pone `data-layout` en `<html>` para que el CSS distinga ambas composiciones.
- `frontend/src/fonts.js`: Newsreader, Barlow Condensed y Gloock (autoalojadas con `@fontsource`).
- `frontend/src/themes/README.md`: lista de variables obligatorias y cómo crear temas.
- `frontend/src/themes/periodico-composicion.css`: forma y maquetación comunes a las tres paletas (filetes, cartelera con
  filas punteadas, titular de la hora en texto, sin kanji ni tornillos). Solo usa variables del tema; se carga sola.
- `layout: 'periodico'` (en `themes/index.js`) da al tema su propia composición, que sigue las maquetas de `design/periodico/`:
  - `components/PaginaPeriodico`: cabecera de sección (cada página con su tratamiento tipográfico) y pie con «Página N» y las páginas
    vecinas. Los números siguen el orden del hub, no el de las maquetas.
  - `modules/inicio/VistaHoyPeriodico`: la Portada (cabecera gótica con el tiempo, titular con la hora, agenda, pendientes, índice y tipo de titular).
    El titular sigue siendo el carrusel de relojes (alarma, mundial, cronómetro, temporizador, pomodoro).
  - `modules/tablero_vida/VistaSemanaPeriodico`: la parrilla de Programación (horas, bloques por franja, línea de «ahora»).
  - Cartas, Clasificados, Pasatiempos, Cultura y Ciencia reutilizan sus componentes; la maquetación sale de `periodico-composicion.css`.
  - Sin ejemplo en las maquetas: Ciencia es un árbol radial (no la lista de niveles) y Pasatiempos son tarjetas de ciclo (no la cuadrícula de 7 días),
    porque los datos del hub son de otro tipo.
- Ganchos en el JSX para que cualquier tema pueda cambiar la presentación: `.jp` (kanji de los subtítulos), `.reloj__texto` y
  `.clima__texto` (cifras en texto en lugar de siete segmentos; los otros temas las ocultan).

## Paletas

| Variable de maqueta | Papel | Sepia | Noche | Uso |
|---|---|---|---|---|
| paper → `--bg` | #ecebe6 | #f1e9bf | #15161a | fondo |
| field → `--panel` | #f5f4ef | #f7f1d2 | #1e1f25 | paneles, campos |
| ink → `--text` | #17181c | #2a2312 | #ebe8df | texto y filetes |
| muted → `--muted` | #55524c | #5e5333 | #a8a496 | texto secundario |
| rule2 → `--edge` | #b9b6ad | #bdb27a | #43444b | filetes finos |
| accent → `--accent` | #b3202a | #b3202a | #ff7a70 | rojo de cabecera, marcas |
| ok → `--ok` | #1f6b3a | #4d6b2f | #7bd389 | estado correcto, subidas |

Por defecto: Portada, Programación, Economía, Cartas, Pasatiempos, Ciencia y Cultura en papel; Clasificados en sepia.
En las maquetas la paleta se cambia con el ajuste `paleta` (sepia, papel, noche).

## Tipografía

- Texto: Newsreader. Cifras y filas tipo cartelera: Barlow Condensed. Sellos y titulares gruesos: Gloock.
- En las maquetas cada sección añade la suya: UnifrakturMaguntia (cabecera de Portada), Libre Caslon (Cartas),
  Libre Franklin (Ciencia), Instrument Serif (Cultura), Barlow (Pasatiempos). Solo las tres primeras están en el código.

## Páginas y secciones

| Página | Módulo del hub | Sección de periódico y rasgos |
|---|---|---|
| 1 Portada | inicio | Cabecera gótica, titular grande con la hora, índice «En este número» con puntos guía |
| 2 Programación | tablero_vida | Cartelera de TV: parrilla de 7 días, línea de «ahora» |
| 3 Cartas | correo | Cartas al director, solo lectura, filtro por cuenta |
| 4 Economía | finanzas | Bolsa: ticker, barras de gasto contra presupuesto; el PIN es un muro de pago |
| 5 Clasificados | radar | Anuncios por columnas, cajas, postulaciones con estado |
| 6 Pasatiempos | rutinas | Crucigrama: una rutina por fila, un cuadro por día |
| 7 Ciencia y saber | habilidades | Suplemento científico: figuras numeradas y gráfica de horas |
| 8 Cultura | musica | Espectáculos: disco, lista de pistas, «En cartelera» |

Equivalencias: niveles de alarma = tipos de titular (normal, última hora, urgente, extra); `--nivel-0..3` son esos cuatro.

## Reglas de diseño

- Colores, fuentes y efectos salen de variables CSS del tema; ningún componente lleva colores fijos.
- Diseños originales; no copiar obras protegidas.
- Contraste de texto ≥ 4.5:1, objetivos táctiles ≥ 44 px, `:active` con `scale(.97)`, respetar `prefers-reduced-motion`.
- Iconos dibujados en SVG, sin emoji. Esquinas rectas (`--radius: 0`), filete de 1 px.
- Los temas claros deben fijar `:root[data-theme="…"] { color-scheme: light }`.

## Prompt de ejemplo para la terminal

```
Lee design/tema-periodico.md y frontend/src/themes/periodico.css. Quiero [cambio] en la página [X].
Usa solo variables del tema, comprueba el contraste en las tres paletas y dime cómo verlo en la tablet.
```
