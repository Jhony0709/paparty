import { tr } from '../textos'

/** Centro de cada casilla sobre el mapa del pueblo, en % (x de izquierda a derecha, y de arriba abajo). La 0 es la salida */
const CAMINO: [number, number][] = [
  [38.0, 91.0],
  [40.57, 94.01],
  [43.44, 95.77],
  [46.47, 96.53],
  [49.55, 96.55],
  [52.63, 96.49],
  [55.71, 96.36],
  [58.79, 96.19],
  [61.86, 96.01],
  [64.94, 95.93],
  [68.02, 95.82],
  [71.1, 95.59],
  [74.17, 95.13],
  [77.21, 94.29],
  [80.06, 92.43],
  [82.53, 89.37],
  [84.27, 84.85],
  [84.83, 79.51],
  [84.37, 74.26],
  [83.31, 69.13],
  [82.27, 63.97],
  [82.36, 58.53],
  [83.66, 53.88],
  [86.01, 50.74],
  [89.02, 49.63],
  [91.72, 47.01],
  [93.26, 42.69],
  [92.99, 37.85],
  [91.0, 33.74],
  [88.23, 31.34],
  [85.27, 29.99],
  [82.22, 29.52],
  [79.19, 30.07],
  [76.63, 33.1],
  [73.69, 34.27],
  [70.99, 32.45],
  [68.31, 30.44],
  [65.23, 30.82],
  [62.21, 31.84],
  [59.24, 33.25],
  [56.31, 34.95],
  [53.42, 36.84],
  [50.79, 39.68],
  [48.49, 43.25],
  [46.18, 46.78],
  [43.46, 49.37],
  [40.55, 51.11],
  [37.55, 52.29],
  [34.5, 52.86],
  [31.42, 52.66],
  [28.41, 51.57],
  [25.47, 49.95],
  [22.69, 47.68],
  [20.21, 44.44],
  [19.53, 39.21],
  [20.88, 34.95],
  [23.3, 31.62],
  [26.0, 29.0],
]
export const META = CAMINO.length - 1
/** Atajos del camino. Casilla de pie → casilla de arriba */
export const ESCALERAS: Record<number, number> = { 7: 15, 23: 30, 45: 53 }
/** Casilla de arriba → casilla donde te deja */
export const RODADEROS: Record<number, number> = { 19: 12, 33: 25, 41: 34, 54: 48 }
export const TRAMOS = ['La cuadra', 'La tienda', 'El parque', 'El puente', 'La plaza'].map((t) => tr(t))
// Primera casilla de cada tramo a partir del segundo
const DESDE = [7, 19, 36, 42]
export const indiceTramo = (casilla: number) => DESDE.filter((c) => casilla >= c).length
export const tramoDe = (casilla: number) => TRAMOS[indiceTramo(casilla)]
export function lugar(casilla: number) {
  const [x, y] = CAMINO[Math.max(0, Math.min(META, casilla))]
  return { x, y }
}

export type Movimiento = { codigo: string; de: number; a: number; por: 'dado' | 'escalera' | 'rodadero' | 'villano' | 'aguinaldo' }

/** Avanza con el dado y, si cae en escalera o rodadero, lo recorre (uno solo, sin encadenar) */
export function avanzar(codigo: string, de: number, casillas: number, tope = META): Movimiento[] {
  const a = Math.min(tope, de + casillas)
  const movimientos: Movimiento[] = a === de ? [] : [{ codigo, de, a, por: 'dado' }]
  const salto = ESCALERAS[a] ?? RODADEROS[a]
  if (salto !== undefined) movimientos.push({ codigo, de: a, a: salto, por: salto > a ? 'escalera' : 'rodadero' })
  return movimientos
}

/** Empujón de una sorpresa: nunca saca del tablero ni hace ganar. Si deja en una escalera o un rodadero, también se recorre */
export function empujar(codigo: string, de: number, casillas: number, por: 'villano' | 'aguinaldo'): Movimiento[] {
  const a = Math.max(0, Math.min(META - 1, de + casillas))
  if (a === de) return []
  const movimientos: Movimiento[] = [{ codigo, de, a, por }]
  const salto = ESCALERAS[a] ?? RODADEROS[a]
  if (salto !== undefined) movimientos.push({ codigo, de: a, a: salto, por: salto > a ? 'escalera' : 'rodadero' })
  return movimientos
}

const ANTES = 1200
const ENTRE_DADOS = 450
/** Cuándo empieza y cuánto dura cada movimiento en pantalla (ms). La tele anima con esto y el motor espera lo mismo */
export function tiempos(movimientos: Movimiento[]) {
  // Los dados salen casi a la vez; escaleras, rodaderos y sorpresas van después, de uno en uno
  let sale = ANTES
  let t = ANTES
  const deDado = movimientos.map((m) => {
    if (m.por !== 'dado') return null
    const paso = { ...m, empieza: sale, dura: 500 + 260 * Math.abs(m.a - m.de) }
    sale += ENTRE_DADOS
    t = Math.max(t, paso.empieza + paso.dura + 350)
    return paso
  })
  const pasos = movimientos.map((m, i) => {
    const suyo = deDado[i]
    if (suyo) return suyo
    const paso = { ...m, empieza: t, dura: 1500 }
    t += paso.dura + 350
    return paso
  })
  return { pasos, total: t + 900 }
}

