# Habilidades

> Tu árbol de habilidades: lo que puedes aprender, cómo lo estás aprendiendo y cómo lo vas a aprender.

## Descripción
Un dial radial. En el centro estás tú, con el porcentaje de todo el árbol. Cada **rama** es un sector (Automatización, Visión artificial, Datos, Idiomas y soft skills) y cada **habilidad** es un nodo: cuanto más lejos del centro, más prerrequisitos tiene detrás.

- **Estados** (se distinguen por forma, no solo por color, así se leen igual en el tema e-ink): *Bloqueada* (contorno punteado, falta un prerrequisito), *Disponible* (contorno vacío), *En curso* (anillo con su porcentaje) y *Dominada* (relleno con marca). Una habilidad pasa a "en curso" en cuanto empiezas uno de sus recursos.
- **Recursos.** Cada habilidad lleva cursos, libros, prácticas o proyectos, cada uno *Planeado*, *En curso* o *Hecho*, con avance opcional (por ejemplo 12/20 lecciones). El porcentaje de la habilidad es el promedio de sus recursos; el de la rama, el de sus habilidades.
- **Cada rama traza a su manera:** hexágonos y pistas de circuito (Automatización), círculos con visor y rayos (Visión), cuadrados que se llenan de abajo arriba y líneas punteadas (Datos), pastillas y arcos suaves (Idiomas).
- **Moverse:** arrastra con un dedo, pellizca para acercar, toca el nombre de una rama (o su botón de arriba) para acercarte a ella y el centro para verlo todo. Los botones + − Todo hacen lo mismo.
- **Panel.** Tocar un nodo muestra lo que requiere y desbloquea, sus recursos (cambias su estado y su avance con un toque) y "Marcar dominada". Sin nada seleccionado enseña lo que estás estudiando y lo que puedes empezar.

## Datos
Se guardan en `data/arbol.json` (fuera de Git; escritura atómica y, si no se puede leer, no se sobrescribe). Mientras no exista ese archivo se enseña el árbol de ejemplo de `data/sample/arbol.json`; el primer cambio lo guarda como tuyo.

## Configuración
Las ramas están en `config.yaml` (`id`, nombre, kanji y `forma`: `hexagono`, `visor`, `barra` o `pastilla`). Reinicia el backend tras cambiarlas. Las habilidades se añaden y editan desde la app con "Nueva habilidad".

## Dependencias
Ninguna fuera del núcleo del backend. Frontend: `frontend/src/modules/habilidades/`.
