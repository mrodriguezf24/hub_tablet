# Finanzas

> Página 5: gestor de finanzas personales en **pesos mexicanos**, protegido con PIN.

## Descripción
Una página con el resumen del mes, presupuestos por categoría, pagos fijos, metas de ahorro y los movimientos. Todo se queda en tu PC: no se envía ningún dato a ningún servicio.

- **Resumen:** lo gastado en cifras de siete segmentos, ingresos, gasto por día, balance y la comparación con el mes anterior. Se puede navegar a meses pasados con las flechas.
- **Presupuestos:** una barra de celdas por categoría con los cuatro niveles del hub (reposo, aviso, urgente, crítico). Al llegar al 100 % la fila entera se tiñe del color de contraste del tema. El presupuesto es mensual y se repite cada mes.
- **Pagos fijos:** lo que se cobra cada mes (alquiler, suscripciones…) con una barra del ciclo hasta el próximo cargo. «Pagar» lo registra como un gasto de hoy (con «Deshacer»); si pasa el día sin pagar, queda vencido. El mismo día del cobro todavía es «urgente», no «vencido».
- **Metas de ahorro:** una barra hacia el importe que quieres juntar. Aportar o retirar **no cuenta** como gasto ni ingreso del mes.
- **Movimientos:** gastos e ingresos apuntados con el teclado numérico en pantalla (importe, categoría, fecha y nota).

## El PIN
Se comprueba **en el backend**: sin una sesión válida ninguna ruta privada de finanzas responde (401), aunque alguien pida la API directamente desde otro dispositivo de tu red.

- Entre 4 y 6 números. Se guarda como hash (scrypt con sal) en `data/pin.json`, nunca en claro.
- Al acertar, el backend da una sesión (un token aleatorio) que **vive solo en la memoria de la página**: recargar o cerrar la app obliga a poner el PIN otra vez.
- La página se bloquea sola tras `lock_minutes` (2 por defecto) sin tocar la pantalla, y entonces **borra de la página todo lo que mostraba**. El backend cierra la sesión por su cuenta al doble de ese tiempo.
- Tras 5 fallos seguidos se bloquea la entrada 1 minuto; si se repite, el doble cada vez (hasta 15 minutos). Durante el bloqueo ni el PIN correcto entra.
- La primera vez no hay PIN y la página te pide crear uno. Quien llegue primero a la página lo crea, así que hazlo tú nada más instalarlo.
- Se cambia desde Ajustes (el engranaje).

### Límites (importante)
- **El PIN no cifra el archivo de datos.** `data/finanzas.json` está en claro en disco: quien abra tu PC con tu sesión de Windows puede leerlo.
- Las sesiones están en la memoria del backend: si lo reinicias, hay que volver a entrar.
- Si olvidas el PIN, borra `data/pin.json` y crea uno nuevo (tus datos se conservan, por lo mismo del punto anterior).

## Datos
- `data/finanzas.json` (**ignorado por Git**: son tus datos) y `data/pin.json` (ignorado).
- Los importes se guardan en **centavos enteros**, para que sumar no acumule errores de decimales.
- Escritura atómica (archivo temporal + reemplazo) y con candado. Si el archivo se daña, la página avisa y **no lo toca**.
- Categorías de partida en `config.yaml` (`default_categories`); se editan desde Ajustes. Al borrar una, sus movimientos pasan a «Otros» y se quita su presupuesto.
- Límites: 50 000 movimientos, 40 categorías, 60 pagos fijos, 30 metas.

## API (`/api/finanzas`)
Públicas: `GET /estado`, `POST /pin/crear`, `POST /entrar`, `POST /salir`.
Privadas (cabecera `Authorization: Bearer <token>`): `GET /resumen?mes=AAAA-MM`, `POST` a `/movimientos` (`/editar`, `/borrar`), `/categorias` (`/borrar`), `/presupuestos`, `/fijos` (`/editar`, `/borrar`, `/pagar`), `/metas` (`/editar`, `/borrar`, `/aportar`, `/deshacer`) y `/pin/cambiar`.

## Pendiente (fases siguientes)
- **Importar el extracto del banco** (CSV o Excel). Hace falta un archivo de ejemplo de tu banco para escribir bien la lectura.
- **Notificaciones de Google Wallet** reenviadas desde el móvil (Tasker o MacroDroid, con Tailscale), a una bandeja «por revisar», evitando contar dos veces un pago que también salga en el extracto. Hacen falta ejemplos reales de esas notificaciones.
