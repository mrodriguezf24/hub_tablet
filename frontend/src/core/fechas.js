export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

/** "Jueves 19 de noviembre" */
export const fechaLarga = (d) => `${cap(DIAS[d.getDay()])} ${d.getDate()} de ${MESES[d.getMonth()]}`

export const MES_CORTO = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC']
/** "LUN", "MAR", "MIÉ"… */
export const diaCorto = (indice) => DIAS[indice].slice(0, 3).toUpperCase()
/** "JUE 19 NOV" */
export const fechaCorta = (d) => `${diaCorto(d.getDay())} ${d.getDate()} ${MES_CORTO[d.getMonth()]}`

const UNIDADES = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九']
const kanjiNum = (n) => {
  if (n < 10) return UNIDADES[n]
  const decenas = Math.floor(n / 10)
  return (decenas > 1 ? UNIDADES[decenas] : '') + '十' + UNIDADES[n % 10]
}
const DIA_JP = ['日', '月', '火', '水', '木', '金', '土']

/** "十一月十九日　木曜日" */
export const fechaKanji = (d) => `${kanjiNum(d.getMonth() + 1)}月${kanjiNum(d.getDate())}日　${DIA_JP[d.getDay()]}曜日`

/** Fracción 0..1 del día transcurrido */
export const fraccionDia = (d) => (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400
