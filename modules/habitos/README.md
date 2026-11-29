# Hábitos

> Página 8: el horario del día a día (despertar, desayunar, salir a correr…), cada hábito con su hora, sus días y un aviso previo opcional.

## Cómo se usa
- **Nuevo hábito:** botón arriba a la derecha. Se elige nombre, hora, repetición y aviso previo.
- **Repetir:** «Todos los días» o «Elegir días» (L M X J V S D; al elegir días aparece preseleccionado de lunes a viernes). Si se marcan los siete días se guarda como «todos los días».
- **Aviso previo:** sin aviso, 5, 10, 15 o 30 minutos. Con aviso, sale la pantalla de alarma del hub (con sus niveles reposo → aviso → urgente → crítico) ese tiempo antes de la hora.
- **Hecho hoy:** la casilla de la derecha. Un hábito hecho no avisa. Se desmarca solo al día siguiente (se guarda la fecha en que se hizo, no un contador).
- **Editar:** tocar el hábito. Ahí también se cambia su posición en la lista y se elimina (pide confirmar).
- El siguiente hábito de hoy sin hacer lleva la etiqueta «Siguiente»; los que hoy no tocan salen atenuados y sin casilla.

## Datos
- Se guardan en `data/habitos.json` (**ignorado por Git**). La escritura es atómica; si el archivo se daña, la pantalla avisa y no lo toca.
- **Modo demo:** mientras no exista `data/habitos.json`, se muestran los hábitos ficticios de `data/sample/habitos.json`. El primer cambio crea el archivo real a partir de ellos.
- API: `GET/POST /api/habitos/habitos`, y `POST` a `/editar`, `/borrar`, `/hecho` y `/mover`.
- Días: `0` = domingo … `6` = sábado (como `getDay()` de JavaScript). `[]` = todos los días.

## Alarmas
Los hábitos con aviso entran en la misma lista que las alarmas del backend y las del reloj de Hoy (`useAlarmas.js`), así que «Posponer» y «Apagar» funcionan igual. Solo suenan con el hub abierto en la tablet.

## Diferencia con Rutinas
Rutinas son tareas que se repiten cada N días o usos (lavar la ropa, el filtro de la secadora). Hábitos es el horario diario por hora.

## Fuera de alcance por ahora
Rachas y estadísticas.
