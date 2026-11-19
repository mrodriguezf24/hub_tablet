# Especificación Técnica: Reloj Dual Estilo NERV / Evangelion

## 1. Objetivo del Proyecto
Desarrollar una aplicación web autocontenida (un único archivo `.html` con CSS y JavaScript integrados) que replique la interfaz del contador de tiempo límite de *Neon Genesis Evangelion*. El sistema debe contar con una arquitectura de **temas intercambiables en tiempo real** utilizando atributos de datos (`data-theme`) y variables CSS, permitiendo alternar entre el **Tema Clásico CRT (Ámbar/Neón)** y el **Tema E-Ink (Monocromático Mate)**.

---

## 2. Arquitectura del Layout (Estructura Común)
El diseño debe ser responsivo, mantener una proporción panorámica de panel de control industrial y dividir el contenedor principal en dos columnas principales delimitadas por bordes finos y esquinas afiladas:

### A. Columna Izquierda (70% de ancho - Pantalla Principal)
1. **Cabecera Superior:**
   * Línea 1: Texto en japonés `活動限界まで` seguido de `ACTIVE TIME REMAINING:`.
   * Línea 2 (alineada bajo los kanji): Texto pequeño `あと`.
2. **Display Numérico Central (`00:00:00`):**
   * Formato de 6 dígitos divididos por dos puntos (`HH:MM:SS` en modo reloj o `MM:SS:ms` en modo temporizador).
   * **Proporción Crítica:** Los primeros 4 dígitos deben tener una altura y escala mayor que los últimos 2 dígitos (segundos/centésimas), replicando la jerarquía visual de la serie.
   * **Renderizado de Dígitos:** Los números deben construirse mediante **SVG o polígonos CSS (`clip-path`)** de 7 segmentos estirados verticalmente con extremos biselados (evitar fuentes genéricas redondeadas). Los segmentos apagados deben permanecer ligeramente visibles como un "fantasma" del cristal líquido/LED.
3. **Barra Inferior de Estados (4 módulos horizontales):**
   * Cuatro cajas individuales alineadas horizontalmente con las etiquetas: `STOP`, `SLOW`, `NORMAL`, `RACING`.
   * **Interactividad:** Al hacer clic en cada estado, se altera la velocidad del temporizador (Pausa, 0.5x, 1x, 2x) y se ilumina una barra horizontal inferior dentro del recuadro activo.

### B. Columna Derecha (30% de ancho - Panel de Suministro de Energía)
Dividida verticalmente en tres módulos apilados:
1. **Módulo Superior (`INTERNAL`):**
   * Izquierda: Kanji grandes `内部` con el subtítulo `INTERNAL` debajo.
   * Derecha: Columna vertical compuesta por franjas diagonales inclinadas (patrón de precaución).
2. **Módulo Central (`MAIN ENERGY`):**
   * Caja rectangular compacta con el texto japonés `主電源供給システム` y debajo `MAIN ENERGY SUPPLY SYSTEM`.
3. **Módulo Inferior (`EXTERNAL`):**
   * Estructura idéntica al módulo superior, con los kanji `外部`, el subtítulo `EXTERNAL` y su columna de franjas diagonales a la derecha.
   * **Interactividad:** Hacer clic en `INTERNAL` o `EXTERNAL` alterna cuál fuente de energía está activa (iluminada) y cuál está inactiva (apagada).

---

## 3. Sistema de Temas Intercambiables (CSS Variables)

Implementar un selector discreto en la interfaz para alternar el atributo `data-theme` en el elemento `:root` o `<body>`:

### Tema 1: `data-theme="nerv-neon"` (CRT Ámbar / Neón)
* **Fondo principal (`--bg-color`):** Negro profundo (`#080808`) con una capa sutil de líneas de escaneo (scanlines CRT).
* **Color primario encendido (`--primary-color`):** Naranja ámbar vibrante (`#FF9900`).
* **Efecto de brillo (`--glow-effect`):** Resplandor intenso mediante `text-shadow` y `box-shadow` en tonos naranja y rojo (`0 0 8px rgba(255, 153, 0, 0.7)`).
* **Color de acento / alerta (`--accent-color`):** Rojo intenso (`#D92B2B`) aplicado a las franjas diagonales del módulo de energía activo y al indicador de `RACING`.
* **Elementos apagados (`--inactive-color`):** Gris carbón muy oscuro (`#1C1C1C`) sin brillo.

### Tema 2: `data-theme="e-ink"` (Pantalla de Tinta Electrónica)
* **Fondo principal (`--bg-color`):** Gris carbón mate / negro lavado (`#231F20`).
* **Color primario encendido (`--primary-color`):** Gris plata / blanco hueso mate (`#B8B5B0`).
* **Efecto de brillo (`--glow-effect`):** `none` (acabado totalmente plano, opaco y sin sombras luminosas).
* **Color de acento / alerta (`--accent-color`):** Mismo tono gris plata (`#B8B5B0`) manteniendo la estética estrictamente monocromática.
* **Elementos apagados (`--inactive-color`):** Gris oscuro (`#3A3637`) para simular los segmentos inactivos grabados físicamente en un panel E-Ink / LCD invertido.

---

## 4. Funcionalidades y Controles de Usuario
* **Barra de Control Minimalista (Auto-ocultable):** Incluir un pequeño menú superior o flotante (que se desvanezca tras 3 segundos de inactividad del ratón) con las siguientes opciones:
  1. **Selector de Tema:** `[ TEMA: NERV ÁMBAR ]` / `[ TEMA: E-INK MONO ]`.
  2. **Selector de Modo:** `[ MODO: RELOJ LOCAL ]` / `[ MODO: CUENTA REGRESIVA (05:00) ]`.
  3. **Botón de Reinicio:** Para restablecer el temporizador a `05:00:00` en el modo cuenta regresiva.
* **Tipografía:** Utilizar fuentes técnicas y condensadas (como `Share Tech Mono`, `Noto Sans JP` para los caracteres japoneses, y `Oswald` o `Arial Narrow` condensada para las etiquetas en inglés).