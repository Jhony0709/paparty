import type { Estado } from '../sala/mensajes'
import { tr } from '../textos'
import { clasificacion } from './motor'

export type Premio = { emoji: string; nombre: string }

/** Premio por mandar en un juego. `golpes`: quien más le pegó a Juanito en la batalla */
const PREMIOS: Record<string, Premio> = {
  golpes: { emoji: '💥', nombre: tr('Terror de Juanito') },
  pulso: { emoji: '⚡', nombre: tr('El dedo más rápido') },
  cara: { emoji: '🤪', nombre: tr('As de las muecas') },
  agita: { emoji: '🎁', nombre: tr('Brazos de acero') },
  observa: { emoji: '🦅', nombre: tr('Vista de lince') },
  memoria: { emoji: '🐘', nombre: tr('Memoria de elefante') },
  equilibrio: { emoji: '🎪', nombre: tr('Rey del equilibrio') },
  estima: { emoji: '🎯', nombre: tr('Ojo de buen cubero') },
  ppt: { emoji: '✌️', nombre: tr('As del duelo') },
  trivia: { emoji: '🧠', nombre: tr('Cerebro de la familia') },
}
/** Para quien no mandó en ningún juego: nadie se va sin premio */
const DE_CORAZON: Premio[] = [
  { emoji: '❤️', nombre: tr('Alma de la fiesta') },
  { emoji: '😄', nombre: tr('La mejor sonrisa') },
  { emoji: '🎄', nombre: tr('Espíritu navideño') },
  { emoji: '🦌', nombre: tr('Fan de Juanito') },
  { emoji: '🎉', nombre: tr('Reyes del ambiente') },
  { emoji: '🕯️', nombre: tr('Guardián de la velita') },
  { emoji: '🍀', nombre: tr('Suerte para otro año') },
  { emoji: '🌟', nombre: tr('Estrella de la noche') },
]

/** Un premio distinto para cada jugador al final. Elige primero quien menos opciones tiene */
export function premiosDe(e: Estado): Record<string, Premio> {
  const golpes = Math.max(1, ...Object.values(e.toques))
  const mejores: Estado['mejores'] = { ...e.mejores, golpes: Object.keys(e.toques).filter((c) => e.toques[c] === golpes) }
  const suyos = (codigo: string) => Object.keys(PREMIOS).filter((k) => mejores[k]?.includes(codigo))
  const dados = new Set<string>()
  const premios: Record<string, Premio> = {}
  let resto = 0
  for (const j of clasificacion(e).sort((a, b) => suyos(a.codigo).length - suyos(b.codigo).length)) {
    const clave = suyos(j.codigo).find((k) => !dados.has(k))
    if (clave) dados.add(clave)
    premios[j.codigo] = clave ? PREMIOS[clave] : DE_CORAZON[resto++ % DE_CORAZON.length]
  }
  return premios
}
