import batallaFr from '../../data/batalla.fr.json'
import batallaCo from '../../data/batalla.json'
import programaFr from '../../data/preguntas.fr.json'
import programaCo from '../../data/preguntas.json'
import { elige } from '../edicion'
import { tr } from '../textos'

const programa = elige<unknown>(programaCo, programaFr)

/** Lo que pasa en el camino después de mover: Juanito, el reno villano, hace de las suyas o el presentador grita un aguinaldo */
export type Sorpresa =
  | { tipo: 'villano-atras' | 'villano-adelante' | 'reflejo' | 'zancadilla' }
  | { tipo: 'sino'; texto: string }
  /** Cuenta regresiva: el reloj se esconde y hay que tocar justo en el cero; gana quien más se acerque */
  | { tipo: 'cuenta'; segundos: number }
  /** Decide Nina, la niña de la familia: ella señala a alguien en persona y en la tele se toca su ficha. `casillas` positivo es impulso; negativo, penalización.
   * `efecto`: lo que le pasará a quien señale, en pequeño bajo la pregunta · `pausa`: no tira el dado en la ronda siguiente · `juanito`: quién ejecuta la orden, embistiendo o soplando */
  | { tipo: 'elige'; texto: string; casillas: number; efecto?: string; pausa?: boolean; juanito?: 'embiste' | 'sopla' }

/** El minijuego de una ronda. Todos se juegan desde el celular */
export type Prueba = (
  /** `imagen`: foto que acompaña a la pregunta · `fotos`: una foto por opción, cuando lo que se elige es una imagen · `rotulos`: bajo cada foto va también su nombre · `cancion`: de qué canción o de quién es lo que hay que completar · `titulo`: se completa el título, no la letra (letras, solo de dominio público) */
  | { tipo: 'trivia'; texto: string; opciones: string[]; correcta: number; imagen?: string; fotos?: string[]; rotulos?: boolean; cancion?: string; titulo?: boolean }
  | { tipo: 'memoria'; texto: string; pasos: number }
  | { tipo: 'observa'; texto: string }
  | { tipo: 'ppt'; texto: string }
  /** A ojo: adivinar una cantidad; gana quien más se acerca */
  | { tipo: 'estima'; texto: string; min: number; max: number; correcta: number; unidad?: string }
  /** Pulso: tocar el botón lo más rápido posible durante `segundos` */
  | { tipo: 'pulso'; texto: string; segundos?: number }
  /** Agita el regalo: sacudir el celular (sensor de movimiento) */
  | { tipo: 'agita'; texto: string; segundos?: number }
  /** Sopla la velita: soplar sobre el micrófono */
  | { tipo: 'sopla'; texto: string; segundos?: number }
  /** Equilibrio: inclinar el celular para mantener una bola dentro de un aro que se mueve */
  | { tipo: 'equilibrio'; texto: string; segundos?: number }
  /** Pon la cara: hacer ante la cámara un gesto tras otro hasta que se acabe el tiempo; gana quien más haga */
  | { tipo: 'cara'; texto: string; segundos?: number }
) & {
  sorpresa?: Sorpresa
  /** Se juega directamente, sin ronda de práctica antes */
  sinPractica?: boolean
}

export const PROGRAMA = programa as Prueba[]
/** Voz que presenta la sorpresa de la ronda `n` (desde 0): cada pregunta a Nina tiene la suya */
export const vozSorpresa = (p: Prueba, n: number) => (p.sorpresa!.tipo === 'elige' ? `elige-${n + 1}` : p.sorpresa!.tipo)
export type Trivia = Extract<Prueba, { tipo: 'trivia' }>
/** La batalla final: preguntas de la familia que se responden todos a la vez; cada acierto es un golpe a Juanito. Vacía = no hay batalla */
export const BATALLA = elige<unknown>(batallaCo, batallaFr) as Trivia[]
/** Las opciones en el orden en que salen en pantalla; el voto sigue siendo el índice original */
export const enOrden = (p: Trivia, orden: number[]) => (orden.length === p.opciones.length ? orden : p.opciones.map((_, i) => i))

/** La primera vez que sale cada tipo de minijuego se juega antes una de práctica, que no puntúa */
export const ENSAYO: { [T in Prueba['tipo']]: Extract<Prueba, { tipo: T }> } = {
  trivia: { tipo: 'trivia', texto: tr('¿En qué país nació la tradición del árbol de Navidad?'), opciones: [tr('Alemania'), tr('Inglaterra'), tr('Estados Unidos'), tr('Noruega')], correcta: 0 },
  memoria: { tipo: 'memoria', texto: tr('Memoria: repitan los colores'), pasos: 4 },
  observa: { tipo: 'observa', texto: tr('Ojo de águila: ¿cuál no se mueve?') },
  ppt: { tipo: 'ppt', texto: tr('Piedra, papel o tijera') },
  estima: { tipo: 'estima', texto: tr('¿Cuántos días faltan desde Navidad hasta el Día de Reyes?'), min: 1, max: 30, correcta: 12, unidad: tr('días') },
  pulso: { tipo: 'pulso', texto: tr('¡Pulso! Toquen el botón sin parar'), segundos: 6 },
  agita: { tipo: 'agita', texto: tr('Agiten el celular como una maraca'), segundos: 6 },
  sopla: { tipo: 'sopla', texto: tr('Soplen sobre el celular para avivar la llama'), segundos: 7 },
  equilibrio: { tipo: 'equilibrio', texto: tr('Inclinen el celular: atrapen la vela con el aro'), segundos: 8 },
  cara: { tipo: 'cara', texto: tr('Hagan el gesto que pide la tele'), segundos: 15 },
}
/** Cuántas reglas se explican antes de empezar */
export const REGLAS = 4

export const ROTULO: Record<Prueba['tipo'], string> = {
  trivia: 'Quiz',
  memoria: tr('Memoria'),
  observa: tr('Ojo de águila'),
  ppt: tr('Duelo'),
  estima: tr('A ojo'),
  pulso: tr('Pulso'),
  agita: tr('Agita el regalo'),
  sopla: tr('Sopla la velita'),
  equilibrio: tr('Equilibrio'),
  cara: tr('Pon la cara'),
}
export const NOMBRE_SORPRESA: Record<Sorpresa['tipo'], string> = {
  'villano-atras': tr('¡Juanito anda suelto!'),
  'villano-adelante': tr('¡Juanito anda suelto!'),
  reflejo: tr('¡Mis aguinaldos!'),
  zancadilla: tr('¡La zancadilla!'),
  sino: tr('¡Al sí y al no!'),
  cuenta: tr('¡Cuenta regresiva!'),
  elige: tr('¡Decide Nina!'),
}

/** Cuenta regresiva: cuántos segundos se ve el reloj antes de esconderse, y cuánto se espera a los despistados tras el cero */
export const CUENTA = { visible: 3, margen: 4 }

export const COLORES_MEMORIA = ['#d7263d', '#1b998b', '#f4b400', '#2e86de']
export const EMOJIS = ['🎄', '⭐', '🎁', '🔔', '🕯️', '🍬', '🧦', '❄️', '🦌', '🎅', '🍪', '🎶', '🧣', '☃️', '🎀', '🌟', '🥁', '🍭', '🫏', '🎺', '🤶', '🧤', '🎉', '🍫', '🪅', '🎈', '🧁', '🥧', '🎸', '🍊', '🧸', '🪩', '🎂', '🍩', '🍇', '🧨', '🪄', '🎠', '🍯', '🥥', '🪵', '🧶', '🎻', '🍎', '🥕', '🧀', '🌽', '🍋', '🐓', '🦜', '🛷', '🎯', '🪘', '🍍']
/** Ojo de águila: lado de la rejilla en la ronda de verdad y en la práctica, que es más fácil */
export const LADO_REJILLA = 7
export const LADO_PRACTICA = 5
export const MANOS = ['piedra', 'papel', 'tijera'] as const
export const SUBRONDAS_PPT = 3

/** Gestos de «Pon la cara», en el orden de su índice. El celular los reconoce con la cámara */
export const GESTOS = [
  { emoji: '😁', nombre: tr('Sonrisa enorme') },
  { emoji: '😮', nombre: tr('Boca bien abierta') },
  { emoji: '😗', nombre: tr('Besito') },
  { emoji: '😉', nombre: tr('Guiño') },
  { emoji: '🤨', nombre: tr('Cejas arriba') },
]
/** Los minijuegos de marcador: el celular va mandando una cifra y gana la más alta */
export const DE_MARCADOR = ['pulso', 'agita', 'sopla', 'equilibrio', 'cara'] as const
export type DeMarcador = (typeof DE_MARCADOR)[number]
export const esDeMarcador = (p: Prueba): p is Extract<Prueba, { tipo: DeMarcador }> => (DE_MARCADOR as readonly string[]).includes(p.tipo)
/** Puntos de «Pon la cara»: cada gesto logrado y un extra por segundo que sobre al acabarlos todos */
export const PUNTOS_GESTO = 100
/** Gestos preparados de antemano: más de los que nadie alcanza a hacer en una ronda */
export const GESTOS_POR_RONDA = 80
