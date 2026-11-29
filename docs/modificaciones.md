# Modificaciones planeadas del hub

> Documento de trabajo para Claude Code y para Mike. Describe los cambios que Mike quiere hacer, con los archivos reales que tocan, qué debe verse al terminar y qué decisiones siguen abiertas.
> Creado el 2026-11-29. Reglas y arquitectura: `CONTEXTO.md`. Estado: `CHECKLIST.md`.
> Mientras Mike no pida lo contrario, **no se construye nada de aquí por iniciativa propia**: se trabaja un bloque a la vez, en el orden de la sección «Orden recomendado».

## Estado (2026-11-29)

Hechos, sin commit: **5.3** (bug de volver a Inicio), **3 + 5** (panel `components/Ajustes/` con pestañas Temas · Pantalla · Cuentas; ajustes en `core/useAjustes.js`, excepción de Música activa por defecto) y **4** (`FAMILIAS` en `themes/index.js`; Periódico unido con interruptor de composición). La pestaña Cuentas es solo la guía (opción A sin estado de sesiones). **2** (aviso previo 5/10/15/30 min en las alarmas del reloj; `ocurrenciasConAviso` en `useAlarmas.js` está pensado para que Hábitos lo reutilice con otro `prefijo`). **1** (página Hábitos: `modules/habitos/` y `frontend/src/modules/habitos/`; días «todos» o «elegir» por hábito; usa el aviso previo del bloque 2). **7** hecho (Periódico en el teléfono: `themes/periodico-movil.css`, una columna con desplazamiento vertical bajo 700 px; Programación se lee como lista por días; el viewport ya permite ampliar con dos dedos; límites: el manifiesto de la PWA sigue en `landscape` y el dial de Habilidades queda recortado en los bordes a 390 px). **8** hecho (sonidos: `frontend/src/core/sonidos.js`; Ajustes → Pantalla → Sonidos con interruptor, volumen, clics, lote y «Probar»; caché de `/sounds/` en `sw.js`). **6** hecho con la opción A (panel de estado y guía en Ajustes → Cuentas; `modules/cuentas/`, `GET /api/cuentas/estado`; el login sigue siendo por terminal). Pendiente de decidir, no de construir: B y C, que solo tienen sentido tras ver si el token de producción deja de caducar (hacia el 5-6 dic). Sin hacer del 8: el aviso por volumen del sistema a cero (un navegador no puede leerlo) y confirmar la licencia de `descargados/` antes de publicar el repo.

## Reglas que aplican a todos los bloques

- Ningún color, fuente ni efecto fijo en componentes: todo sale de las variables CSS de `frontend/src/themes/`.
- Cada módulo nuevo es reproducible: `README.md`, `.env.example`, `config.yaml` y `data/sample/` con datos ficticios. Si algo rompe el modo demo, no está terminado.
- Los datos reales (`data/`, `.env`, `token*.json`, `client_secret*.json`) no se suben a Git.
- Cambios que tocan la autenticación de Google, el PIN de finanzas o datos personales: decir el riesgo **antes** de aplicarlos.
- Al terminar un bloque: `npm run build` en `frontend/`, cómo verificarlo en la tablet, mensaje de commit en español y actualizar `CHECKLIST.md`.
- Antes de cada commit, `git status`. Hoy hay carpetas ajenas sin seguir (`.adal/`, `.claude/`, etc.): añadir solo los archivos del cambio, no `git add .`.

---

## 1. Página nueva: Hábitos

**Qué es.** Un organizador del día a día: despertarse a las 6, desayunar a cierta hora, etc. Cada hábito tiene una hora y puede llevar un aviso previo.

**Qué pide Mike.**
- Lista de hábitos del día con su hora (por ejemplo, 06:00 despertar, 07:30 desayunar).
- En cada hábito, poder **marcar** que quiere aviso y elegir cuánto antes: **30, 15, 10 o 5 minutos**.
- Ese aviso genera una alarma que suena antes de la actividad, con la pantalla de alarma del hub (ver bloque 2).

**Cómo encaja en el código.**
- Entrada nueva en `VISTAS` de `frontend/src/App.jsx` (`{ id: 'habitos', label: 'Hábitos', jp: '習慣' }`) y su rama en el render. La rueda de páginas se reparte sola. Hay que añadir `'habitos'` a la lista que quita el botón «Nuevo» de la barra superior.
- Frontend en `frontend/src/modules/habitos/`; backend en `modules/habitos/backend/` (`router.py`, `almacen.py`, siguiendo el patrón de `modules/rutinas/`); datos reales en `modules/habitos/data/habitos.json` (en `.gitignore`) y ficticios en `data/sample/`.
- Registrar el router en `backend/app/main.py` como el resto de módulos.

**Diferencia con Rutinas (para no duplicar).** `rutinas` ya existe y es otra cosa: tareas que **se repiten cada N días o usos** (lavar ropa, filtro de la secadora) con barra de ciclo. Hábitos es el **horario diario por hora** con aviso previo. Son páginas distintas; si más adelante se quiere unirlas, es una decisión aparte.

**Debe verse al terminar.**
- En modo demo aparecen hábitos de ejemplo ficticios.
- Crear, editar, borrar y reordenar un hábito desde la tablet.
- Elegir días de la semana (por ejemplo, solo entre semana) y la antelación del aviso.
- Una marca simple de «hecho hoy» (alcance mínimo; rachas y estadísticas quedan fuera hasta que Mike las pida).

**Decisiones abiertas.**
- ¿Los hábitos se repiten **todos los días** o también hay que elegir días de la semana? (Propuesta: elegir días, por defecto todos.)
- ¿Los avisos se miden en **minutos** solamente o también en segundos? En la parte de alarmas Mike dijo «10 minutos, 10 segundos, dependiendo»; para hábitos solo habló de minutos. (Propuesta: minutos para hábitos; en alarmas, minutos y la escalada por niveles que ya existe.)

---

## 2. Alarmas: que el aviso previo salga también en las alarmas creadas por Mike

**El problema.** Hoy la «alarma espontánea» que sale (por ejemplo, «Salir hacia el gimnasio») es la pantalla `AlarmScreen`, que se dispara **solo con las alarmas que llegan del backend** (`/api/inicio/alarmas`, de ejemplo en `modules/inicio/data/sample/alarmas.json`, o de Calendar) mediante `useAlarmas.js`, `show_before_minutes: 30`. Las alarmas que Mike crea en el reloj de la página Hoy (`useRelojes.js`, carrusel de relojes) **no pasan por ahí**: solo suenan a la hora exacta, sin aviso previo ni niveles.

**Qué pide Mike.** Que al crear una alarma en el reloj de Hoy se pueda elegir un aviso previo y salga esa misma pantalla de alarma con sus niveles (reposo, aviso, urgente, crítico). Lo mismo para Hábitos.

**Propuesta.**
- Cada alarma de `useRelojes` gana un campo `avisoMin` (0, 5, 10, 15, 30). El editor de alarmas del reloj lo ofrece como selector.
- Un solo lugar decide qué pantalla de alarma se ve: `useAlarmas.js` pasa a unir tres fuentes (backend, alarmas del reloj, hábitos con aviso) en la misma lista. Así `AlarmScreen`, «Posponer» y «Apagar» funcionan igual para todas.
- La configuración `alarm.show_before_minutes` de `modules/inicio/config.yaml` queda como valor por defecto cuando una alarma no define el suyo.
- Las alarmas de ejemplo de `sample/alarmas.json` siguen existiendo solo en modo demo.

**Debe verse al terminar.** Crear una alarma para dentro de 12 minutos con aviso de 10: a los 10 minutos aparece la pantalla de alarma con su cuenta atrás y sube de nivel hasta la hora. Recargar la página no la pierde (el estado va a `localStorage` como hoy). Probar con `?alarma=6` sigue funcionando.

**Límite conocido.** Los avisos solo suenan con el hub abierto en la tablet (no es una notificación del sistema).

---

## 3. Menú de ajustes con pestañas

**Hoy.** El botón ⋮ abre `frontend/src/themes/ThemeMenu/ThemeMenu.jsx`: una lista plana con todos los temas y, debajo, casillas de pantalla (completa, siempre encendida, vibración, instalar).

**Qué pide Mike.** Un menú de ajustes más completo, con **pestañas**: una de **Temas**, una de **Pantalla**, una de **Cuentas**. Al tocar ⋮ se abre una ventana o panel con esas pestañas.

**Propuesta.**
- Nuevo componente `frontend/src/components/Ajustes/` (reutilizando `Sheet` si encaja) con pestañas **Temas · Pantalla · Cuentas**. El ⋮ de `TopBar` abre este panel en lugar del menú desplegable.
- Las casillas que hoy cuelgan de `acciones` en `App.jsx` (pantalla completa, siempre encendida, vibración, instalar) pasan a la pestaña **Pantalla**.
- Accesibilidad y teclado: foco al abrir, `Escape` cierra, pestañas con flechas (el `ThemeMenu` actual ya lo hace; conservarlo).

---

## 4. Temas agrupados por familia, con cambio de color dentro de la interfaz

**Hoy.** `frontend/src/themes/index.js` lista 14 temas planos. Hay cuatro familias que Mike quiere ver como una sola:

| Familia | Temas actuales (ids) | Composición (`layout`) |
|---|---|---|
| **Yoru** | `yoru`, `yoru-neon`, `yoru-lima`, `yoru-ambar` | estándar |
| **Terminal** | `nerv-neon` (Ámbar CRT), `e-ink` (E-Ink mono) | `terminal` |
| **Reloj flip** | `flip`, `flip-noche` | `flip` |
| **Periódico** | `periodico-estandar`(+`-sepia`, `-noche`) y `periodico`(+`-sepia`, `-noche`) «El Diario» | estándar y `periodico` |

**Qué pide Mike.** En la pestaña **Temas**, elegir primero la familia y luego, dentro de ella, la variante de color.

**Propuesta (la barata y recomendada).**
- No tocar ni fusionar los `.css`: cada variante sigue siendo un tema con su `id` (así no se rompe lo guardado en `localStorage` `hub.theme`).
- En `themes/index.js` añadir la agrupación (por ejemplo `FAMILIAS = [{ id: 'yoru', name: 'Yoru', variantes: ['yoru', 'yoru-neon', 'yoru-lima', 'yoru-ambar'] }, …]`) y que cada variante lleve un nombre corto («Base», «Neón», «Lima», «Ámbar») y una muestra de color pintada con su propio `data-theme`.
- La pestaña **Temas** muestra las familias y, al elegir una, sus variantes como muestras de color.

**Alternativa (cara, no recomendada ahora).** Un selector de color libre. Obliga a calcular variables derivadas (`--seg-on`, `--glow-a`, `--led-hot-*`…) y a garantizar el contraste de texto ≥ 4.5:1 que exige `themes/README.md`. Solo si Mike la pide.

**Decisiones abiertas.**
- **Periódico y El Diario**: Mike los nombró por separado y a la vez como si fueran lo mismo. En el código son dos composiciones con las mismas tres paletas (papel, sepia, noche). ¿Una sola familia «Periódico» con un interruptor de composición (estándar / El Diario) y un selector de paleta? (Propuesta: sí.)
- **Reloj flip**: Mike dijo «reloj flip de noche». Hoy hay `flip` y `flip-noche`; el diseño habla de tres alternativas más (piedra, grafito, ámbar). ¿Las dos actuales basta como variantes por ahora?

---

## 5. Ajustes de pantalla (pestaña «Pantalla»)

Mike quiere controlar la pantalla suspendida (modo ambiente) y dónde vuelve al despertar. Todo vive en la pestaña **Pantalla** y se recuerda en el dispositivo (`localStorage`, con el patrón de `frontend/src/core/useGuardado.js`).

### 5.1 Modo ambiente (pantalla suspendida)
- Interruptor **activar/desactivar** el modo ambiente. Hoy solo se controla desde `modules/inicio/config.yaml` (`ambient_mode.enabled`, `idle_minutes`); la elección en pantalla debe tener prioridad sobre el YAML, igual que hace el tema.
- Selector de **minutos de inactividad** (por ejemplo 1, 2, 5, 10, 30, nunca).

### 5.2 Excepciones por página (la Música)
- Opción para **no entrar en modo ambiente mientras se está en una página concreta**, empezando por **Música**: Mike quiere controlar la reproducción sin que la pantalla se suspenda. Implementación en `App.jsx`: el temporizador de inactividad (`ambienteActivo`) también consulta si la vista actual está en la lista de excepciones.
- La lista de excepciones se muestra como casillas, una por página.

### 5.3 Bug: vuelve siempre a Inicio
**Causa encontrada.** En `App.jsx`, la función `despertar()` hace `setVista('hoy')` al salir del modo ambiente, y además `useState('hoy')` arranca siempre en Hoy.

**Propuesta.**
- Quitar `setVista('hoy')` de `despertar()` para que, al tocar la pantalla suspendida, se vuelva a **la página donde se estaba** (por ejemplo, Habilidades).
- Mantener el salto a Hoy solo cuando suena una alarma, un temporizador o un pomodoro (ahí sí hace falta ver el aviso con «Detener»); ese efecto llama hoy a `despertar()`, así que hay que separar las dos cosas.
- Opción en la pestaña **Pantalla**: «Al despertar, volver a: **la última página** / **Hoy**» (por defecto, la última página).
- Extra opcional: recordar la última página también al **recargar** la app (guardarla con `useGuardado`).

### 5.4 Lo que ya existe y se muda aquí
Pantalla completa, pantalla siempre encendida (Wake Lock, requiere HTTPS), vibración al tocar e instalar como app, hoy en `acciones` de `App.jsx`.

---

## 6. Conectar cuentas desde la interfaz (pestaña «Cuentas»)

**Qué pide Mike.** No repetir el login por terminal cada vez que caduca el token, y que **otra persona que clone el repo** pueda conectar sus propias cuentas de Google (Calendar, Tasks y correo) desde el hub.

**Cómo funciona hoy.** El login se hace por consola: `python -m modules.tablero_vida.backend.google_login --escritura` y `python -m modules.correo.backend.login`. Las credenciales están en `modules/tablero_vida/client_secret.json`; las sesiones, en `modules/tablero_vida/data/token.json` y `modules/correo/data/cuentas/<id>.json`. Desde el 28 nov la app de Google está en producción, así que el token no debería caducar a los 7 días (pendiente de confirmar hacia el 5-6 dic).

**⚠ Riesgos que hay que decidir antes de construir** (regla del proyecto: avisar antes de tocar autenticación de Google):
1. **El backend escucha en `0.0.0.0:8000` y no tiene autenticación general.** Un botón «Conectar cuenta» o «Subir `client_secret.json`» accesible desde la red local o Tailscale permitiría a cualquiera con acceso a esa red cambiar las cuentas conectadas. Hay que proteger estas rutas (PIN, o aceptarlas solo desde el propio PC).
2. **El inicio de sesión de Google no puede ocurrir en la tablet con el flujo actual**: el flujo de «aplicación de escritorio» abre el navegador del **PC** que corre el backend. Abrirlo en la tablet exige un cliente OAuth de tipo web con una dirección de retorno que apunte al hub (por ejemplo, la dirección `.ts.net` con HTTPS). Cada persona que clone el repo tendría que crear **su propio proyecto de Google Cloud** y su propio `client_secret.json`; el repo nunca puede incluir uno.
3. **Nunca mostrar** tokens, secretos ni el contenido de `.env` en la interfaz: solo estado («conectada», «caducada», cuenta y permisos).

**Opciones (con su costo).**
- **A. Panel de estado y guía (barato).** La pestaña muestra qué cuentas están conectadas, con qué permisos (lectura / escritura), si la sesión funciona o caducó, y las instrucciones paso a paso con el comando exacto para copiar. El login sigue siendo por terminal en el PC. No abre superficie de ataque nueva.
- **B. Botón «Conectar» que lanza el login en el PC (medio).** El backend arranca el flujo de escritorio y el navegador se abre **en el PC**. Útil si Mike está frente al PC; no resuelve conectar desde la tablet. Requiere proteger la ruta.
- **C. Flujo web completo desde la tablet (caro).** Cliente OAuth web, dirección de retorno HTTPS, subida guiada de `client_secret.json`, ruta protegida. Es lo que de verdad permite a un tercero conectar sus cuentas sin terminal, pero es el cambio más grande y el que más riesgo toca.

**Propuesta.** Empezar por **A** (útil ya y sin riesgo), y decidir con Mike si merece la pena **C** después de ver cómo se comporta el token en producción. Las cuentas de Outlook (`empleo`, `ipn`, `salle`) siguen apagadas hasta registrar la app de Microsoft; la pestaña puede mostrarlas como «desactivada».

---

## 7. Tema Periódico en el teléfono

**Qué pide Mike.** Ya conectó el hub al móvil y quiere **leer el tema Periódico en sus tres paletas** (papel, sepia, noche) en el teléfono.

**Recomendación: orientación vertical (retrato).** Es como se usa un teléfono, se lee a una mano y un periódico se adapta bien a columnas que se apilan con desplazamiento vertical. Las maquetas actuales (`design/periodico/`, 1280×800) están pensadas en horizontal y no caben en un móvil.

**Propuesta.**
- Un punto de corte para pantallas estrechas (ancho ≲ 700 px) en `frontend/src/themes/periodico-composicion.css` (hoy solo hay un `@media (min-aspect-ratio: 1/1)`): una columna, titulares y cabecera reducidos, tamaño de texto legible sin hacer zoom.
- La **navegación** en móvil: la cabecera y el índice de secciones de `PaginaPeriodico` pasan a una barra compacta (por ejemplo, índice desplegable o barra inferior), porque la rueda de páginas y el deslizar en horizontal estorban con el dedo en un teléfono.
- Aplica a las tres paletas a la vez (son el mismo archivo `periodico.css` con variables), sin colores fijos.
- No fijar la orientación en el manifiesto de la PWA: afectaría también a la tablet. Se resuelve solo con CSS.
- **Revisar** `frontend/index.html`: el viewport lleva `maximum-scale=1, user-scalable=no`, lo que impide ampliar el texto en el móvil. Valorar permitir el zoom.
- Opcional, solo si Mike lo pide: una versión horizontal para el teléfono girado (en horizontal podría reutilizar la composición actual).

**Debe verse al terminar.** Abrir el hub por Tailscale en el teléfono con cada paleta, leer Portada, Programación, Cartas, Economía y las demás sin desplazarse hacia los lados, y con los botones tocables sin error.

---

## 8. Sonidos (lotes) y selector

**Hoy.** Ya existen los archivos en `frontend/public/sounds/` (ver su `README.md` y `lotes.json`), pero el hub **no reproduce nada**.

**Lotes disponibles.** `base`, `neon` (cyberpunk), `minimal`, `periodico` (máquina de escribir y telégrafo) y `descargados` (los que eligió Mike). Todos usan los mismos 13 nombres de archivo; si un lote no trae uno, se usa el de `base`.

**Qué pide Mike.** Que el hub deje **elegir el lote** y que se pueda cambiar.

**Propuesta.**
- Un único reproductor (`frontend/src/core/sonidos.js`) que lee `/sounds/lotes.json`, carga el lote elegido y reproduce por papel (`sonar('alarma-critico')`). Las alarmas urgente y crítica se repiten en bucle hasta apagarlas.
- En **Ajustes → Pantalla**: interruptor general de sonidos, volumen, interruptor aparte para los clics de interfaz (apagado por defecto) y el **selector de lote** con un botón «Probar» por lote.
- Opción «Ligar el lote al tema»: Yoru → `neon`, E-Ink → `minimal`, Periódico → `periodico` (la sugerencia viene en `lotes.json`). Si Mike prefiere uno fijo, se desactiva.
- El lote y el volumen se guardan en `localStorage` (`useGuardado`), como el resto de ajustes de pantalla.
- Los sonidos de `public/` se añaden a la caché del service worker (`sw.js`) para que sigan sonando sin conexión.

**Límites y riesgos.**
- Los navegadores no dejan reproducir audio hasta el primer toque; el hub ya pide uno para la pantalla completa, así que sirve.
- Las alarmas no deben depender de que la tablet no esté en silencio: avisar si el volumen del sistema está a cero cuando suene una.
- `descargados/` es de terceros (probablemente Pixabay): confirmar la licencia antes de hacer público el repo.

**Debe verse al terminar.** Cambiar de lote en Ajustes y oír la diferencia al instante con «Probar»; que una alarma urgente suene en bucle hasta pulsar «Apagar»; que, con los clics desactivados, los botones queden en silencio.

---

## Orden recomendado

De lo más pequeño y útil a lo más grande. Cada punto es un commit propio.

| # | Bloque | Tamaño | Por qué en este orden |
|---|---|---|---|
| 1 | 5.3 Bug de volver a Inicio | Muy pequeño | Un cambio en `App.jsx`; arregla lo que más molesta hoy. |
| 2 | 3 + 5 Menú de ajustes con pestañas (Temas y Pantalla), incluyendo excepción de Música | Mediano | Crea el panel que alojan los demás bloques. |
| 3 | 4 Familias de temas | Pequeño-mediano | Va dentro de la pestaña Temas del punto anterior. |
| 4 | 2 Aviso previo en alarmas del reloj | Mediano | Prepara la lista única de alarmas que Hábitos necesita. |
| 5 | 1 Página Hábitos | Grande | Depende del bloque 2 para los avisos. |
| 6 | 7 Periódico en móvil | Mediano | Independiente; se puede adelantar si Mike lo usa ya. |
| 7 | 6 Cuentas (primero opción A) | Pequeño (A) / grande (C) | Toca la autenticación; se decide con calma. |
| 8 | 8 Sonidos y selector de lote | Mediano | Usa el panel de ajustes del punto 2 (ya hecho); las alarmas y los hábitos ganan mucho con él. |

## Preguntas abiertas para Mike

1. Hábitos: ¿días de la semana por hábito o todos los días?
2. Alarmas: ¿avisos solo en minutos (5/10/15/30) o también en segundos?
3. Temas: ¿una sola familia «Periódico» que une Periódico y El Diario con un interruptor de composición?
4. Cuentas: ¿empezamos con la opción A (panel de estado y guía) y dejamos la C para más adelante?
5. Móvil: ¿te sirve vertical para el Periódico y dejamos la horizontal fuera por ahora?
