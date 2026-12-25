import { describe, expect, it } from 'vitest'
import { premiosDe } from './premios'
import { ARRANQUE, bonosDe, clasificacion, empujeDe, ganadores, respuestaDe, INICIAL, MS, reducir as reducirCon, SIN_PLAZO, vidaDeJuanito, type Accion } from './motor'
import { REGLAS, type Prueba, type Trivia } from './preguntas'
import { avanzar, empujar, ESCALERAS, META, RODADEROS } from './tablero'

type E = typeof INICIAL
const TRIVIA: Prueba = { tipo: 'trivia', texto: 'x?', opciones: ['a', 'b', 'c', 'd'], correcta: 2 }
const MEMORIA: Prueba = { tipo: 'memoria', texto: 'x', pasos: 4 }
const OBSERVA: Prueba = { tipo: 'observa', texto: 'x' }
const PPT: Prueba = { tipo: 'ppt', texto: 'x' }
let programa: Prueba[] = [TRIVIA, TRIVIA]
let batalla: Trivia[] = []
const reducir = (e: E, a: Accion) => reducirCon(e, a, programa, undefined, batalla)
const jugar = (acciones: Accion[], desde: E = INICIAL) => acciones.reduce(reducir, desde)
const voto = (codigo: string, a: string, ahora = 0): Accion => ({ tipo: 'votar', codigo, a, ahora })
const tiempo = (e: E): Accion => ({ tipo: 'tiempo', ahora: e.limite ?? 0, semilla: 0.3 })
const tirar = (codigo: string, valor: number, ahora = 0): Accion => ({ tipo: 'tirar', codigo, valor, ahora, semilla: 0.3 })
const pasa = (e: E) => reducir(e, tiempo(e))

const sala = jugar(
  ['A', 'B', 'C'].flatMap((codigo): Accion[] => [
    { tipo: 'llegada', invitado: { codigo, nombre: `Jugador ${codigo}` } },
    { tipo: 'avatar', codigo, avatar: 1 },
  ]),
)
const TIPOS = ['trivia', 'memoria', 'observa', 'ppt', 'estima', 'pulso', 'agita', 'sopla', 'equilibrio', 'cara']
/** Empieza la partida y va directo a la primera ronda de verdad: reglas saltadas y todo ya practicado */
const con = (p: Prueba[]) => {
  programa = p
  const reglas = reducir(sala, { tipo: 'empezar', ahora: 0, semilla: 0.42 })
  return reducir({ ...reglas, ensayados: TIPOS }, { tipo: 'saltar', ahora: 0, semilla: 0.42 })
}
/** Lleva una ronda hasta los dados con el minijuego sin respuestas */
const hastaDados = (e: E) => pasa(pasa(e))

describe('tablero', () => {
  it('avanza, sube escaleras, baja rodaderos y no pasa de la meta', () => {
    expect(avanzar('A', 0, 2)).toEqual([{ codigo: 'A', de: 0, a: 2, por: 'dado' }])
    const [pie, arriba] = Object.entries(ESCALERAS).map(([de, a]) => [Number(de), a])[0]
    expect(avanzar('A', pie - 2, 2).at(-1)).toEqual({ codigo: 'A', de: pie, a: arriba, por: 'escalera' })
    const [alto, abajo] = Object.entries(RODADEROS).map(([de, a]) => [Number(de), a])[0]
    expect(avanzar('A', alto - 2, 2).at(-1)).toEqual({ codigo: 'A', de: alto, a: abajo, por: 'rodadero' })
    expect(avanzar('A', META - 1, 6)).toEqual([{ codigo: 'A', de: META - 1, a: META, por: 'dado' }])
  })
  it('ninguna escalera ni rodadero encadena con otro ni sale del tablero', () => {
    for (const destino of [...Object.values(ESCALERAS), ...Object.values(RODADEROS)]) {
      expect(ESCALERAS[destino] ?? RODADEROS[destino]).toBeUndefined()
      expect(destino).toBeGreaterThan(0)
      expect(destino).toBeLessThan(META)
    }
  })
  it('un empujón no hace ganar ni saca del tablero', () => {
    expect(empujar('A', META - 1, 3, 'villano')).toEqual([])
    expect(empujar('A', 1, -3, 'villano')[0].a).toBe(0)
  })
})

describe('minijuegos', () => {
  it('quiz: acierto más rapidez, y el podio da casillas extra', () => {
    const e = jugar([voto('A', '2', 0), voto('B', '2', 10000), voto('C', '1', 0)], con([TRIVIA, TRIVIA]))
    expect(e.fase).toBe('revelacion')
    expect(e.ganados).toEqual({ A: 100, B: 80 })
    expect(e.bonos).toEqual({ A: 3, B: 2 })
  })
  it('los empates comparten bono y sin puntos no hay bono', () => {
    expect(bonosDe({ A: 50, B: 50, C: 20, D: 0 })).toEqual({ A: 3, B: 3, C: 2 })
  })
  it('memoria: tres niveles (fácil, medio y difícil) que suman; cuenta cada color bien puesto y no se responde antes de ver la secuencia', () => {
    let e = con([MEMORIA, TRIVIA])
    expect(e.secuencia).toHaveLength(2)
    expect(reducir(e, voto('A', '0', 100))).toBe(e)
    const falla = (sec: number[]) => sec.map((c, i) => (i === 1 ? (c + 1) % 4 : c)).join('')
    // Nivel fácil: A lo clava, B falla el segundo color, C no acierta ninguno
    e = jugar([voto('A', e.secuencia.join(''), e.inicio!), voto('B', falla(e.secuencia), e.inicio!), voto('C', String((e.secuencia[0] + 1) % 4), e.inicio!)], e)
    expect(e).toMatchObject({ fase: 'pregunta', subronda: 1, votos: {} })
    expect(e.secuencia).toHaveLength(4)
    expect(e.ganados).toEqual({ A: 50, B: 10 })
    // Nivel medio: solo responde B, perfecto
    e = pasa(reducir(e, voto('B', e.secuencia.join(''), e.inicio!)))
    expect(e).toMatchObject({ fase: 'pregunta', subronda: 2 })
    expect(e.secuencia).toHaveLength(6)
    expect(e.ganados.B).toBeGreaterThanOrEqual(50)
    const antes = { ...e.ganados }
    // Nivel difícil: A acierta cinco de seis
    e = pasa(reducir(e, voto('A', falla(e.secuencia), e.inicio!)))
    expect(e.fase).toBe('revelacion')
    expect(e.ganados).toEqual({ A: antes.A + 50, B: antes.B })
  })
  it('ojo de águila: una rejilla sin repetidos y un único quieto', () => {
    const e = con([OBSERVA, TRIVIA])
    expect(new Set(e.rejilla).size).toBe(49)
    const t = e.inicio!
    const fin = jugar([voto('A', String(e.objetivo), t), voto('B', String((e.objetivo + 1) % 49), t), voto('C', '49', t)], e)
    expect(fin.fase).toBe('pregunta')
    expect(pasa(fin).ganados).toEqual({ A: 100 })
  })
  it('piedra, papel o tijera: tres subrondas de todos contra todos', () => {
    let e = con([PPT, TRIVIA])
    expect(e.inicio).toBe(ARRANQUE)
    expect(reducir(e, voto('A', 'piedra', 0))).toBe(e)
    e = jugar([voto('A', 'piedra', e.inicio!), voto('B', 'tijera', e.inicio!), voto('C', 'tijera', e.inicio!)], e)
    expect(e).toMatchObject({ fase: 'pregunta', subronda: 1, ganados: { A: 20 }, manos: { A: 'piedra' }, votos: {} })
    expect(reducir(e, voto('A', 'papel', 0))).toBe(e)
    const t = e.inicio!
    e = jugar([voto('A', 'papel', t), voto('B', 'tijera', t), voto('C', 'piedra', t)], e)
    expect(e.ganados).toEqual({ A: 30, B: 10, C: 10 })
    e = jugar([voto('A', 'lagarto', e.inicio!), voto('B', 'papel', e.inicio!)], e)
    expect(e.votos).toEqual({ B: 'papel' })
    e = pasa(e)
    expect(e.fase).toBe('revelacion')
    expect(e.bonos).toEqual({ A: 3, B: 2, C: 2 })
  })
})

describe('minijuegos nuevos', () => {
  const ESTIMA: Prueba = { tipo: 'estima', texto: 'x?', min: 0, max: 100, correcta: 40 }
  const PULSO: Prueba = { tipo: 'pulso', texto: 'x', segundos: 10 }
  it('a ojo: sin reloj, gana quien más se acerca y a igual distancia se comparte puesto', () => {
    const e = con([ESTIMA, TRIVIA])
    expect(e.limite! - e.inicio!).toBe(SIN_PLAZO)
    expect(reducir(e, voto('A', '101'))).toBe(e)
    expect(reducir(e, voto('A', 'mucho'))).toBe(e)
    const fin = jugar([voto('A', '45'), voto('B', '35'), voto('C', '90')], e)
    expect(fin).toMatchObject({ fase: 'revelacion', ganados: { A: 100, B: 100, C: 70 }, bonos: { A: 3, B: 3, C: 2 } })
  })
  it('pulso: cuenta toques hasta que acaba el tiempo, sin creerse cifras imposibles', () => {
    const e = con([PULSO, TRIVIA])
    const toca = (codigo: string, n: number, ahora: number): Accion => ({ tipo: 'toques', codigo, n, ahora })
    let x = jugar([toca('A', 30, 5000), toca('B', 20, 5000), toca('A', 25, 6000), toca('C', 9000, 5000)], e)
    expect(x.fase).toBe('pregunta')
    expect(x.toques.A).toBe(30)
    expect(x.toques.B).toBe(20)
    expect(x.toques.C).toBeLessThan(100)
    x = pasa(reducir(x, toca('C', 0, 9000)))
    expect(x.fase).toBe('revelacion')
    expect(x.ganados).toEqual({ C: 100, A: 70, B: 50 })
    expect(reducir(x, toca('A', 99, 9500))).toBe(x)
  })
})

describe('quien llega tarde', () => {
  it('entra en la casilla del último y con una cara que nadie tiene', () => {
    const e = con([TRIVIA, TRIVIA])
    const tarde = reducir(e, { tipo: 'llegada', invitado: { codigo: 'Z', nombre: 'Zoe' } })
    const zoe = tarde.jugadores.find((j) => j.codigo === 'Z')!
    expect(zoe.avatar).not.toBeNull()
    expect(e.jugadores.some((j) => j.avatar === zoe.avatar)).toBe(false)
    expect(tarde.posiciones.Z).toBe(0)
  })
})

describe('minijuegos con sensores', () => {
  const toca = (codigo: string, n: number, ahora: number): Accion => ({ tipo: 'toques', codigo, n, ahora })
  it('agitar, soplar y equilibrio: gana la cifra más alta, con un tope creíble por segundo', () => {
    for (const tipo of ['agita', 'sopla', 'equilibrio'] as const) {
      const e = con([{ tipo, texto: 'x', segundos: 10 }, TRIVIA])
      const t = e.inicio! + 5000
      let x = jugar([toca('A', 40, t), toca('B', 25, t), toca('C', 9000, t)], e)
      expect(x.toques).toMatchObject({ A: 40, B: 25 })
      expect(x.toques.C).toBeLessThanOrEqual(72)
      x = pasa(x)
      expect(x).toMatchObject({ fase: 'revelacion', ganados: { C: 100, A: 70, B: 50 } })
    }
  })
  it('pon la cara: gestos de sobra sin repetir dos seguidos, hasta que se acaba el tiempo; gana quien más hizo', () => {
    let e = con([{ tipo: 'cara', texto: 'x', segundos: 30 }, TRIVIA])
    expect(e.secuencia.length).toBeGreaterThan(60)
    expect(e.secuencia.every((g, i) => g !== e.secuencia[i - 1])).toBe(true)
    const t = e.inicio!
    e = jugar([
      { tipo: 'toques', codigo: 'A', n: 1200, ahora: t + 29000 },
      { tipo: 'toques', codigo: 'B', n: 700, ahora: t + 29000 },
      { tipo: 'toques', codigo: 'C', n: 99999, ahora: t + 1000 },
    ], e)
    expect(e.fase).toBe('pregunta')
    expect(e.toques.C).toBeLessThanOrEqual(400)
    expect(pasa(e).ganados).toEqual({ A: 100, B: 70, C: 50 })
  })
})

describe('ronda', () => {
  it('minijuego → resultado → dados → camino, con el dado más el bono', () => {
    let e = jugar([voto('A', '2'), voto('B', '0'), voto('C', '0')], con([TRIVIA, TRIVIA]))
    e = pasa(e)
    expect(e.fase).toBe('dados')
    e = jugar([tirar('A', 4), tirar('A', 6), tirar('B', 7), tirar('B', 2)], e)
    expect(e.dados).toEqual({ A: 4, B: 2 })
    e = reducir(e, tirar('C', 5, 1000))
    expect(e.fase).toBe('camino')
    // Cada uno queda donde le deja su tirada: si cae al pie de una escalera, arriba
    const cae = (n: number) => ESCALERAS[n] ?? n
    expect(e.posiciones).toEqual({ A: cae(7), B: cae(2), C: cae(5) })
    expect(e.inicio).toBe(1000 + MS.verDados)
    expect(e.tras).toBe('ronda')
    expect(pasa(e)).toMatchObject({ fase: 'pregunta', pregunta: 1, bonos: {}, dados: {} })
  })
  it('quien no tira a tiempo recibe un dado al azar', () => {
    const e = pasa(hastaDados(con([TRIVIA, TRIVIA])))
    expect(e.fase).toBe('camino')
    for (const c of ['A', 'B', 'C']) expect(e.dados[c]).toBeGreaterThanOrEqual(1)
  })
  it('un reloj viejo no adelanta la partida', () => {
    const e = con([TRIVIA, TRIVIA])
    expect(reducir(e, { tipo: 'tiempo', ahora: 5000, semilla: 0.1 })).toBe(e)
  })
  it('mueve primero el que va último', () => {
    const e = jugar([tirar('A', 1), tirar('B', 1), tirar('C', 1)], { ...hastaDados(con([TRIVIA, TRIVIA])), posiciones: { A: 10, B: 2, C: 5 } })
    expect(e.movimientos.filter((m) => m.por === 'dado').map((m) => m.codigo)).toEqual(['B', 'C', 'A'])
  })
  it('termina cuando alguien llega a la meta o se acaban las rondas', () => {
    const cerca = { ...hastaDados(con([TRIVIA])), posiciones: { A: META - 3, B: 1, C: 1 } }
    const llego = jugar([tirar('A', 6), tirar('B', 1), tirar('C', 1)], cerca)
    expect(llego.tras).toBe('fin')
    expect(pasa(llego).fase).toBe('fin')
    expect(ganadores(pasa(llego)).map((j) => j.codigo)).toEqual(['A'])
    const ultima = pasa(pasa(hastaDados(con([TRIVIA]))))
    expect(ultima.fase).toBe('fin')
  })
})

describe('sorpresas', () => {
  const tras = (tipo: 'villano-atras' | 'villano-adelante' | 'reflejo' | 'zancadilla', posiciones: Record<string, number>) => {
    const e = hastaDados(con([{ ...TRIVIA, sorpresa: { tipo } }, TRIVIA]))
    const movido = jugar([tirar('A', 1), tirar('B', 1), tirar('C', 1)], e)
    expect(movido.tras).toBe('sorpresa')
    return pasa({ ...movido, posiciones })
  }
  it('Juanito manda atrás al líder y adelante al último', () => {
    expect(pasa(tras('villano-atras', { A: 12, B: 5, C: 5 })).posiciones).toEqual({ A: 9, B: 5, C: 5 })
    expect(pasa(tras('villano-adelante', { A: 12, B: 5, C: 4 })).posiciones).toEqual({ A: 12, B: 5, C: 15 })
    expect(pasa(tras('villano-atras', { A: 5, B: 5, C: 5 })).movimientos).toEqual([])
  })
  it('mis aguinaldos: pierde quien se adelanta o no toca; si todos llegan, el más lento', () => {
    const e = tras('reflejo', { A: 10, B: 10, C: 10 })
    expect(e.fase).toBe('sorpresa')
    const fin = jugar([voto('A', 'ya', e.inicio! - 2000), voto('B', 'ya', e.inicio! + 300)], e)
    expect(pasa(fin).posiciones).toEqual({ A: 8, B: 11, C: 8 })
    const todos = jugar([voto('A', 'ya', e.inicio! + 200), voto('B', 'ya', e.inicio! + 900), voto('C', 'ya', e.inicio! + 500)], e)
    expect(todos.fase).toBe('camino')
    expect(todos.posiciones).toEqual({ A: 11, B: 8, C: 10 })
    expect(pasa(todos)).toMatchObject({ fase: 'pregunta', pregunta: 1 })
  })
  it('zancadilla: retrocede el más elegido y nadie se elige a sí mismo', () => {
    const e = tras('zancadilla', { A: 10, B: 10, C: 10 })
    expect(reducir(e, voto('A', 'A'))).toBe(e)
    const t = e.inicio!
    expect(jugar([voto('A', 'B', t), voto('B', 'C', t), voto('C', 'B', t)], e).posiciones).toEqual({ A: 10, B: 8, C: 10 })
  })
  it('al sí y al no: pierde quien toca sí o no', () => {
    const e = hastaDados(con([{ ...TRIVIA, sorpresa: { tipo: 'sino', texto: '¿?' } }, TRIVIA]))
    const s = pasa({ ...jugar([tirar('A', 1), tirar('B', 1), tirar('C', 1)], e), posiciones: { A: 10, B: 10, C: 10 } })
    const t = s.inicio!
    expect(jugar([voto('A', 'si', t), voto('B', 'ni', t), voto('C', 'no', t)], s).posiciones).toEqual({ A: 8, B: 11, C: 8 })
  })
})

describe('sala y presencia', () => {
  it('nadie entra dos veces y se necesitan dos conectados para empezar', () => {
    expect(reducir(sala, { tipo: 'llegada', invitado: { codigo: 'A', nombre: 'x' } })).toBe(sala)
    const dos = reducir(sala, { tipo: 'presencia', ausentes: ['B', 'C'], ahora: 0, semilla: 0 })
    expect(reducir(dos, { tipo: 'empezar', ahora: 0, semilla: 0 })).toBe(dos)
    const uno = reducir(sala, { tipo: 'presencia', ausentes: ['C'], ahora: 0, semilla: 0 })
    programa = [TRIVIA]
    expect(reducir(uno, { tipo: 'empezar', ahora: 0, semilla: 0 }).jugadores.map((j) => j.codigo)).toEqual(['A', 'B'])
  })
  it('al volver deja de estar ausente y conserva su avatar', () => {
    const fuera = reducir(sala, { tipo: 'presencia', ausentes: ['B'], ahora: 0, semilla: 0 })
    const vuelve = reducir(fuera, { tipo: 'llegada', invitado: { codigo: 'B', nombre: 'x' } })
    expect(vuelve.ausentes).toEqual([])
    expect(vuelve.jugadores).toEqual(sala.jugadores)
  })
  it('no se espera a un desconectado: ni en el minijuego ni en los dados', () => {
    const e = jugar([voto('A', '2'), voto('B', '2')], con([TRIVIA, TRIVIA]))
    expect(e.fase).toBe('pregunta')
    const sinC = reducir(e, { tipo: 'presencia', ausentes: ['C'], ahora: 0, semilla: 0.2 })
    expect(sinC.fase).toBe('revelacion')
    const dados = jugar([tirar('A', 3), tirar('B', 3)], pasa(sinC))
    expect(dados.fase).toBe('camino')
    expect(dados.dados.C).toBeGreaterThanOrEqual(1)
  })
  it('quien llega tarde entra en la casilla del último', () => {
    const e = { ...con([TRIVIA, TRIVIA]), posiciones: { A: 9, B: 4, C: 6 } }
    expect(reducir(e, { tipo: 'llegada', invitado: { codigo: 'D', nombre: 'x' } }).posiciones.D).toBe(4)
  })
  it('reiniciar vuelve a la sala con los mismos jugadores en la salida; vaciar saca a todos', () => {
    const e = reducir({ ...con([TRIVIA]), posiciones: { A: 9 } }, { tipo: 'reiniciar' })
    expect(e).toMatchObject({ fase: 'sala', posiciones: {} })
    expect(e.jugadores.map((j) => [j.codigo, j.avatar])).toEqual(sala.jugadores.map((j) => [j.codigo, j.avatar]))
    expect(reducir(sala, { tipo: 'vaciar' })).toEqual(INICIAL)
  })
})

describe('reglas y práctica', () => {
  const empezar = (p: Prueba[], dura?: (voz: string) => number) => {
    programa = p
    return reducirCon(sala, { tipo: 'empezar', ahora: 0, semilla: 0.42 }, p, dura)
  }
  it('primero se explican las reglas, una a una, y se pueden saltar', () => {
    let e = empezar([MEMORIA, TRIVIA])
    expect(e).toMatchObject({ fase: 'reglas', paso: 0 })
    for (let n = 1; n < REGLAS; n++) expect((e = pasa(e))).toMatchObject({ fase: 'reglas', paso: n })
    expect(pasa(e)).toMatchObject({ fase: 'pregunta', ensayo: true, pregunta: 0 })
    expect(reducir(empezar([MEMORIA, TRIVIA]), { tipo: 'saltar', ahora: 0, semilla: 0.1 }).fase).toBe('pregunta')
  })
  it('cada tipo de minijuego se practica una vez: no puntúa y la ronda de verdad espera a que todos estén listos', () => {
    const practica = reducir(empezar([TRIVIA, TRIVIA]), { tipo: 'saltar', ahora: 0, semilla: 0.1 })
    expect(practica.ensayo).toBe(true)
    // En práctica se responde la pregunta de ensayo, cuya correcta es la primera
    const listos = jugar([voto('A', '0'), voto('B', '1'), voto('C', '0')], practica)
    expect(listos).toMatchObject({ fase: 'listos', ganados: { A: 100, C: 70 }, bonos: {} })
    expect(listos.jugadores.every((j) => j.puntos === 0)).toBe(true)
    // Cualquiera puede pedir otra práctica: se repite, sin puntuar, las veces que haga falta
    const otra = reducir(listos, voto('A', 'otra'))
    expect(otra).toMatchObject({ fase: 'pregunta', ensayo: true, votos: {}, ensayados: [] })
    expect(reducir(listos, voto('Z', 'otra'))).toBe(listos)
    const casi = jugar([voto('A', 'listo'), voto('B', 'listo')], listos)
    expect(casi.fase).toBe('listos')
    const real = reducir(casi, voto('C', 'listo'))
    expect(real).toMatchObject({ fase: 'pregunta', ensayo: false, pregunta: 0, ensayados: ['trivia'], votos: {} })
    // La segunda ronda es del mismo tipo: ya no hay práctica
    let e = jugar([voto('A', '2'), voto('B', '2'), voto('C', '2')], real)
    while (e.pregunta === 0) e = e.fase === 'dados' ? jugar([tirar('A', 1), tirar('B', 1), tirar('C', 1)], e) : pasa(e)
    expect(e).toMatchObject({ fase: 'pregunta', pregunta: 1, ensayo: false })
  })
  it('desde la tele se puede dar a todos por listos', () => {
    const practica = reducir(empezar([OBSERVA, TRIVIA]), { tipo: 'saltar', ahora: 0, semilla: 0.1 })
    const listos = pasa(practica)
    expect(listos.fase).toBe('listos')
    expect(reducir(listos, { tipo: 'cerrar', ahora: 0, semilla: 0.2 })).toMatchObject({ fase: 'pregunta', ensayo: false })
  })
  it('el quiz no tiene reloj: se cierra cuando responden todos o desde la tele', () => {
    const e = con([TRIVIA, TRIVIA])
    expect(e.limite! - e.inicio!).toBe(SIN_PLAZO)
    const uno = reducir(e, voto('A', '2', 5 * 60 * 1000))
    expect(uno.fase).toBe('pregunta')
    expect(reducir(uno, { tipo: 'cerrar', ahora: 0, semilla: 0.2 })).toMatchObject({ fase: 'revelacion', ganados: { A: 100 } })
    expect(reducir(con([MEMORIA, TRIVIA]), { tipo: 'cerrar', ahora: 0, semilla: 0.2 }).fase).toBe('pregunta')
  })
  it('nada se puede responder mientras los presentadores hablan', () => {
    const dura = (voz: string) => (voz === 'ronda-1' ? 6000 : voz === 'reglas-1' ? 4000 : 0)
    const reglas = empezar([OBSERVA, TRIVIA], dura)
    expect(reglas.limite).toBeGreaterThan(4000)
    const e = reducirCon({ ...reglas, ensayados: TIPOS }, { tipo: 'saltar', ahora: 0, semilla: 0.1 }, programa, dura)
    expect(e.inicio).toBeGreaterThan(6000)
    expect(reducir(e, voto('A', String(e.objetivo), 3000))).toBe(e)
    expect(reducir(e, voto('A', String(e.objetivo), e.inicio!)).votos.A).toBeDefined()
  })
})

describe('partida entera', () => {
  it('con el programa real siempre termina y nadie se sale del tablero', async () => {
    const { PROGRAMA } = await import('./preguntas')
    programa = PROGRAMA
    for (let n = 1; n <= 30; n++) {
      let e = reducir(sala, { tipo: 'empezar', ahora: 0, semilla: n / 31 })
      let vueltas = 0
      while (e.fase !== 'fin' && vueltas++ < 300) {
        const semilla = (n * 7 + vueltas) / 997
        e = e.fase === 'listos' ? reducir(e, { tipo: 'cerrar', ahora: 0, semilla }) : reducir(e, { tipo: 'tiempo', ahora: e.limite!, semilla })
      }
      expect(e.fase).toBe('fin')
      for (const c of Object.values(e.posiciones)) expect(c >= 0 && c <= META).toBe(true)
    }
  })
})

describe('modo minijuegos', () => {
  const probar = (ronda: number, ensayo: boolean): Accion => ({ tipo: 'probar', ronda, ensayo, ahora: 0, semilla: 0.3 })

  it('abre un juego suelto de verdad y al acabar vuelve al menú, sin dados', () => {
    programa = [TRIVIA, MEMORIA]
    let e = reducir(sala, probar(0, false))
    expect(e).toMatchObject({ fase: 'pregunta', pregunta: 0, ensayo: false, taller: true })
    e = jugar([voto('A', '2'), voto('B', '0'), voto('C', '2')], e)
    expect(e.fase).toBe('revelacion')
    expect(e.ganados.A).toBeGreaterThan(0)
    e = pasa(e)
    expect(e).toMatchObject({ fase: 'sala', taller: true, limite: null })
    expect(e.jugadores.map((j) => [j.codigo, j.puntos])).toEqual([['A', 0], ['B', 0], ['C', 0]])
  })

  it('con práctica: ensayo, «¿listos?» y luego la de verdad', () => {
    programa = [TRIVIA, MEMORIA]
    let e = reducir(sala, probar(0, true))
    expect(e).toMatchObject({ fase: 'pregunta', ensayo: true })
    e = jugar([voto('A', '0'), voto('B', '0'), voto('C', '0')], e)
    expect(e.fase).toBe('listos')
    e = jugar([voto('A', 'listo'), voto('B', 'listo'), voto('C', 'listo')], e)
    expect(e).toMatchObject({ fase: 'pregunta', ensayo: false, taller: true })
  })

  it('vale con un solo jugador y sin haber elegido personaje', () => {
    programa = [TRIVIA]
    const solo = reducir(INICIAL, { tipo: 'llegada', invitado: { codigo: 'A', nombre: 'A' } })
    const e = reducir(solo, probar(0, false))
    expect(e.fase).toBe('pregunta')
    expect(e.jugadores[0].avatar).toBe(1)
  })

  it('«menú» corta el juego en curso; fuera del modo no hace nada', () => {
    programa = [TRIVIA]
    expect(reducir(reducir(sala, probar(0, false)), { tipo: 'menu' })).toMatchObject({ fase: 'sala', taller: true })
    expect(reducir(sala, { tipo: 'menu' })).toBe(sala)
    expect(reducir(sala, probar(7, false))).toBe(sala)
  })

  it('empezar la partida normal sale del modo', () => {
    programa = [TRIVIA, TRIVIA]
    const menu = reducir(reducir(sala, probar(0, false)), { tipo: 'menu' })
    expect(reducir(menu, { tipo: 'empezar', ahora: 0, semilla: 0.3 })).toMatchObject({ fase: 'reglas', taller: false })
  })
})

describe('cuenta regresiva', () => {
  const CON: Prueba = { ...TRIVIA, sorpresa: { tipo: 'cuenta', segundos: 10 } }
  /** Lleva la partida hasta la sorpresa de la primera ronda */
  const hastaSorpresa = () => {
    programa = [CON, TRIVIA]
    let e = reducirCon({ ...sala, ensayados: TIPOS }, { tipo: 'probar', ronda: 0, ensayo: false, ahora: 0, semilla: 0.3 }, programa)
    e = { ...e, taller: false }
    e = jugar([voto('A', '2'), voto('B', '2'), voto('C', '2')], e)
    e = pasa(e)
    e = jugar([tirar('A', 1), tirar('B', 1), tirar('C', 1)], e)
    return pasa(e)
  }

  it('gana quien toca más cerca del cero; quien no toca retrocede', () => {
    let e = hastaSorpresa()
    expect(e.fase).toBe('sorpresa')
    const cero = e.inicio! + 10000
    expect(e.limite).toBe(cero + 4000)
    e = jugar([voto('A', 'ya', cero - 300), voto('B', 'ya', cero + 1200)], e)
    expect(e.votos).toEqual({ A: '-300', B: '1200' })
    e = pasa(e)
    expect(e.fase).toBe('camino')
    expect(e.ganados).toEqual({ A: 2, C: -1 })
  })

  it('se cierra en cuanto tocan todos y no vale tocar antes de que arranque', () => {
    let e = hastaSorpresa()
    expect(reducir(e, voto('A', 'ya', e.inicio! - 2000))).toBe(e)
    e = jugar([voto('A', 'ya', e.inicio! + 9000), voto('B', 'ya', e.inicio! + 9000), voto('C', 'ya', e.inicio! + 15000)], e)
    expect(e.fase).toBe('camino')
    expect(e.ganados).toEqual({ A: 2, B: 2 })
  })
})

describe('personaje asignado', () => {
  it('quien llega con personaje en la lista no tiene que elegirlo', () => {
    const e = reducir(INICIAL, { tipo: 'llegada', invitado: { codigo: 'A', nombre: 'A', avatar: 5 } })
    expect(e.jugadores[0]).toEqual({ codigo: 'A', nombre: 'A', avatar: 5, puntos: 0 })
  })
})

describe('ojo de águila', () => {
  it('tiene 49 casillas distintas (25 en la práctica) y la de verdad no repite el emoji quieto de la práctica', () => {
    programa = [OBSERVA]
    for (const semilla of [0.1, 0.37, 0.52, 0.8, 0.93]) {
      let e = reducir(sala, { tipo: 'probar', ronda: 0, ensayo: true, ahora: 0, semilla })
      expect(new Set(e.rejilla).size).toBe(e.ensayo ? 25 : 49)
      const quieto = e.rejilla[e.objetivo]
      e = jugar([voto('A', '0', e.inicio!), voto('B', '0', e.inicio!), voto('C', '0', e.inicio!)], e)
      e = reducir(e, { tipo: 'cerrar', ahora: 0, semilla })
      expect(e).toMatchObject({ fase: 'pregunta', ensayo: false })
      expect(e.rejilla).not.toContain(quieto)
    }
  })
})

describe('empujones en el camino', () => {
  it('si Juanito deja a alguien en un rodadero o una escalera, también lo recorre', () => {
    const [arriba, abajo] = Object.entries(RODADEROS).map(([a, b]) => [Number(a), b])[0]
    expect(empujar('A', arriba + 3, -3, 'villano')).toEqual([
      { codigo: 'A', de: arriba + 3, a: arriba, por: 'villano' },
      { codigo: 'A', de: arriba, a: abajo, por: 'rodadero' },
    ])
    const [pie, cima] = Object.entries(ESCALERAS).map(([a, b]) => [Number(a), b])[0]
    expect(empujar('A', pie - 3, 3, 'villano').at(-1)).toEqual({ codigo: 'A', de: pie, a: cima, por: 'escalera' })
  })
})

describe('decide Nina', () => {
  const CON: Prueba = { ...TRIVIA, sorpresa: { tipo: 'elige', texto: '¿Quién va mejor vestido?', casillas: 3 } }
  const hastaSorpresa = () => {
    programa = [CON, TRIVIA]
    let e = reducirCon({ ...sala, ensayados: TIPOS }, { tipo: 'probar', ronda: 0, ensayo: false, ahora: 0, semilla: 0.3 }, programa)
    e = jugar([voto('A', '2'), voto('B', '2'), voto('C', '2')], { ...e, taller: false })
    e = jugar([tirar('A', 1), tirar('B', 1), tirar('C', 1)], pasa(e))
    return pasa(e)
  }

  it('espera a que se toque una ficha en la tele; los celulares no votan', () => {
    const e = hastaSorpresa()
    expect(e.fase).toBe('sorpresa')
    expect(e.limite! - e.inicio!).toBe(SIN_PLAZO)
    expect(reducir(e, voto('A', 'B', e.inicio!))).toBe(e)
    const antes = e.posiciones.B ?? 0
    const fin = reducir(e, { tipo: 'elegir', codigo: 'B', ahora: e.inicio! })
    expect(fin).toMatchObject({ fase: 'camino', ganados: { B: 3 } })
    expect(fin.movimientos[0]).toMatchObject({ codigo: 'B', de: antes, a: antes + 3, por: 'aguinaldo' })
  })

  it('quien Nina manda a pavonearse juega el minijuego siguiente pero no tira el dado, y solo esa ronda', () => {
    programa = [{ ...TRIVIA, sorpresa: { tipo: 'elige', texto: '¿?', casillas: 0, pausa: true } }, TRIVIA, TRIVIA]
    const responden = (x: ReturnType<typeof reducir>) => pasa(jugar(['A', 'B', 'C'].map((c) => voto(c, '2', x.inicio!)), x))
    let e = jugar([voto('A', '2'), voto('B', '2'), voto('C', '2')], reducirCon({ ...sala, ensayados: TIPOS }, { tipo: 'probar', ronda: 0, ensayo: false, ahora: 0, semilla: 0.3 }, programa))
    e = pasa(jugar([tirar('A', 1), tirar('B', 1), tirar('C', 1)], pasa({ ...e, taller: false })))
    e = reducir(e, { tipo: 'elegir', codigo: 'B', ahora: e.inicio! })
    expect(e).toMatchObject({ fase: 'camino', pausa: ['B'], movimientos: [] })
    e = responden(pasa(e))
    expect(e).toMatchObject({ fase: 'dados', dados: { B: 0 } })
    const antes = e.posiciones.B
    expect(reducir(e, tirar('B', 1))).toBe(e)
    // Con los otros dos basta
    e = jugar([tirar('A', 1), tirar('C', 1)], e)
    expect(e).toMatchObject({ fase: 'camino', pausa: [] })
    expect(e.posiciones.B).toBe(antes)
    expect(e.movimientos.some((m) => m.codigo === 'B')).toBe(false)
    e = responden(pasa(e))
    expect(e.dados).toEqual({})
  })

  it('también puede no elegir a nadie', () => {
    const e = hastaSorpresa()
    expect(reducir(e, { tipo: 'elegir', ahora: e.inicio! })).toMatchObject({ fase: 'camino', ganados: {}, movimientos: [] })
    expect(reducir(e, { tipo: 'elegir', codigo: 'Z', ahora: e.inicio! })).toBe(e)
  })
})

describe('batalla final contra Juanito', () => {
  const P = (correcta: number): Trivia => ({ tipo: 'trivia', texto: 'x?', opciones: ['a', 'b', 'c', 'd'], correcta })
  /** Termina la carrera (una sola ronda) y devuelve el estado al acabar el camino */
  const trasLaCarrera = (preguntas: Trivia[]) => {
    programa = [TRIVIA]
    batalla = preguntas
    let e = reducir({ ...sala, ensayados: TIPOS }, { tipo: 'probar', ronda: 0, ensayo: false, ahora: 0, semilla: 0.3 })
    e = jugar([voto('A', '2'), voto('B', '2'), voto('C', '2')], { ...e, taller: false })
    e = jugar([tirar('A', 1), tirar('B', 1), tirar('C', 1)], pasa(e))
    return pasa(e)
  }

  it('sin preguntas de batalla la partida acaba como siempre', () => {
    expect(trasLaCarrera([]).fase).toBe('fin')
    batalla = []
  })

  it('cada acierto es un golpe; al cerrar la pregunta se descuenta la vida y se pasa a la siguiente', () => {
    let e = trasLaCarrera([P(1), P(2), P(0)])
    expect(e).toMatchObject({ fase: 'batalla', asalto: 0, golpes: null, vida: vidaDeJuanito(3, 3), vidaMax: 5 })
    expect([...e.orden].sort()).toEqual([0, 1, 2, 3])
    e = jugar([voto('A', '1', e.inicio!), voto('B', '3', e.inicio!)], e)
    expect(e.golpes).toBeNull()
    e = reducir(e, voto('C', '1', e.inicio!))
    expect(e).toMatchObject({ golpes: ['A', 'C'], vida: 3, toques: { A: 1, C: 1 } })
    expect(reducir(e, voto('B', '1', e.inicio!))).toBe(e)
    e = pasa(e)
    expect(e).toMatchObject({ fase: 'batalla', asalto: 1, golpes: null, votos: {} })
    batalla = []
  })

  it('se acaba cuando Juanito se queda sin vida o no quedan preguntas, y la tele puede cerrar sin esperar', () => {
    let e = trasLaCarrera([P(0), P(0)])
    expect(e.vidaMax).toBe(3)
    e = jugar([voto('A', '0', e.inicio!), voto('B', '0', e.inicio!), voto('C', '0', e.inicio!)], e)
    expect(e.vida).toBe(0)
    expect(pasa(e).fase).toBe('fin')

    e = trasLaCarrera([P(0), P(0)])
    e = reducir(reducir(e, voto('A', '1', e.inicio!)), { tipo: 'cerrar', ahora: e.inicio!, semilla: 0.2 })
    expect(e).toMatchObject({ golpes: [], vida: 3 })
    e = pasa(e)
    e = pasa(reducir(e, { tipo: 'cerrar', ahora: e.inicio!, semilla: 0.2 }))
    expect(e).toMatchObject({ fase: 'fin', vida: 3 })
    expect(reducir(e, { tipo: 'podio' }).podio).toBe(true)
    batalla = []
  })
})

describe('quiz barajado', () => {
  it('las opciones salen en otro orden pero el voto sigue siendo el índice original', () => {
    programa = [TRIVIA]
    const ordenes = new Set<string>()
    for (const semilla of [0.11, 0.35, 0.58, 0.77, 0.93]) {
      const e = reducir({ ...sala, ensayados: TIPOS }, { tipo: 'probar', ronda: 0, ensayo: false, ahora: 0, semilla })
      expect([...e.orden].sort()).toEqual([0, 1, 2, 3])
      ordenes.add(e.orden.join(''))
      expect(pasa(jugar([voto('A', '2'), voto('B', '0'), voto('C', '1')], e)).fase).not.toBe('pregunta')
    }
    expect(ordenes.size).toBeGreaterThan(1)
  })
})

describe('modo ensayo', () => {
  const P = (correcta: number): Trivia => ({ tipo: 'trivia', texto: 'x?', opciones: ['a', 'b', 'c', 'd'], correcta })

  it('con `solo` la partida empieza con un único jugador; sin él hacen falta dos', () => {
    programa = [TRIVIA, TRIVIA]
    const uno = reducir(INICIAL, { tipo: 'llegada', invitado: { codigo: 'A', nombre: 'A', avatar: 1 } })
    expect(reducir(uno, { tipo: 'empezar', ahora: 0, semilla: 0.3 })).toBe(uno)
    expect(reducir(uno, { tipo: 'empezar', ahora: 0, semilla: 0.3, solo: true }).fase).toBe('reglas')
  })

  it('los atajos llevan a la batalla o al final desde cualquier momento de la partida', () => {
    programa = [TRIVIA, TRIVIA]
    batalla = [P(0), P(1)]
    const enJuego = reducir(sala, { tipo: 'empezar', ahora: 0, semilla: 0.3 })
    const b = reducir(enJuego, { tipo: 'atajo', a: 'batalla', ahora: 0, semilla: 0.3 })
    expect(b).toMatchObject({ fase: 'batalla', asalto: 0, golpes: null })
    expect(reducir(b, { tipo: 'atajo', a: 'fin', ahora: 0, semilla: 0.3 }).fase).toBe('fin')
    expect(reducir(sala, { tipo: 'atajo', a: 'fin', ahora: 0, semilla: 0.3 })).toBe(sala)
    batalla = []
  })
})

describe('batalla de prueba', () => {
  it('se abre suelta desde el menú de minijuegos y al acabar vuelve a él', () => {
    batalla = [{ tipo: 'trivia', texto: 'x?', opciones: ['a', 'b', 'c', 'd'], correcta: 0 }]
    const solo = reducir(INICIAL, { tipo: 'llegada', invitado: { codigo: 'A', nombre: 'A' } })
    let e = reducir(solo, { tipo: 'probarBatalla', ahora: 0, semilla: 0.4 })
    expect(e).toMatchObject({ fase: 'batalla', taller: true, asalto: 0, vida: 3 })
    expect(e.jugadores[0].avatar).toBe(1)
    e = reducir(e, voto('A', '0', e.inicio!))
    expect(e.golpes).toEqual(['A'])
    expect(pasa(e)).toMatchObject({ fase: 'sala', taller: true })
    expect(reducir(reducir(solo, { tipo: 'probarBatalla', ahora: 0, semilla: 0.4 }), { tipo: 'menu' }).fase).toBe('sala')
    batalla = []
    expect(reducir(solo, { tipo: 'probarBatalla', ahora: 0, semilla: 0.4 })).toBe(solo)
  })
})

describe('sin reloj', () => {
  it('las prácticas de un solo intento no tienen tiempo; las de marcador, sí', () => {
    for (const [p, libre] of [[MEMORIA, true], [PPT, true], [OBSERVA, true], [{ tipo: 'pulso', texto: 'x', segundos: 10 } as Prueba, false]] as const) {
      programa = [p, TRIVIA]
      const e = reducir(reducir(sala, { tipo: 'empezar', ahora: 0, semilla: 0.42 }), { tipo: 'saltar', ahora: 0, semilla: 0.1 })
      expect(e.ensayo).toBe(true)
      expect(e.limite! - e.inicio! >= SIN_PLAZO, p.tipo).toBe(libre)
    }
  })

  it('ojo de águila de verdad tampoco tiene reloj: se cierra cuando responden todos', () => {
    let e = con([OBSERVA, TRIVIA])
    expect(e.limite! - e.inicio!).toBe(SIN_PLAZO)
    e = jugar([voto('A', String(e.objetivo), e.inicio!), voto('B', '0', e.inicio!)], e)
    expect(e.fase).toBe('pregunta')
    expect(reducir(e, voto('C', '1', e.inicio!)).fase).toBe('revelacion')
  })

  it('los dados esperan a todos, y desde la tele se puede tirar por quien falta', () => {
    let e = con([TRIVIA, TRIVIA])
    e = pasa(jugar([voto('A', '2'), voto('B', '2'), voto('C', '2')], e))
    expect(e.fase).toBe('dados')
    expect(e.limite! - e.inicio!).toBe(SIN_PLAZO)
    e = reducir(e, tirar('A', 3))
    expect(e.fase).toBe('dados')
    e = reducir(e, { tipo: 'cerrar', ahora: 0, semilla: 0.4 })
    expect(e.fase).toBe('camino')
    expect(e.dados.A).toBe(3)
    expect(Object.keys(e.dados).sort()).toEqual(['A', 'B', 'C'])
  })
})

describe('auditoría', () => {
  it('si quien faltaba por dar el listo se desconecta, la ronda de verdad arranca sola', () => {
    programa = [TRIVIA, TRIVIA]
    let e = reducir(reducir(sala, { tipo: 'empezar', ahora: 0, semilla: 0.42 }), { tipo: 'saltar', ahora: 0, semilla: 0.1 })
    e = reducir(e, { tipo: 'cerrar', ahora: 0, semilla: 0.1 })
    e = jugar([voto('A', 'listo'), voto('B', 'listo')], e)
    expect(e.fase).toBe('listos')
    expect(reducir(e, { tipo: 'presencia', ausentes: ['C'], ahora: 0, semilla: 0.3 })).toMatchObject({ fase: 'pregunta', ensayo: false, ausentes: ['C'] })
    // Si se van todos, no arranca sola
    expect(reducir(e, { tipo: 'presencia', ausentes: ['A', 'B', 'C'], ahora: 0, semilla: 0.3 }).fase).toBe('listos')
  })

  it('en un empate de casilla, quien encabeza la clasificación es también quien sale en la escena del regalo', () => {
    const base = con([TRIVIA, TRIVIA])
    const e = { ...base, posiciones: { A: 57, B: 57, C: 3 }, jugadores: base.jugadores.map((j) => ({ ...j, puntos: j.codigo === 'B' ? 300 : 10 })) }
    expect(ganadores(e).map((j) => j.codigo)).toEqual(['B'])
    // Iguales en todo: comparten la victoria
    expect(ganadores({ ...base, posiciones: { A: 57, B: 57, C: 3 } })).toHaveLength(2)
    expect(ganadores(e)[0].codigo).toBe(clasificacion(e)[0].codigo)
  })
})

describe('carrera abierta hasta el final', () => {
  it('nadie entra en la plaza antes de la última ronda', () => {
    const e = jugar([tirar('A', 6), tirar('B', 1), tirar('C', 1)], { ...hastaDados(con([TRIVIA, TRIVIA])), posiciones: { A: META - 3, B: 1, C: 1 } })
    expect(e.posiciones.A).toBe(META - 1)
    expect(e.tras).not.toBe('fin')
  })
  it('empuja a los de atrás, nunca a quien va de primero ni en la primera ronda', () => {
    const base = con([TRIVIA, TRIVIA])
    expect(empujeDe({ ...base, posiciones: { A: 20, B: 10, C: 4 } })).toEqual({ C: 2 })
    expect(empujeDe({ ...base, posiciones: { A: 9, B: 9, C: 9 } })).toEqual({})
    expect(hastaDados(base).empuje).toEqual({})
  })
  it('si llegan juntos, gana quien más golpeó a Juanito', () => {
    const base = con([TRIVIA])
    const e = { ...base, fase: 'fin' as const, posiciones: { A: META, B: META, C: 3 }, toques: { A: 2, B: 5, C: 9 } }
    expect(ganadores(e).map((j) => j.codigo)).toEqual(['B'])
  })
  it('las rondas marcadas sin práctica empiezan en serio', () => {
    programa = [{ ...TRIVIA, sinPractica: true } as Prueba]
    expect(reducirCon({ ...sala, fase: 'reglas' }, { tipo: 'saltar', ahora: 0, semilla: 0.4 }, programa).ensayo).toBe(false)
    expect(reducirCon(sala, { tipo: 'probar', ronda: 0, ensayo: true, ahora: 0, semilla: 0.4 }, programa).ensayo).toBe(true)
  })
  it('al final cada uno tiene un premio distinto', () => {
    const e = { ...con([TRIVIA]), fase: 'fin' as const, toques: { A: 3 }, mejores: { pulso: ['A', 'B'] } }
    const p = premiosDe(e)
    expect(new Set(Object.values(p).map((x) => x.nombre)).size).toBe(3)
    expect([p.B.emoji, p.A.emoji]).toEqual(['⚡', '💥'])
  })
})

describe('respuesta de la práctica', () => {
  it('quiz, a ojo, ojo de águila y memoria la enseñan; duelos y marcadores no tienen', () => {
    for (const [p, hay] of [[TRIVIA, true], [MEMORIA, true], [OBSERVA, true], [PPT, false], [{ tipo: 'pulso', texto: 'x' } as Prueba, false]] as const) {
      programa = [p]
      const e = reducir(sala, { tipo: 'probar', ronda: 0, ensayo: true, ahora: 0, semilla: 0.4 })
      expect(respuestaDe(e, programa) !== null, p.tipo).toBe(hay)
    }
  })
})
