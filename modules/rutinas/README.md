# Rutinas

> Página 4: tareas que se repiten (la ropa, la secadora, los mantenimientos), cada una con su barra de ciclo.

## Descripción
Una cuadrícula de widgets. Cada widget es una rutina y muestra con una **barra de celdas** cuánto del ciclo ha pasado y, en cifras grandes, los días (o usos) que faltan para que toque de nuevo. Según se acerca la fecha sube por los cuatro niveles del hub: **reposo → aviso → urgente → crítico**. Al vencer, la barra parpadea y el widget lleva una franja de peligro. Las más urgentes van arriba.

## Cómo se usa
- **Marcar como hecha:** mantén el dedo sobre el widget ~1 s. Se va llenando y, al completarse, se confirma y el ciclo empieza de nuevo. Si sueltas antes, se cancela. Después sale un aviso con **Deshacer**.
- **Editar:** el botón ⋯ del widget. Ahí también puedes marcarla como hecha (alternativa para teclado o ratón), deshacer la última vez o eliminarla (pide confirmar).
- **Nueva rutina:** botón arriba a la derecha, con plantillas (lavar la ropa, filtro de la secadora, aire acondicionado, revisión del coche…).

## Cuándo toca (tres tipos de regla)
| Tipo | Cómo funciona | Ejemplo |
|---|---|---|
| Cada N días | Vence N días después de la última vez, a la hora elegida (por defecto 09:00) | Lavar la ropa cada 7 días |
| Por usos | Tocas **+1 uso** cada vez que usas la máquina; vence al llegar a N | Filtro de la secadora cada 5 cargas |
| Cada año | Vence cada año en un día y mes; si pasa esa fecha sin hacerla, queda vencida | Revisión del coche el 1 de marzo |

El número grande es negativo cuando va tarde (`-03` = vencida hace 3 días).

## Ritmo real (predictiva)
Con al menos 3 veces marcadas, el widget calcula **tu ritmo real** con la mediana de las últimas veces (así una racha rara no lo distorsiona):
- **Cada N días / por usos:** "Tu ritmo real: cada 9 d · lo normal: mié, 25 nov". Una marca en la barra señala dónde sueles hacerla si es antes del final, y en el editor se ofrece **Ajustar** la regla a ese valor cuando difiere un 15 % o más.
- **Cada año:** "Sueles hacerla 6 días tarde".

## Datos
- Se guardan en `data/rutinas.json` (**ignorado por Git**: son tus datos). La escritura es atómica; si el archivo se daña, la pantalla avisa y no lo toca.
- El backend solo guarda lo que haces (cuándo, usos, historial); el progreso se calcula en la pantalla con su reloj, en `frontend/src/modules/rutinas/progreso.js`.
- API: `GET/POST /api/rutinas/rutinas`, y `POST` a `/editar`, `/borrar`, `/hecha`, `/deshacer`, `/uso`.
- `config.yaml`: `default_time` es la hora de vencimiento por defecto de las rutinas nuevas.

## Temas
Los colores de nivel salen de `--nivel-0` a `--nivel-3` de cada tema (opcionales; sin ellos se usan `--ok`, `--led-text`, `--led-high` y `--accent`).

## Pendiente (fases siguientes)
Resumen de lo que toca en la pantalla Hoy, aviso sonoro al vencer y tarea en Google Tasks.
