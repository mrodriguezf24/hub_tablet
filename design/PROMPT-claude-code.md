# Prompt para Claude Code: rediseño del hub (tema Yoru)

Pégalo dentro de Claude Code, abierto en `C:\Mikes\hub_tablet`.

```
Lee primero: frontend/src/App.jsx, frontend/src/App.css, frontend/src/main.jsx, modules/inicio/config.yaml, modules/tablero_vida/config.yaml y modules/tablero_vida/backend/router.py. Después revisa design/propuestas/ (ver REFERENCIAS).

OBJETIVO
Rediseñar el frontend del hub con la estética "Yoru" (cyberpunk / tecnoindustrial con tonos japoneses) y dejarlo preparado para temas intercambiables. Usa las skills emil-design-eng, impeccable y frontend-design.

REFERENCIAS (design/propuestas/)
- AC-hoy.dc.html y AC-alarma.dc.html: tema "yoru" (sumi, washi, bermellón, ámbar).
- ACC-hoy.dc.html y ACC-alarma.dc.html: tema "yoru-neon" (asfalto, magenta, cian, amarillo ácido).
- temas.json: los tokens de color de cada tema y las tipografías.
Son maquetas HTML estáticas de 1280x800 con estilos en línea. Se pueden abrir en el navegador; si algo no se ve, léelas como código. Son la fuente de verdad para tamaños, espaciados, geometría de los dígitos y textos de ejemplo. No las copies tal cual: conviértelas en componentes React.

TEMAS INTERCAMBIABLES (requisito central)
1. Ningún componente lleva colores escritos a mano. Todo sale de variables CSS con los nombres de temas.json (--bg, --panel, --edge, --seg-on, --seg-off, --split-a, --split-b, --accent, --kanji, --led-text, etc.).
2. Cada tema es un archivo: frontend/src/themes/<nombre>.css, que define las variables bajo [data-theme="<nombre>"]. Crea yoru.css y yoru-neon.css.
3. Un registro frontend/src/themes/index.js con la lista de temas (id y nombre visible). Añadir un tema nuevo = un .css y una línea en el registro, sin tocar componentes.
4. El tema activo se lee de modules/inicio/config.yaml (clave theme, por defecto "yoru") y se puede cambiar con un selector pequeño en pantalla (toque, guardado en localStorage). Se aplica con data-theme en <html>.
5. Los temas también pueden sobrescribir tipografía, radio y grosor de bordes mediante variables, no solo color.
6. Documenta en frontend/src/themes/README.md cómo crear un tema nuevo: lista de variables obligatorias y un ejemplo mínimo.
7. El hub es reproducible: debe funcionar con datos de ejemplo tras clonar el repositorio.

COMPONENTES
- SegmentDisplay: SVG de siete segmentos con los segmentos apagados visibles (value, tamaño, split de color opcional con --split-a y --split-b). Usa la geometría de las maquetas.
- DeparturesBoard: panel de salidas (cabecera, columnas, filas LED con fuente Doto, fila del evento en curso resaltada con "AHORA", filas vacías para completar el panel). Es genérico: recibe columnas y filas, para reutilizarlo en las otras páginas del hub. Se usa para Agenda y Pendientes.
- AlarmScreen: pantalla completa con cuenta regresiva mm:ss.cc en siete segmentos, nombre de la alarma, barra de tiempo restante, niveles de urgencia (REPOSO, AVISO, URGENTE, CRÍTICO con su kanji 平常, 注意, 緊急, 危険) y botones "Posponer 5 min" y "Apagar alarma". Umbrales sugeridos, configurables en config.yaml: más de 15 min reposo, entre 5 y 15 aviso, entre 1 y 5 urgente, menos de 1 crítico. Los centésimos con requestAnimationFrame. Respeta prefers-reduced-motion.
- Vista Hoy, Semana y modo ambiente: rediséñalas con el mismo lenguaje y mantén su funcionamiento actual.

DATOS Y BACKEND
- Mantén los endpoints actuales. No toques .env, .gitignore ni la autenticación de Google.
- La alarma aún no tiene fuente de datos: usa un archivo de ejemplo modules/inicio/data/sample/alarmas.json y, si hace falta, un endpoint mínimo /api/inicio/alarmas en modules/inicio/backend/router.py siguiendo las convenciones existentes. Al final dime qué haría falta para conectarlo a Google Calendar.

TÉCNICA
- Pantalla objetivo: tablet horizontal 1280x800 (16:10), táctil. Usa rem y clamp para que escale a 1920x1200. Botones y zonas táctiles de al menos 44 px.
- Fuentes autoalojadas con @fontsource (Chakra Petch, Noto Sans JP, Doto, Dela Gothic One) para que funcione sin internet.
- Cada componente en su carpeta con sus estilos; estructura pensada para que cada módulo del hub pueda aportar sus propios componentes.
- Estética original: no copies pantallas, nombres ni logos de series o películas.
- Accesible: contraste mínimo 4.5:1 en texto, foco visible, aria-label en el reloj.
- No cambies nada fuera de frontend/ salvo lo indicado en DATOS Y BACKEND.

PROCESO
1. Antes de escribir código, muéstrame un plan corto: estructura de carpetas, lista de tokens y orden de trabajo. Espera mi confirmación.
2. Trabaja en pasos pequeños: (a) tokens y temas, (b) SegmentDisplay y reloj, (c) DeparturesBoard, (d) vista Hoy, (e) Semana y ambiente, (f) AlarmScreen.
3. Después de cada paso, comprueba que compila con npm run build en frontend/ y dime cómo verlo en la tablet.
4. No hagas commits ni uses git: los ejecuto yo. Al terminar cada paso, lista los archivos cambiados.
```
