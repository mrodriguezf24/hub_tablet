# Tema Reloj flip: referencia de diseño

Úsalo como contexto al pedir cambios de diseño. El hub se ve como un reloj de sobremesa: el reloj de tarjetas que
giran es el protagonista y el resto es discreto. Las maquetas están en `design/flip/*.dc.html` (HTML autocontenido
de 1280x800 con datos de ejemplo y animación real; ábrelas en el navegador o léelas como referencia).

## Dónde está en el código

Dos temas: `flip` (normal: fondo marrón y carcasas gris claro) y `flip-noche` (carcasas marrón oscuro). Layout `flip`.

- `frontend/src/themes/flip.css`: las dos paletas (variables CSS), con la cara, la sombra y el numeral por nivel
  (`--nivel-N-cara`, `--nivel-N-cara2`, `--nivel-N-num`) y `--nivel-N` como color de texto o barra sobre la carcasa.
  Las variables base son las de la CARCASA; lo que va directamente sobre el fondo usa `--flip-on-bg*`.
- `frontend/src/themes/flip-composicion.css`: el resto de páginas. Cada página es una carcasa grande con tarjetas más tenues,
  y las cifras de siete segmentos (`SegmentDisplay`, vía `data-valor`) pasan a fichas partidas con bisagra.
- `frontend/src/components/FlipDigitos`: las tarjetas que giran.
- `frontend/src/modules/inicio/VistaHoyFlip`: Hoy (el reloj sigue siendo el carrusel de alarma, mundial, cronómetro, temporizador y pomodoro).
- `frontend/src/modules/inicio/VistaAmbienteFlip`: el modo ambiente (sin la tarjeta «Sonando»).
- Los niveles de la cuenta atrás salen de `nivelDe()` con los umbrales de `alarm.thresholds_minutes`, los mismos que la alarma;
  los tiempos de la tabla de arriba son los de la maqueta.


## Maquetas

| Archivo | Qué es |
|---|---|
| `design/flip/Flip_Hoy.dc.html` | Pantalla Hoy: reloj flip grande, fecha, clima, segundos, cuenta atrás con niveles, agenda y pendientes |
| `design/flip/Flip_Ambiente.dc.html` | Modo ambiente: solo el reloj a pantalla completa, fecha, clima y siguiente evento |

Los ajustes de cada maqueta son `paleta` (marca, piedra, grafito, ambar) y `ritmo` (demo = 1 min cada 3 s para ver
el giro, real = hora del sistema).

## Paleta «marca» (la elegida, con los colores de Mike)

| Color | Hex | Uso |
|---|---|---|
| Gris claro | #F1F1F1 | panel (carcasa), numeral del nivel Reposo |
| Ámbar | #FDB827 | numerales del reloj, cara del nivel Crítico |
| Azul | #21209C | cara de las tarjetas, acento (siguiente evento, barra de segundos) |
| Marrón oscuro | #23120B | fondo, texto, cara del nivel Urgente, numeral del nivel Crítico |

Derivados: línea #CFCBC8, texto secundario #5B473D, azul oscuro de la mitad inferior #1B1A85, bisagra #0E0D45,
chip #E4E1DE, apagado #DAD6D2. En el modo ambiente (fondo marrón) el texto pasa a #F1F1F1 y el acento a ámbar.
Las otras paletas (piedra, grafito, ámbar) son alternativas; el listado completo está en `PAL` dentro de cada maqueta.

## Niveles de la cuenta atrás

La cuenta atrás al próximo evento usa los cuatro niveles de alarma del hub. En el hub real cambian solos con el
tiempo que falta; en la maqueta son botones solo para probarlos. Cada nivel cambia la cara de la tarjeta y el
numeral (se distinguen por luminosidad, no solo por tono):

| Nivel | Cuándo | Cara | Numeral |
|---|---|---|---|
| Reposo | más de 3 h | azul | #F1F1F1 |
| Aviso | 1 a 3 h | azul | ámbar |
| Urgente | 15 min a 1 h | marrón | ámbar |
| Crítico | menos de 15 min | ámbar | marrón |

Equivale a `--nivel-0..3` del código. Para el tema se propone definir por nivel la cara, su sombra y el numeral
(por ejemplo `--nivel-N-cara`, `--nivel-N-cara2`, `--nivel-N-num`); hoy `--nivel-N` es un solo color.

## Tipografía

- Numerales: Big Shoulders Display 800 (`@fontsource/big-shoulders-display`). Texto: Barlow (`@fontsource/barlow`).
- Fuera de las cifras no hay más fuentes: títulos en Barlow 700, texto 16-18 px.

## La tarjeta que gira

Cada dígito es una tarjeta de `0.64em x 0.92em` (se dimensiona con `font-size`) con cuatro capas:
- mitad de arriba fija con el valor NUEVO y mitad de abajo fija con el valor VIEJO;
- una hoja de arriba con el valor viejo que cae (`rotateX(0 → -90deg)`, 0.3 s, ease-in) y una hoja de abajo con el
  valor nuevo que sube (`rotateX(90deg → 0)`, 0.3 s con retraso de 0.3 s, ease-out);
- bisagra de 2 px en el centro y dos pivotes pequeños a los lados.

Para repetir la animación al cambiar el valor se alternan dos keyframes idénticos (`ftA`/`ftB`, `fbA`/`fbB`) según
la paridad de cambios del dígito. Con `prefers-reduced-motion` se oculta la hoja de arriba y se quita la animación.
El componente sabe el valor anterior de cada dígito (`{ c: actual, p: previo, n: cambios }`) y solo anima los que cambian.

## Reglas de diseño

- Lo único que se mueve solo es el giro de las cifras; no añadir más animación decorativa.
- Colores y fuentes salen de variables del tema; ningún componente lleva colores fijos.
- Contraste ≥ 4.5:1, objetivos táctiles ≥ 44 px, `:active` con `scale(.97)`, iconos en SVG sin emoji.
- Los niveles se distinguen también por luminosidad, no solo por color.
- El reloj es el protagonista: no competir con él con más tarjetas grandes.

## Prompt de ejemplo para la terminal

```
Lee design/tema-flip.md y mira design/flip/Flip_Hoy.dc.html. Quiero [cambio] en [la pantalla o el componente].
Usa solo variables del tema, comprueba el contraste en cada nivel y dime cómo verlo en la tablet.
```
