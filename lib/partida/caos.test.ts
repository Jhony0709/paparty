import { describe, expect, it } from 'vitest'
import { Estado } from '../sala/mensajes'
import { INICIAL, pruebaActual, reducir, sinReloj, type Accion } from './motor'
import { esDeMarcador, PROGRAMA } from './preguntas'
import { META } from './tablero'

// Generador con semilla: cada partida caótica se puede repetir tal cual si falla
const azar = (semilla: number) => () => {
  semilla = (semilla * 1664525 + 1013904223) >>> 0
  return semilla / 2 ** 32
}

/** Lo que haría la tele sola: dejar pasar el tiempo y, donde no hay reloj, cerrar a mano */
function empujar(e: Estado, r: () => number): Estado {
  const semilla = r()
  if (e.fase === 'sala') return reducir(e, { tipo: 'empezar', ahora: 0, semilla })
  if (e.fase === 'listos' || (e.fase === 'pregunta' && sinReloj(pruebaActual(e)))) return reducir(e, { tipo: 'cerrar', ahora: e.inicio ?? 0, semilla })
  return reducir(e, { tipo: 'tiempo', ahora: e.limite ?? 0, semilla })
}

describe('partidas caóticas', () => {
  it('con jugadores que hacen cualquier cosa en cualquier momento, el estado sigue siendo válido y la partida siempre puede terminar', () => {
    for (let partida = 0; partida < 150; partida++) {
      const r = azar(partida + 1)
      const elige = <T,>(lista: T[]) => lista[Math.floor(r() * lista.length)]
      const codigos = Array.from({ length: 2 + Math.floor(r() * 7) }, (_, i) => `J${i}`)
      let e: Estado = INICIAL
      for (const c of codigos.slice(0, 2 + Math.floor(r() * (codigos.length - 1)))) e = reducir(e, { tipo: 'llegada', invitado: { codigo: c, nombre: c } })

      for (let paso = 0; paso < 900 && e.fase !== 'fin'; paso++) {
        const codigo = elige([...codigos, 'INTRUSO'])
        const ahora = (e.inicio ?? 0) + Math.floor(r() * 30000) - 2000
        const a = pruebaActual({ ...e, pregunta: Math.min(e.pregunta, PROGRAMA.length - 1) })
        const respuesta = elige(['0', '1', '2', '3', '15', '99', 'listo', 'ya', 'antes', 'si', 'no', 'ni', 'piedra', 'papel', 'tijera', elige(codigos), e.secuencia.join(''), String(e.objetivo), '', 'basura', a.tipo === 'estima' ? String(a.correcta) : '7'])
        const acciones: Accion[] = [
          { tipo: 'votar', codigo, a: respuesta, ahora, semilla: r() },
          { tipo: 'votar', codigo, a: respuesta, ahora, semilla: r() },
          { tipo: 'toques', codigo, n: Math.floor(r() * 400), ahora },
          { tipo: 'tirar', codigo, valor: 1 + Math.floor(r() * 6), ahora, semilla: r() },
          { tipo: 'llegada', invitado: { codigo, nombre: codigo } },
          { tipo: 'avatar', codigo, avatar: 1 + Math.floor(r() * 8) },
          { tipo: 'presencia', ausentes: codigos.filter(() => r() < 0.15), ahora, semilla: r() },
          { tipo: 'cerrar', ahora, semilla: r() },
          { tipo: 'saltar', ahora, semilla: r() },
        ]
        // De vez en cuando pasa el tiempo; el resto, un jugador (o un intruso) hace algo
        e = r() < 0.3 ? empujar(e, r) : reducir(e, elige(acciones))

        expect(Estado.safeParse(e).success, `partida ${partida}, paso ${paso}`).toBe(true)
        for (const j of e.jugadores) {
          const casilla = e.posiciones[j.codigo] ?? 0
          expect(casilla >= 0 && casilla <= META && Number.isInteger(casilla), `casilla de ${j.codigo} en partida ${partida}`).toBe(true)
          expect(Number.isFinite(j.puntos) && j.puntos >= 0).toBe(true)
        }
        // Nadie que no esté en la partida deja rastro en ella
        const dentro = new Set(e.jugadores.map((j) => j.codigo))
        for (const c of [...Object.keys(e.votos), ...Object.keys(e.toques), ...Object.keys(e.dados), ...Object.keys(e.posiciones)]) expect(dentro.has(c), `${c} sin estar en la partida ${partida}`).toBe(true)
        if (e.fase === 'pregunta' && esDeMarcador(pruebaActual(e))) for (const n of Object.values(e.toques)) expect(n).toBeLessThan(1000)
      }

      // Pase lo que pase antes, dejando correr el reloj la partida llega al final
      for (let paso = 0; paso < 400 && e.fase !== 'fin'; paso++) e = empujar(e, r)
      expect(e.fase, `partida ${partida} no termina`).toBe('fin')
    }
    // 150 partidas enteras, batalla incluida: en un computador lento pasan de los 5 s por defecto
  }, 30000)
})
