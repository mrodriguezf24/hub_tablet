/*
 * Cliente de la API de Finanzas.
 *
 * La sesión (el token que da el backend al acertar el PIN) vive SOLO en la memoria de la página: no se guarda en
 * localStorage, así que recargar o cerrar la app obliga a poner el PIN otra vez. Al cambiar de pestaña dentro del hub
 * se conserva, pero caduca por inactividad (los minutos que dice el backend), igual que en el servidor.
 */
let sesion = { token: null, ultima: 0 }

export const hayToken = () => sesion.token !== null
export const abrirSesion = (token) => { sesion = { token, ultima: Date.now() } }
export const olvidarSesion = () => { sesion = { token: null, ultima: 0 } }
/** Marca actividad de la persona (cada toque renueva el reloj de inactividad). */
export const tocar = () => { if (sesion.token) sesion.ultima = Date.now() }
/** ¿Sigue vigente la sesión tras `minutos` sin actividad? */
export const vigente = (minutos) => sesion.token !== null && Date.now() - sesion.ultima < minutos * 60000

export class ErrorApi extends Error {
  constructor(mensaje, estado, espera = 0) {
    super(mensaje)
    this.estado = estado // 0 = sin conexión
    this.espera = espera // segundos de bloqueo (429)
  }
}

/** Llama a /api/finanzas<ruta>. Con `auth: false` no envía la sesión (entrar, estado). Lanza ErrorApi con un mensaje legible. */
export async function llamar(ruta, { metodo = 'GET', cuerpo, auth = true } = {}) {
  const cabeceras = {}
  if (cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json'
  if (auth && sesion.token) cabeceras.Authorization = `Bearer ${sesion.token}`
  let r
  try {
    r = await fetch('/api/finanzas' + ruta, { method: metodo, headers: cabeceras, body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined })
  } catch {
    throw new ErrorApi('No hay conexión con el hub. Comprueba que el PC esté encendido y vuelve a intentarlo.', 0)
  }
  if (r.ok) {
    if (auth) tocar()
    return r.json()
  }
  let detalle = null
  try { detalle = (await r.json()).detail } catch {}
  throw new ErrorApi(typeof detalle === 'string' ? detalle : 'No se pudo completar. Revisa los datos e inténtalo de nuevo.', r.status, Number(r.headers.get('Retry-After')) || 0)
}
