# Radar

> Portales de empleo, ofertas remotas y noticias de mecatrónica, industria, tecnología y ciencia de datos.

## Descripción
Una página con cuatro secciones, que se cambian con los botones de arriba:

- **Búsquedas.** Tus perfiles (servicio técnico, visión artificial e Industria 4.0, datos, programas de entrada) con una fila por búsqueda y un botón por portal (LinkedIn, Indeed, OCC, Computrabajo). Cada botón abre el portal ya filtrado a México; arriba eliges la antigüedad (24 h, 3 o 7 días). LinkedIn, Indeed y OCC aplican antigüedad y orden por fecha; en Computrabajo el filtro de fecha no está garantizado. Las búsquedas viven en `config.yaml` (`search`), a partir de `perfiles_y_como_buscarlos.md`.
- **Ofertas remotas.** Un listado leído de fuentes abiertas (Remotive, RemoteOK y We Work Remotely), clasificado por tema. Por defecto solo muestra las abiertas a México; un interruptor las muestra todas. Hay pocas ofertas de mecatrónica remota: para eso están los portales de arriba.
- **Noticias.** Titulares por RSS de IEEE Spectrum, The Robot Report, Interesting Engineering, Xataka, MIT Technology Review, KDnuggets, Towards Data Science, Xataka Ciencia y Quanta Magazine, filtrables por tema.

- **Mis postulaciones.** El control de las ofertas a las que aplicas: puesto, empresa, portal, día, enlace, nota y estado (Por aplicar, Enviada, Me contactaron, Entrevista, Oferta, Rechazada). "Guardar vacante" apunta una vacante que quieres aplicar después (estado Por aplicar); se apuntan con "Nueva postulación" o con el botón "Apliqué" de cada oferta remota, que rellena el formulario. Las enviadas sin respuesta tras 14 días se marcan. Se guardan en `data/postulaciones.json` (fuera de Git; el archivo se escribe de forma atómica y, si no se puede leer, no se sobrescribe).

Tocar una oferta o una noticia la abre en el navegador. El hub no guarda el contenido de ofertas ni noticias: solo lo mantiene en la memoria del backend (noticias 30 min, ofertas 6 h). Lo único que se guarda en disco son tus postulaciones.

## Configuración
Todo vive en `config.yaml`: portales y búsquedas, palabras clave de cada tema, palabras que descartan una oferta (`exclude`), zonas "abiertas a México" y la lista de feeds. Reinicia el backend tras cambiarlo.

Para añadir un feed de noticias basta una línea en el tema que corresponda:

```yaml
- { name: Mi fuente, lang: es, url: "https://ejemplo.com/feed.xml" }
```

Remotive y RemoteOK piden no consultarlos más de unas pocas veces al día; `jobs.cache_hours` lo respeta. Si una fuente deja de responder, la página avisa y muestra el resto.

## Modo ejemplo
`RADAR_SOURCE=sample` en `modules/radar/.env` muestra datos de ejemplo sin red (por defecto `live`).

## Dependencias
Ninguna fuera del núcleo del backend (solo biblioteca estándar). Frontend: `frontend/src/modules/radar/`.
