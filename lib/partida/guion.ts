import plantillasFr from '../../data/voces-invitado.fr.json'
import plantillasCo from '../../data/voces-invitado.json'
import vocesFr from '../../data/voces.fr.json'
import vocesCo from '../../data/voces.json'
import { elige } from '../edicion'
import { tr } from '../textos'
import type { Estado } from '../sala/mensajes'
import { slug } from '../slug'
import { ganadores } from './motor'
import { PROGRAMA, vozSorpresa, type Prueba } from './preguntas'
import { tiempos } from './tablero'

// Las dos ediciones tienen las mismas frases, cada una en su idioma
const voces = elige(vocesCo, vocesFr as typeof vocesCo)
const plantillas = elige(plantillasCo, plantillasFr as typeof plantillasCo)

export type Pose = 'reposo' | 'habla' | 'saluda' | 'celebra'
/** `voz` es el nombre del mp3 en public/audio/voz; `texto` vacío = habla sin bocadillo */
export type Frase = { texto: string; pose: Pose; voz: string }

const fija = (clave: keyof typeof voces, pose: Pose = 'habla'): Frase => ({ texto: voces[clave], pose, voz: clave })
const de = (clave: keyof typeof plantillas, nombre: string, pose: Pose): Frase => ({
  texto: plantillas[clave].texto.replace('{nombre}', nombre),
  pose,
  voz: `${clave}-${slug(nombre)}`,
})

export const BIENVENIDA = fija('bienvenida', 'saluda')
export const APURA = fija('apura')

export function alLlegar(yaEstaban: number, nombre: string, total: number): Frase {
  if (yaEstaban === 0) return de('primero', nombre, 'saluda')
  if (yaEstaban + 1 >= total) return de('ultimo', nombre, 'celebra')
  return { texto: tr('¡Ha llegado {nombre}!', { nombre }), pose: 'saluda', voz: `llega-${slug(nombre)}` }
}

export function enEspera(e: Estado, total: number, vez: number): Frase {
  const n = e.jugadores.length
  if (vez % 2 === 0 && e.jugadores.some((j) => !j.avatar)) return fija('avatar-pendiente')
  if (n >= total) return fija('todos', 'celebra')
  if (n === total - 1 && total > 2) return fija('falta-uno')
  return fija((['espera-1', 'espera-2', 'espera-3'] as const)[vez % 3])
}

/** En práctica se explica cómo se juega; en la ronda de verdad se anuncia la prueba */
export const alPreguntar = (e: Estado, programa: Prueba[] = PROGRAMA): Frase => ({
  texto: '',
  pose: 'habla',
  voz: e.ensayo ? `ensayo-${programa[e.pregunta].tipo}` : `ronda-${e.pregunta + 1}`,
})
/** Las reglas se leen en la pantalla: quien las explica habla sin bocadillo */
export const alExplicar = (e: Estado): Frase => ({ texto: '', pose: 'habla', voz: `reglas-${e.paso + 1}` })
export const LISTOS = fija('listos')
/** La llamada a los dados cambia de una ronda a otra para no repetirse */
export const enDados = (e: Estado): Frase => fija((['dados-1', 'dados-2', 'dados-3'] as const)[e.pregunta % 3])

/** Si alguien pisa una escalera o un rodadero, se comenta justo cuando salta: `espera` son ms desde que empieza el camino */
export function alCaminar(e: Estado): { frase: Frase; espera: number } | null {
  const salto = tiempos(e.movimientos).pasos.find((p) => p.por === 'escalera' || p.por === 'rodadero')
  return salto ? { frase: fija(salto.por === 'escalera' ? 'atajo' : 'rodadero', 'celebra'), espera: salto.empieza } : null
}
export const YA = fija('mis-aguinaldos', 'celebra')

/** Quién se llevó el minijuego */
export function alRevelar(e: Estado): Frase {
  const maximo = Math.max(0, ...Object.values(e.ganados))
  const mejores = e.jugadores.filter((j) => maximo > 0 && e.ganados[j.codigo] === maximo)
  if (mejores.length === 0) return fija('trivia-nadie')
  return mejores.length === 1 ? de(e.pregunta % 2 ? 'mejor2' : 'mejor', mejores[0].nombre, 'celebra') : fija('empate-prueba')
}

/** Batalla final: se presenta al empezar y se celebra cuando Juanito cae (o se rinde al acabarse las preguntas) */
export function enBatalla(e: Estado, preguntas: number): Frase | null {
  if (e.golpes === null) return e.asalto === 0 ? fija('batalla') : null
  return e.vida <= 0 || e.asalto + 1 >= preguntas ? fija('batalla-fin', 'celebra') : null
}

export function alSorprender(e: Estado, programa: Prueba[] = PROGRAMA): Frase {
  const p = programa[e.pregunta]
  if (p.sorpresa!.tipo === 'elige') return { texto: '', pose: 'habla', voz: vozSorpresa(p, e.pregunta) }
  const frase = fija(p.sorpresa!.tipo)
  // Una explicación larga taparía el cartel, que ya dice lo mismo: se oye, sin globo
  return frase.texto.length > 80 ? { ...frase, texto: '' } : frase
}

export function alFinal(e: Estado): Frase {
  const primeros = ganadores(e)
  return primeros.length === 1 ? de('gana', primeros[0].nombre, 'celebra') : fija('gana-empate', 'celebra')
}
