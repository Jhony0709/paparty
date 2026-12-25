import type { Invitado } from '@/lib/invitados'
import type { Estado } from '@/lib/sala/mensajes'
import { BATALLA, CUENTA, EMOJIS, ENSAYO, esDeMarcador, GESTOS, GESTOS_POR_RONDA, LADO_PRACTICA, LADO_REJILLA, MANOS, PROGRAMA, PUNTOS_GESTO, REGLAS, SUBRONDAS_PPT, vozSorpresa, type Prueba, type Trivia } from './preguntas'
import { avanzar, empujar, META, tiempos, type Movimiento } from './tablero'

export const PUNTOS_ACIERTO = 50
export const PUNTOS_RAPIDEZ = 50
/** Casillas extra en el dado para el podio del minijuego */
export const BONOS = [3, 2, 1]
/** Empujón a los que van más atrás: cuántos y cuántas casillas */
export const REZAGADOS = 3
export const EMPUJE = 2
export const MEMORIA = { antes: 1500, paso: 800 }
/** Cuenta atrás «3, 2, 1» antes de cada juego con reloj */
export const ARRANQUE = 3000
/** Las preguntas del quiz no tienen reloj: se cierran cuando responden todos (o desde la tele) */
export const SIN_PLAZO = 24 * 3600 * 1000
/** Respiro tras cada frase de los presentadores antes de seguir */
const PAUSA = 1200
/** Cuánto dura en ms el audio de una frase; lo pone la tele para que nada empiece mientras alguien habla */
export type Dura = (voz: string) => number
/** Duraciones en ms de cada momento que avanza solo */
export const MS = {
  revelacion: 7000,
  dados: 10000,
  verDados: 2200,
  pptPausa: 3500,
  villano: 5500,
  reflejo: 4000,
  zancadilla: 12000,
  sino: 10000,
  verSorpresa: 2600,
  /** Lo que dura la escena de Nina cuando ha señalado a alguien */
  verNina: 4200,
  /** Batalla: antes del primer golpe, lo que tarda cada uno y el respiro final */
  antesDeGolpear: 1800,
  golpe: 520,
  trasGolpes: 2200,
}

export const INICIAL: Estado = {
  fase: 'sala',
  jugadores: [],
  pregunta: 0,
  votos: {},
  ganados: {},
  limite: null,
  inicio: null,
  prisa: {},
  ausentes: [],
  posiciones: {},
  bonos: {},
  empuje: {},
  dados: {},
  pausa: [],
  mejores: {},
  movimientos: [],
  tras: 'ronda',
  secuencia: [],
  rejilla: [],
  objetivo: -1,
  subronda: 0,
  manos: {},
  toques: {},
  ensayo: false,
  ensayados: [],
  paso: 0,
  taller: false,
  orden: [],
  asalto: 0,
  vida: 0,
  vidaMax: 0,
  golpes: null,
  podio: false,
}

/** `semilla`: número al azar que pone la tele; con él el motor decide secuencias y dados sin dejar de ser predecible en las pruebas */
export type Accion =
  | { tipo: 'llegada'; invitado: Invitado }
  | { tipo: 'avatar'; codigo: string; avatar: number }
  /** `solo`: en modo ensayo basta un jugador conectado */
  | { tipo: 'empezar'; ahora: number; semilla: number; solo?: boolean }
  | { tipo: 'votar'; codigo: string; a: string; ahora: number; semilla?: number }
  /** Desde la tele: cierra el quiz sin esperar a quien falte, o da por listos a todos tras la práctica */
  | { tipo: 'cerrar'; ahora: number; semilla: number }
  /** Desde la tele: se salta la explicación de las reglas */
  | { tipo: 'saltar'; ahora: number; semilla: number }
  /** Modo minijuegos: abre suelta la ronda `ronda`, con su práctica antes si `ensayo` */
  | { tipo: 'probar'; ronda: number; ensayo: boolean; ahora: number; semilla: number }
  /** Modo minijuegos: deja el juego en curso y vuelve al menú */
  | { tipo: 'menu' }
  /** Modo minijuegos: abre suelta la batalla final; al acabar se vuelve al menú */
  | { tipo: 'probarBatalla'; ahora: number; semilla: number }
  /** Desde la tele: el final llegó a la clasificación */
  | { tipo: 'podio' }
  /** Modo ensayo: salta lo que queda de carrera y va directo a la batalla o al final */
  | { tipo: 'atajo'; a: 'batalla' | 'fin'; ahora: number; semilla: number }
  /** Desde la tele: a quién señaló Nina. Sin `codigo`, a nadie */
  | { tipo: 'elegir'; codigo?: string; ahora: number }
  | { tipo: 'tirar'; codigo: string; valor: number; ahora: number; semilla: number }
  | { tipo: 'toques'; codigo: string; n: number; ahora: number }
  | { tipo: 'tiempo'; ahora: number; semilla: number }
  | { tipo: 'reiniciar' }
  | { tipo: 'vaciar' }
  | { tipo: 'presencia'; ausentes: string[]; ahora: number; semilla: number }

function azar(semilla: number) {
  let a = (semilla * 2 ** 32) >>> 0 || 1
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function recuento(votos: Estado['votos']) {
  const cuenta: Record<string, number> = {}
  for (const a of Object.values(votos)) cuenta[a] = (cuenta[a] ?? 0) + 1
  return cuenta
}

export function mayoria(votos: Estado['votos']) {
  const cuenta = recuento(votos)
  const maximo = Math.max(0, ...Object.values(cuenta))
  return Object.keys(cuenta).filter((c) => cuenta[c] === maximo)
}

/** Los que tienen el celular conectado */
export const presentes = (e: Estado) => e.jugadores.filter((j) => !e.ausentes.includes(j.codigo))
export const casilla = (e: Estado, codigo: string) => e.posiciones[codigo] ?? 0
/** Golpes dados a Juanito. Fuera de la batalla y el final, `toques` lleva la cuenta de otros juegos */
export const golpesDe = (e: Estado, codigo: string) => (e.fase === 'batalla' || e.fase === 'fin' ? (e.toques[codigo] ?? 0) : 0)
/** Orden de carrera: más adelante primero; a igual casilla, quien más golpeó a Juanito y luego quien más puntos lleva en minijuegos */
export const clasificacion = (e: Estado) =>
  [...e.jugadores].sort((a, b) => casilla(e, b.codigo) - casilla(e, a.codigo) || golpesDe(e, b.codigo) - golpesDe(e, a.codigo) || b.puntos - a.puntos)
/** Los que llegaron más lejos, sin desempatar */
export function primeros(e: Estado) {
  const maximo = Math.max(0, ...e.jugadores.map((j) => casilla(e, j.codigo)))
  // En el mismo orden que la clasificación: quien va primero en la lista es quien sale en la escena del regalo
  return clasificacion(e).filter((j) => casilla(e, j.codigo) === maximo)
}
/** Quien ganó: si varios llegan igual de lejos, decide la batalla y, si siguen iguales, los puntos de los minijuegos */
export function ganadores(e: Estado) {
  const lista = primeros(e)
  return lista.filter((j) => golpesDe(e, j.codigo) === golpesDe(e, lista[0].codigo) && j.puntos === lista[0].puntos)
}
/** Los que van más atrás y se llevan un empujón en el dado: nunca más de la mitad, ni nadie que vaya de primero */
export function empujeDe(e: Estado): Estado['empuje'] {
  const maximo = Math.max(0, ...e.jugadores.map((j) => casilla(e, j.codigo)))
  const cuantos = Math.min(REZAGADOS, Math.floor(e.jugadores.length / 2))
  if (!cuantos) return {}
  return Object.fromEntries(clasificacion(e).slice(-cuantos).filter((j) => casilla(e, j.codigo) < maximo).map((j) => [j.codigo, EMPUJE]))
}
/** Hasta la última ronda Juanito guarda la plaza: nadie pasa de la casilla anterior */
export const plazaAbierta = (e: Estado, programa: Prueba[] = PROGRAMA) => e.pregunta + 1 >= programa.length

/** El minijuego que se está jugando: el de la ronda o, en práctica, el de ensayo de su tipo */
export const pruebaActual = (e: Estado, programa: Prueba[] = PROGRAMA): Prueba => (e.ensayo ? ENSAYO[programa[e.pregunta].tipo] : programa[e.pregunta])

/** Las preguntas (quiz y a ojo) no tienen reloj: esperan a todos */
export const sinReloj = (p: Prueba) => p.tipo === 'trivia' || p.tipo === 'estima' || p.tipo === 'observa'
/** La ronda en curso no tiene reloj: se cierra cuando responden todos o desde la tele. Además del quiz, las prácticas que no son de marcador */
export const sinPlazo = (e: Estado) => e.inicio !== null && e.limite !== null && e.limite - e.inicio >= SIN_PLAZO
/** Memoria se juega en tres niveles: fácil, medio y difícil. La práctica, en uno solo */
export const NIVELES_MEMORIA = 3
export const pasosDe = (pasos: number, nivel: number, ensayo: boolean) => (ensayo ? pasos : Math.max(2, pasos - 2 + 2 * nivel))
/** Puntos según el puesto en los minijuegos que se ganan por orden */
const POR_PUESTO = [100, 70, 50, 30, 20]
/** Tope por segundo de la cifra que se le cree a un celular: toques, sacudidas o décimas de segundo */
const POR_SEGUNDO = { pulso: 14, agita: 12, sopla: 10, equilibrio: 10 }
const SEGUNDOS = { pulso: 10, agita: 10, sopla: 12, equilibrio: 15, cara: 30 }

/** La respuesta del minijuego en curso, para enseñarla tras la práctica: texto, o los colores de Memoria. `null` si no hay una correcta (duelo y marcadores) */
export function respuestaDe(e: Estado, programa: Prueba[] = PROGRAMA): string | number[] | null {
  const p = pruebaActual(e, programa)
  if (p.tipo === 'trivia') return p.opciones[p.correcta]
  if (p.tipo === 'estima') return `${p.correcta} ${p.unidad ?? ''}`.trim()
  if (p.tipo === 'observa') return e.rejilla[e.objetivo] ?? null
  return p.tipo === 'memoria' ? e.secuencia : null
}

/** Cuándo termina la cuenta atrás «3, 2, 1» de la ronda en curso (en Memoria, antes de enseñar los colores); `null` si no la hay */
export function arranque(e: Estado, p: Prueba) {
  if (e.fase !== 'pregunta' || e.inicio === null || sinReloj(p) || (p.tipo === 'ppt' && e.subronda > 0)) return null
  return p.tipo === 'memoria' ? e.inicio - (MEMORIA.antes + e.secuencia.length * MEMORIA.paso + 500) : e.inicio
}

/** Segundos para responder desde `inicio` */
export const duracion = (p: Prueba) =>
  p.tipo === 'memoria' ? 8 + p.pasos * 1.5 : p.tipo === 'observa' ? 12 : p.tipo === 'ppt' ? 7 : esDeMarcador(p) ? (p.segundos ?? SEGUNDOS[p.tipo]) : 20

/** Reparte puntos por puesto; a igual marca, igual puesto. `marcas`: menor es mejor */
function porPuesto(marcas: Record<string, number>) {
  const orden = [...new Set(Object.values(marcas))].sort((a, b) => a - b)
  return Object.fromEntries(Object.entries(marcas).map(([codigo, m]) => [codigo, POR_PUESTO[orden.indexOf(m)] ?? 10]))
}

const gana = (a: string, b: string) => (MANOS.indexOf(a as never) - MANOS.indexOf(b as never) + 3) % 3 === 1

function puntuar(e: Estado, p: Prueba): Estado['ganados'] {
  // A ojo: cuanto más cerca del número, mejor puesto. Pulso: cuantos más toques, mejor
  if (p.tipo === 'estima') return porPuesto(Object.fromEntries(Object.entries(e.votos).map(([codigo, a]) => [codigo, Math.abs(Number(a) - p.correcta)])))
  if (esDeMarcador(p)) return porPuesto(Object.fromEntries(Object.entries(e.toques).filter(([, n]) => n > 0).map(([codigo, n]) => [codigo, -n])))
  const ganados: Estado['ganados'] = { ...(p.tipo === 'ppt' ? e.ganados : {}) }
  const rapidez = (codigo: string, tope: number) => Math.round((tope * (e.prisa[codigo] ?? 0)) / 10) * 10
  for (const [codigo, a] of Object.entries(e.votos)) {
    if (p.tipo === 'trivia' || p.tipo === 'observa') {
      const correcta = p.tipo === 'trivia' ? p.correcta : e.objetivo
      if (Number(a) === correcta) ganados[codigo] = PUNTOS_ACIERTO + rapidez(codigo, PUNTOS_RAPIDEZ)
    }
    if (p.tipo === 'memoria') {
      // Cuenta cada color bien puesto en su sitio: un fallo no anula los que vienen después
      const aciertos = e.secuencia.filter((color, i) => Number(a[i]) === color).length
      const puntos = aciertos * 10 + (aciertos === e.secuencia.length ? rapidez(codigo, 30) : 0)
      if (puntos) ganados[codigo] = puntos
    }
    if (p.tipo === 'ppt') {
      // Todos contra todos: un punto por cada rival al que le ganas
      const vencidos = Object.entries(e.votos).filter(([otro, mano]) => otro !== codigo && gana(a, mano)).length
      if (vencidos) ganados[codigo] = (ganados[codigo] ?? 0) + vencidos * 10
    }
  }
  return ganados
}

/** Quiénes sacaron la mejor marca */
function losMejores(ganados: Estado['ganados']) {
  const maximo = Math.max(1, ...Object.values(ganados))
  return Object.keys(ganados).filter((c) => ganados[c] === maximo)
}

/** Podio del minijuego → casillas extra. Quien empata comparte puesto; sin puntos no hay bono */
export function bonosDe(ganados: Estado['ganados']) {
  const marcas = [...new Set(Object.values(ganados).filter((n) => n > 0))].sort((a, b) => b - a)
  const bonos: Estado['bonos'] = {}
  for (const [codigo, n] of Object.entries(ganados)) {
    const bono = BONOS[marcas.indexOf(n)]
    if (bono) bonos[codigo] = bono
  }
  return bonos
}

function barajar<T>(lista: T[], r: () => number) {
  const copia = [...lista]
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[copia[i], copia[j]] = [copia[j], copia[i]]
  }
  return copia
}

/** Batalla final: cuánta vida tiene Juanito. Aguanta la mitad de los golpes posibles */
export const vidaDeJuanito = (jugadores: number, preguntas: number) => Math.max(3, Math.ceil(jugadores * preguntas * 0.5))

function abrirAsalto(e: Estado, n: number, ahora: number, semilla: number, q: Trivia, habla = 0): Estado {
  const inicio = ahora + (habla ? habla + PAUSA : 0)
  return { ...e, fase: 'batalla', asalto: n, votos: {}, prisa: {}, golpes: null, orden: barajar(q.opciones.map((_, i) => i), azar(semilla)), inicio, limite: inicio + SIN_PLAZO }
}

/** Se acabó la carrera: si hay preguntas de batalla, Juanito corta el paso a la plaza; si no, directo al final */
function alFinal(e: Estado, ahora: number, semilla: number, batalla: Trivia[], dura: Dura): Estado {
  if (!batalla.length) return { ...e, fase: 'fin', toques: {}, limite: null }
  const vida = vidaDeJuanito(presentes(e).length || e.jugadores.length, batalla.length)
  return abrirAsalto({ ...e, vida, vidaMax: vida, toques: {}, movimientos: [], ganados: {}, bonos: {} }, 0, ahora, semilla, batalla[0], dura('batalla'))
}

/** Cierra la pregunta de batalla: golpea quien acertó, primero el más rápido */
function cerrarAsalto(e: Estado, ahora: number, q: Trivia): Estado {
  const golpes = Object.keys(e.votos)
    .filter((codigo) => Number(e.votos[codigo]) === q.correcta)
    .sort((a, b) => (e.prisa[b] ?? 0) - (e.prisa[a] ?? 0))
  const toques = { ...e.toques }
  for (const codigo of golpes) toques[codigo] = (toques[codigo] ?? 0) + 1
  return { ...e, golpes, toques, vida: Math.max(0, e.vida - golpes.length), inicio: ahora, limite: ahora + MS.antesDeGolpear + golpes.length * MS.golpe + MS.trasGolpes }
}

function abrirPrueba(e: Estado, pregunta: number, ahora: number, semilla: number, p: Prueba, habla = 0): Estado {
  const r = azar(semilla)
  // En «Pon la cara» la secuencia son los gestos pedidos, sin repetir dos seguidos
  const gestos = (n: number) => {
    const lista: number[] = []
    while (lista.length < n) {
      const g = Math.floor(r() * GESTOS.length)
      if (g !== lista[lista.length - 1]) lista.push(g)
    }
    return lista
  }
  const secuencia = p.tipo === 'memoria' ? Array.from({ length: pasosDe(p.pasos, 0, e.ensayo) }, () => Math.floor(r() * 4)) : p.tipo === 'cara' ? gestos(GESTOS_POR_RONDA) : []
  // Ojo de águila: el emoji que estuvo quieto en la práctica no vuelve a salir en la ronda de verdad
  const visto = e.rejilla[e.objetivo]
  const mezcla = barajar(EMOJIS.filter((emoji) => emoji !== visto), r).slice(0, (e.ensayo ? LADO_PRACTICA : LADO_REJILLA) ** 2)
  // Nada se puede tocar hasta que quien presenta termina de explicar
  // …y entonces, «3, 2, 1» antes de arrancar (el quiz no tiene reloj ni cuenta atrás)
  const listo = ahora + (habla ? habla + PAUSA : 0) + (sinReloj(p) ? 0 : ARRANQUE)
  const inicio = p.tipo === 'memoria' ? listo + MEMORIA.antes + secuencia.length * MEMORIA.paso + 500 : listo
  // Las prácticas no tienen reloj (salvo las de marcador, que sin tiempo no dan una cifra): nadie se queda sin probar
  const libre = sinReloj(p) || (e.ensayo && !esDeMarcador(p))
  return {
    ...e,
    fase: 'pregunta',
    pregunta,
    votos: {},
    ganados: {},
    prisa: {},
    bonos: {},
    empuje: {},
    dados: {},
    movimientos: [],
    manos: {},
    toques: {},
    subronda: 0,
    secuencia,
    rejilla: p.tipo === 'observa' ? mezcla : [],
    orden: p.tipo === 'trivia' ? barajar(p.opciones.map((_, i) => i), r) : [],
    objetivo: p.tipo === 'observa' ? Math.floor(r() * mezcla.length) : -1,
    inicio,
    limite: inicio + (libre ? SIN_PLAZO : p.tipo === 'memoria' ? (8 + secuencia.length * 1.5) * 1000 : duracion(p) * 1000),
  }
}

/** Abre la ronda `n`: de práctica si su tipo de minijuego aún no se ha ensayado */
function abrirRonda(e: Estado, n: number, ahora: number, semilla: number, programa: Prueba[], dura: Dura): Estado {
  const tipo = programa[n].tipo
  // En el modo minijuegos la práctica se pide a mano y siempre se respeta
  const ensayo = !e.ensayados.includes(tipo) && (e.taller || !programa[n].sinPractica)
  return abrirPrueba({ ...e, ensayo }, n, ahora, semilla, ensayo ? ENSAYO[tipo] : programa[n], dura(ensayo ? `ensayo-${tipo}` : `ronda-${n + 1}`))
}

const sumar = (a: Record<string, number>, b: Record<string, number>) => {
  const total = { ...a }
  for (const [codigo, n] of Object.entries(b)) total[codigo] = (total[codigo] ?? 0) + n
  return total
}

function cerrarPrueba(e: Estado, p: Prueba, ahora: number): Estado {
  const deAhora = puntuar(e, p)
  // Memoria suma los puntos de sus tres niveles
  const ganados = p.tipo === 'memoria' && e.subronda > 0 ? sumar(e.ganados, deAhora) : deAhora
  if (p.tipo === 'memoria' && !e.ensayo && e.subronda + 1 < NIVELES_MEMORIA) {
    const r = azar(((ahora * 9301 + 49297) % 233280) / 233280)
    const secuencia = Array.from({ length: pasosDe(p.pasos, e.subronda + 1, false) }, () => Math.floor(r() * 4))
    const inicio = ahora + MS.pptPausa + MEMORIA.antes + secuencia.length * MEMORIA.paso + 500
    return { ...e, ganados, subronda: e.subronda + 1, secuencia, votos: {}, prisa: {}, inicio, limite: inicio + (8 + secuencia.length * 1.5) * 1000 }
  }
  if (p.tipo === 'ppt' && e.subronda + 1 < (e.ensayo ? 1 : SUBRONDAS_PPT)) {
    const inicio = ahora + MS.pptPausa
    return { ...e, ganados, subronda: e.subronda + 1, manos: e.votos, votos: {}, prisa: {}, inicio, limite: inicio + duracion(p) * 1000 }
  }
  // La práctica no puntúa: se enseña cómo quedó y se espera a que todos digan que están listos
  if (e.ensayo) return { ...e, fase: 'listos', ganados, bonos: {}, manos: p.tipo === 'ppt' ? e.votos : e.manos, votos: {}, prisa: {}, inicio: ahora, limite: null }
  return {
    ...e,
    fase: 'revelacion',
    ganados,
    bonos: bonosDe(ganados),
    empuje: e.pregunta > 0 && !e.taller ? empujeDe(e) : {},
    mejores: { ...e.mejores, [p.tipo]: losMejores(ganados) },
    manos: p.tipo === 'ppt' ? e.votos : e.manos,
    jugadores: e.jugadores.map((j) => ({ ...j, puntos: j.puntos + (ganados[j.codigo] ?? 0) })),
    inicio: ahora,
    limite: ahora + MS.revelacion,
  }
}

function resolverDados(e: Estado, ahora: number, semilla: number, programa: Prueba[]): Estado {
  const r = azar(semilla)
  const dados = { ...e.dados }
  for (const j of e.jugadores) dados[j.codigo] = e.pausa.includes(j.codigo) ? 0 : (dados[j.codigo] ?? 1 + Math.floor(r() * 6))
  const posiciones = { ...e.posiciones }
  const movimientos: Movimiento[] = []
  const ultima = plazaAbierta(e, programa)
  // Mueve primero el que va más atrás: el líder cierra la ronda
  for (const j of [...e.jugadores].sort((a, b) => casilla(e, a.codigo) - casilla(e, b.codigo))) {
    if (!dados[j.codigo]) continue
    const pasos = avanzar(j.codigo, casilla(e, j.codigo), dados[j.codigo] + (e.bonos[j.codigo] ?? 0) + (e.empuje[j.codigo] ?? 0), ultima ? META : META - 1)
    movimientos.push(...pasos)
    posiciones[j.codigo] = pasos.at(-1)?.a ?? casilla(e, j.codigo)
  }
  const llego = Object.values(posiciones).some((c) => c >= META)
  const inicio = ahora + MS.verDados
  return {
    ...e,
    fase: 'camino',
    dados,
    pausa: [],
    posiciones,
    movimientos,
    tras: llego || ultima ? 'fin' : programa[e.pregunta].sorpresa ? 'sorpresa' : 'ronda',
    inicio,
    limite: inicio + tiempos(movimientos).total,
  }
}

function abrirSorpresa(e: Estado, ahora: number, semilla: number, p: Prueba, habla = 0): Estado {
  const sorpresa = p.sorpresa!
  const tipo = sorpresa.tipo
  const villano = tipo.startsWith('villano')
  // El reflejo deja un suspenso al azar tras la explicación; lo demás se abre cuando termina de hablar
  const inicio =
    tipo === 'reflejo'
      ? ahora + Math.max(3000, habla + PAUSA) + Math.floor(azar(semilla)() * 2500)
      : tipo === 'cuenta'
        ? ahora + Math.max(3500, habla + PAUSA)
        : villano || !habla
          ? ahora
          : ahora + habla + PAUSA
  const dura =
    sorpresa.tipo === 'elige'
      ? SIN_PLAZO
      : sorpresa.tipo === 'cuenta'
      ? (sorpresa.segundos + CUENTA.margen) * 1000
      : tipo === 'reflejo'
        ? MS.reflejo
        : tipo === 'zancadilla'
          ? MS.zancadilla
          : tipo === 'sino'
            ? MS.sino
            : Math.max(MS.villano, habla + PAUSA)
  return { ...e, fase: 'sorpresa', votos: {}, prisa: {}, ganados: {}, movimientos: [], inicio, limite: inicio + dura }
}

function cerrarSorpresa(e: Estado, ahora: number, p: Prueba): Estado {
  const tipo = p.sorpresa!.tipo
  const aqui = presentes(e).map((j) => j.codigo)
  const en = e.jugadores.map((j) => casilla(e, j.codigo))
  const [minimo, maximo] = [Math.min(...en), Math.max(...en)]
  // Casillas que gana o pierde cada uno
  const cambio: Record<string, number> = {}

  if (tipo === 'villano-atras' && maximo > minimo) for (const j of e.jugadores) if (casilla(e, j.codigo) === maximo) cambio[j.codigo] = -3
  if (tipo === 'villano-adelante' && maximo > minimo) for (const j of e.jugadores) if (casilla(e, j.codigo) === minimo) cambio[j.codigo] = 3
  if (tipo === 'zancadilla') for (const codigo of mayoria(e.votos)) cambio[codigo] = -2
  if (tipo === 'sino') for (const [codigo, a] of Object.entries(e.votos)) cambio[codigo] = a === 'ni' ? 1 : -2
  const elegida = p.sorpresa!.tipo === 'elige' ? p.sorpresa! : null
  if (elegida) for (const codigo of Object.keys(e.votos)) cambio[codigo] = elegida.casillas
  if (tipo === 'cuenta') {
    // El voto es cuántos ms antes (−) o después (+) del cero tocó cada uno
    const lejos = Object.entries(e.votos).map(([codigo, ms]) => [codigo, Math.abs(Number(ms))] as const)
    const mejor = Math.min(...lejos.map(([, n]) => n))
    for (const [codigo, n] of lejos) if (n === mejor) cambio[codigo] = 2
    if (lejos.length) for (const codigo of aqui) if (e.votos[codigo] === undefined) cambio[codigo] = -1
  }
  if (tipo === 'reflejo') {
    const aTiempo = aqui.filter((c) => e.votos[c] === 'ya').sort((a, b) => (e.prisa[b] ?? 0) - (e.prisa[a] ?? 0))
    // Pierde quien tocó antes de la señal o no tocó; si todos llegaron, el más lento
    const lentos = aqui.filter((c) => e.votos[c] !== 'ya')
    for (const codigo of lentos.length || aTiempo.length < 2 ? lentos : [aTiempo.at(-1)!]) cambio[codigo] = -2
    if (aTiempo.length && cambio[aTiempo[0]] === undefined) cambio[aTiempo[0]] = 1
  }

  const posiciones = { ...e.posiciones }
  const movimientos = Object.entries(cambio).flatMap(([codigo, n]) =>
    empujar(codigo, casilla(e, codigo), n, tipo.startsWith('villano') || elegida?.juanito ? 'villano' : 'aguinaldo'),
  )
  for (const m of movimientos) posiciones[m.codigo] = m.a
  const inicio = ahora + (elegida && Object.keys(e.votos).length ? MS.verNina : MS.verSorpresa)
  return { ...e, fase: 'camino', ganados: cambio, pausa: elegida?.pausa ? Object.keys(e.votos) : e.pausa, posiciones, movimientos, tras: 'ronda', inicio, limite: inicio + tiempos(movimientos).total }
}

/** Modo minijuegos: los conectados, con los puntos a cero; quien aún no tiene personaje entra con el primero libre */
function conPersonaje(e: Estado) {
  const usados = new Set(presentes(e).map((j) => j.avatar))
  return presentes(e).map((j) => {
    if (j.avatar) return { ...j, puntos: 0 }
    const avatar = [1, 2, 3, 4, 5, 6, 7, 8].find((n) => !usados.has(n)) ?? 1
    usados.add(avatar)
    return { ...j, avatar, puntos: 0 }
  })
}

/** Modo minijuegos: de vuelta al menú, con los mismos jugadores */
const alMenu = (e: Estado): Estado => ({ ...INICIAL, taller: true, jugadores: e.jugadores.map((j) => ({ ...j, puntos: 0 })), ausentes: e.ausentes })

const respondieron = (e: Estado, en: Record<string, unknown>) => {
  const aqui = presentes(e)
  return aqui.length > 0 && aqui.every((j) => en[j.codigo] !== undefined)
}

/** Si ya respondieron todos los conectados no hace falta esperar al reloj */
function siCompleta(e: Estado, ahora: number, semilla: number, programa: Prueba[], batalla: Trivia[] = []): Estado {
  const p = programa[e.pregunta]
  if (e.fase === 'batalla') return e.golpes === null && batalla[e.asalto] && respondieron(e, e.votos) ? cerrarAsalto(e, ahora, batalla[e.asalto]) : e
  if (e.fase === 'pregunta' && respondieron(e, e.votos)) return cerrarPrueba(e, pruebaActual(e, programa), ahora)
  if (e.fase === 'dados' && respondieron(e, e.dados)) return resolverDados(e, ahora, semilla, programa)
  if (e.fase === 'sorpresa' && !p.sorpresa!.tipo.startsWith('villano') && respondieron(e, e.votos)) return cerrarSorpresa(e, ahora, p)
  return e
}

export function reducir(e: Estado, a: Accion, programa: Prueba[] = PROGRAMA, dura: Dura = () => 0, batalla: Trivia[] = BATALLA): Estado {
  const juega = (codigo: string) => e.jugadores.some((j) => j.codigo === codigo)
  const p = programa[e.pregunta]
  // Tras la práctica, la misma ronda se abre ya en serio
  const deVerdad = (ahora: number, semilla: number) =>
    abrirRonda({ ...e, ensayados: [...e.ensayados, p.tipo] }, e.pregunta, ahora, semilla, programa, dura)

  switch (a.tipo) {
    case 'llegada':
      if (juega(a.invitado.codigo)) {
        return e.ausentes.includes(a.invitado.codigo) ? { ...e, ausentes: e.ausentes.filter((c) => c !== a.invitado.codigo) } : e
      }
      // Quien llega con la partida empezada entra en la casilla del último, con la primera cara libre:
      // ya no hay pantalla para elegirla
      return {
        ...e,
        jugadores: [
          ...e.jugadores,
          { codigo: a.invitado.codigo, nombre: a.invitado.nombre, avatar: a.invitado.avatar ?? (e.fase === 'sala' ? null : ([1, 2, 3, 4, 5, 6, 7, 8].find((n) => !e.jugadores.some((j) => j.avatar === n)) ?? 1)), puntos: 0 },
        ],
        posiciones:
          e.fase === 'sala' || !e.jugadores.length
            ? e.posiciones
            : { ...e.posiciones, [a.invitado.codigo]: Math.min(...e.jugadores.map((j) => casilla(e, j.codigo))) },
      }
    case 'avatar':
      if (!juega(a.codigo)) return e
      return { ...e, jugadores: e.jugadores.map((j) => (j.codigo === a.codigo ? { ...j, avatar: a.avatar } : j)) }
    case 'empezar':
      // Solo juegan los que están conectados al empezar
      if (e.fase !== 'sala' || presentes(e).length < (a.solo ? 1 : 2) || !programa.length) return e
      return { ...e, taller: false, jugadores: presentes(e), ausentes: [], posiciones: {}, ensayados: [], ensayo: false, fase: 'reglas', paso: 0, inicio: a.ahora, limite: a.ahora + dura('reglas-1') + PAUSA }
    case 'probar': {
      const q = programa[a.ronda]
      if (e.fase !== 'sala' || !q || !presentes(e).length) return e
      const jugadores = conPersonaje(e)
      const base = { ...INICIAL, taller: true, jugadores, ensayados: a.ensayo ? [] : [q.tipo] }
      return abrirRonda(base, a.ronda, a.ahora, a.semilla, programa, dura)
    }
    case 'elegir':
      if (e.fase !== 'sorpresa' || p.sorpresa?.tipo !== 'elige' || (a.codigo && !juega(a.codigo))) return e
      return cerrarSorpresa({ ...e, votos: a.codigo ? { [a.codigo]: 'elegido' } : {} }, a.ahora, p)
    case 'atajo':
      if (e.taller || ['sala', 'fin'].includes(e.fase) || (a.a === 'batalla' && e.fase === 'batalla')) return e
      return a.a === 'batalla' ? alFinal(e, a.ahora, a.semilla, batalla, dura) : { ...e, fase: 'fin', limite: null, golpes: null, toques: e.fase === 'batalla' ? e.toques : {} }
    case 'podio':
      return e.fase === 'fin' && !e.podio ? { ...e, podio: true } : e
    case 'probarBatalla':
      if (e.fase !== 'sala' || !batalla.length || !presentes(e).length) return e
      return alFinal({ ...INICIAL, taller: true, jugadores: conPersonaje(e) }, a.ahora, a.semilla, batalla, dura)
    case 'menu':
      return e.taller && e.fase !== 'sala' ? alMenu(e) : e
    case 'saltar':
      return e.fase === 'reglas' ? abrirRonda(e, 0, a.ahora, a.semilla, programa, dura) : e
    case 'cerrar':
      if (e.fase === 'listos') return deVerdad(a.ahora, a.semilla)
      if (e.fase === 'batalla') return e.golpes === null && batalla[e.asalto] ? cerrarAsalto(e, a.ahora, batalla[e.asalto]) : e
      if (e.fase === 'dados') return resolverDados(e, a.ahora, a.semilla, programa)
      return e.fase === 'pregunta' && sinPlazo(e) ? cerrarPrueba(e, pruebaActual(e, programa), a.ahora) : e
    case 'votar': {
      if (e.fase === 'listos') {
        // Cualquiera puede pedir otra práctica: se repite hasta que todos digan que están listos
        if (juega(a.codigo) && a.a === 'otra') return abrirRonda(e, e.pregunta, a.ahora, a.semilla ?? 0.5, programa, dura)
        if (!juega(a.codigo) || e.votos[a.codigo] || a.a !== 'listo') return e
        const votos = { ...e.votos, [a.codigo]: 'listo' }
        return respondieron({ ...e, votos }, votos) ? deVerdad(a.ahora, a.semilla ?? 0.5) : { ...e, votos }
      }
      if (!juega(a.codigo) || e.votos[a.codigo] || e.limite === null || e.inicio === null) return e
      if (e.fase === 'batalla') {
        const b = batalla[e.asalto]
        if (!b || e.golpes !== null || a.ahora < e.inicio - 400 || !/^\d+$/.test(a.a) || Number(a.a) >= b.opciones.length) return e
        const dicho = {
          ...e,
          votos: { ...e.votos, [a.codigo]: a.a },
          // Golpea primero quien respondió antes
          prisa: { ...e.prisa, [a.codigo]: 1 - Object.keys(e.votos).length / Math.max(1, e.jugadores.length) },
          ausentes: e.ausentes.filter((c) => c !== a.codigo),
        }
        return siCompleta(dicho, a.ahora, a.semilla ?? 0.5, programa, batalla)
      }
      const q = pruebaActual(e, programa)
      const sorpresa = e.fase === 'sorpresa' ? p.sorpresa!.tipo : null
      if (e.fase !== 'pregunta' && !sorpresa) return e
      const antes = a.ahora < e.inicio - 400
      let valor = a.a
      if (sorpresa === 'reflejo') {
        if (a.a !== 'ya') return e
        valor = antes ? 'antes' : 'ya'
      } else if (antes) return e
      else if (sorpresa === 'zancadilla') {
        if (!juega(a.a) || a.a === a.codigo) return e
      } else if (sorpresa === 'sino') {
        if (!['si', 'no', 'ni'].includes(a.a)) return e
      } else if (p.sorpresa?.tipo === 'cuenta' && sorpresa) {
        if (a.a !== 'ya') return e
        valor = String(Math.round(a.ahora - (e.inicio + p.sorpresa.segundos * 1000)))
      } else if (sorpresa) return e
      else {
        const valido =
          q.tipo === 'trivia'
            ? /^\d+$/.test(a.a) && Number(a.a) < q.opciones.length
            : q.tipo === 'observa'
              ? /^\d+$/.test(a.a) && Number(a.a) < e.rejilla.length
              : q.tipo === 'memoria'
                ? /^[0-3]+$/.test(a.a) && a.a.length <= e.secuencia.length
                : q.tipo === 'estima'
                  ? /^\d+$/.test(a.a) && Number(a.a) >= q.min && Number(a.a) <= q.max
                  : q.tipo === 'ppt' && MANOS.includes(a.a as never)
        if (!valido) return e
      }
      // Sin reloj, en el quiz la rapidez es el orden de llegada: quien responde primero se lleva más
      const queda =
        e.fase === 'pregunta' && sinPlazo(e)
          ? 1 - Object.keys(e.votos).length / Math.max(1, presentes(e).length)
          : Math.min(1, Math.max(0, (e.limite - a.ahora) / (e.limite - e.inicio)))
      const votado = {
        ...e,
        votos: { ...e.votos, [a.codigo]: valor },
        prisa: { ...e.prisa, [a.codigo]: queda },
        ausentes: e.ausentes.filter((c) => c !== a.codigo),
      }
      return siCompleta(votado, a.ahora, 0.5, programa)
    }
    case 'tirar': {
      if (e.fase !== 'dados' || !juega(a.codigo) || e.dados[a.codigo] !== undefined || !(a.valor >= 1 && a.valor <= 6)) return e
      const tirado = { ...e, dados: { ...e.dados, [a.codigo]: Math.floor(a.valor) }, ausentes: e.ausentes.filter((c) => c !== a.codigo) }
      return siCompleta(tirado, a.ahora, a.semilla, programa)
    }
    case 'toques': {
      // Solo cuentan los toques dados con el pulso abierto, y nunca más de los humanamente posibles
      const q = pruebaActual(e, programa)
      if (e.fase !== 'pregunta' || !esDeMarcador(q) || !juega(a.codigo) || e.inicio === null || a.ahora < e.inicio - 400) return e
      const segundos = (Math.min(a.ahora, e.limite ?? a.ahora) - e.inicio) / 1000 + 1
      // Aguantar cada gesto lleva su tiempo: nadie pasa de dos por segundo
      const tope = q.tipo === 'cara' ? Math.ceil(segundos * 2) * PUNTOS_GESTO : Math.ceil(segundos * POR_SEGUNDO[q.tipo])
      const n = Math.max(e.toques[a.codigo] ?? 0, Math.min(Math.floor(a.n), tope))
      return n === (e.toques[a.codigo] ?? 0) ? e : { ...e, toques: { ...e.toques, [a.codigo]: n }, ausentes: e.ausentes.filter((c) => c !== a.codigo) }
    }
    case 'tiempo':
      // Un reloj viejo no adelanta nada: solo vale si de verdad se cumplió el plazo
      if (e.limite === null || a.ahora < e.limite - 500) return e
      if (e.fase === 'reglas') {
        return e.paso + 1 < REGLAS
          ? { ...e, paso: e.paso + 1, inicio: a.ahora, limite: a.ahora + dura(`reglas-${e.paso + 2}`) + PAUSA }
          : abrirRonda(e, 0, a.ahora, a.semilla, programa, dura)
      }
      if (e.fase === 'batalla') {
        const b = batalla[e.asalto]
        const acaba = (): Estado => (e.taller ? alMenu(e) : { ...e, fase: 'fin', limite: null })
        if (!b) return acaba()
        if (e.golpes === null) return cerrarAsalto(e, a.ahora, b)
        // Vencido, o ya no quedan preguntas: de cualquier modo se rinde
        return e.vida <= 0 || e.asalto + 1 >= batalla.length ? acaba() : abrirAsalto(e, e.asalto + 1, a.ahora, a.semilla, batalla[e.asalto + 1])
      }
      if (e.fase === 'pregunta') return cerrarPrueba(e, pruebaActual(e, programa), a.ahora)
      if (e.fase === 'revelacion' && e.taller) return alMenu(e)
      // Los dados no tienen reloj: se espera a que tiren todos, o se tira por ellos desde la tele
      if (e.fase === 'revelacion')
        return siCompleta({ ...e, fase: 'dados', dados: Object.fromEntries(e.pausa.map((c) => [c, 0])), inicio: a.ahora, limite: a.ahora + SIN_PLAZO }, a.ahora, a.semilla, programa)
      if (e.fase === 'dados') return resolverDados(e, a.ahora, a.semilla, programa)
      if (e.fase === 'sorpresa') return cerrarSorpresa(e, a.ahora, p)
      if (e.fase !== 'camino') return e
      if (e.tras === 'sorpresa') return abrirSorpresa(e, a.ahora, a.semilla, p, dura(vozSorpresa(p, e.pregunta)))
      return e.tras === 'fin' || e.pregunta + 1 >= programa.length
        ? alFinal(e, a.ahora, a.semilla, batalla, dura)
        : abrirRonda(e, e.pregunta + 1, a.ahora, a.semilla, programa, dura)
    case 'reiniciar':
      return { ...INICIAL, jugadores: e.jugadores.map((j) => ({ ...j, puntos: 0 })), ausentes: e.ausentes }
    case 'vaciar':
      return INICIAL
    case 'presencia': {
      const ausentes = a.ausentes.filter(juega).sort()
      if (ausentes.join() === [...e.ausentes].sort().join()) return e
      const quedan = { ...e, ausentes }
      // Tras la práctica, si quien faltaba por dar el listo se desconecta, no se le espera
      if (e.fase === 'listos' && respondieron(quedan, e.votos)) return reducir(quedan, { tipo: 'cerrar', ahora: a.ahora, semilla: a.semilla }, programa, dura, batalla)
      return siCompleta(quedan, a.ahora, a.semilla, programa, batalla)
    }
  }
}
