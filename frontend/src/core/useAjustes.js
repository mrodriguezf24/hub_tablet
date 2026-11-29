import { useGuardado } from './useGuardado.js'

export const MINUTOS_AMBIENTE = [1, 2, 5, 10, 30]

/**
 * Ajustes de pantalla que se eligen en el hub y se recuerdan en este dispositivo (localStorage).
 * Lo elegido aquí manda sobre modules/inicio/config.yaml (ambient_mode), igual que el tema.
 *   cfg: la sección ambient_mode del YAML (puede faltar mientras carga)
 * Devuelve los valores ya resueltos y los cambiadores para el menú.
 */
export function useAjustes(cfg) {
  const [activoGuardado, setActivoGuardado] = useGuardado('hub.ambiente.activo', 'config', ['config', 'si', 'no'])
  const [minGuardado, setMinGuardado] = useGuardado('hub.ambiente.min', 'config')
  const [exceptoGuardado, setExceptoGuardado] = useGuardado('hub.ambiente.excepto', 'musica')
  const [despertarA, setDespertarA] = useGuardado('hub.despertar', 'ultima', ['ultima', 'hoy'])

  const activo = activoGuardado === 'config' ? (cfg ? cfg.enabled : true) : activoGuardado === 'si'
  const delYaml = Number(cfg?.idle_minutes) > 0 ? Number(cfg.idle_minutes) : 2
  const minutos = minGuardado === 'config' ? delYaml : Number(minGuardado) > 0 ? Number(minGuardado) : delYaml
  const excepto = exceptoGuardado ? exceptoGuardado.split(',').filter(Boolean) : []

  return {
    ambienteActivo: activo,
    minutosInactivo: minutos,
    paginasSinAmbiente: excepto,
    despertarA,
    setAmbienteActivo: (v) => setActivoGuardado(v ? 'si' : 'no'),
    setMinutosInactivo: (m) => setMinGuardado(String(m)),
    setSinAmbiente: (id, marcada) => setExceptoGuardado((marcada ? [...new Set([...excepto, id])] : excepto.filter((x) => x !== id)).join(',')),
    setDespertarA,
  }
}
