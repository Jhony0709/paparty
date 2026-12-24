import { describe, expect, it } from 'vitest'
import { alCaminar, alFinal, alLlegar, alRevelar, alSorprender, enDados, enEspera } from './guion'
import { INICIAL } from './motor'

const j = (codigo: string, nombre: string, avatar: number | null = 1) => ({ codigo, nombre, puntos: 0, avatar })
const con = (cambios: Partial<typeof INICIAL>) => ({ ...INICIAL, ...cambios })
const tres = [j('A', 'Ana'), j('B', 'Tío Beto'), j('C', 'Caro')]

describe('guion', () => {
  it('distingue al primero, al del medio y al que completa la lista', () => {
    expect(alLlegar(0, 'Ana', 3).voz).toBe('primero-ana')
    expect(alLlegar(1, 'Tío Beto', 3).voz).toBe('llega-tio-beto')
    expect(alLlegar(2, 'Caro', 3).voz).toBe('ultimo-caro')
  })
  it('en la espera habla de lo que falta', () => {
    expect(enEspera(con({ jugadores: [j('A', 'Ana', null)] }), 3, 0).voz).toBe('avatar-pendiente')
    expect(enEspera(con({ jugadores: tres.slice(0, 2) }), 3, 0).voz).toBe('falta-uno')
    expect(enEspera(con({ jugadores: tres }), 3, 0).voz).toBe('todos')
  })
  it('nombra a quien gana el minijuego, o avisa del empate', () => {
    expect(alRevelar(con({ jugadores: tres, ganados: { A: 50, B: 80 } }))).toMatchObject({ voz: 'mejor-tio-beto' })
    expect(alRevelar(con({ jugadores: tres, ganados: { A: 50, B: 50 } })).voz).toBe('empate-prueba')
    expect(alRevelar(con({ jugadores: tres })).voz).toBe('trivia-nadie')
  })
  it('anuncia la sorpresa de la ronda y al ganador de la carrera', () => {
    const programa = [{ tipo: 'observa' as const, texto: 'x', sorpresa: { tipo: 'zancadilla' as const } }]
    expect(alSorprender(con({ jugadores: tres }), programa).voz).toBe('zancadilla')
    expect(alFinal(con({ jugadores: tres, posiciones: { A: 20, C: 25 } })).voz).toBe('gana-caro')
    expect(alFinal(con({ jugadores: tres, posiciones: { A: 25, C: 25 } })).voz).toBe('gana-empate')
  })
  it('varía la llamada a los dados y a quien gana la prueba de una ronda a otra', () => {
    expect([0, 1, 2, 3].map((pregunta) => enDados(con({ pregunta })).voz)).toEqual(['dados-1', 'dados-2', 'dados-3', 'dados-1'])
    expect(alRevelar(con({ jugadores: tres, pregunta: 1, ganados: { B: 80 } })).voz).toBe('mejor2-tio-beto')
  })
  it('comenta la escalera o el rodadero en el momento del salto', () => {
    const dado = { codigo: 'A', de: 1, a: 5, por: 'dado' as const }
    expect(alCaminar(con({ movimientos: [dado] }))).toBeNull()
    const salto = alCaminar(con({ movimientos: [dado, { codigo: 'A', de: 5, a: 11, por: 'escalera' as const }] }))
    expect(salto?.frase.voz).toBe('atajo')
    expect(salto?.espera).toBeGreaterThan(1200)
    expect(alCaminar(con({ movimientos: [{ codigo: 'A', de: 14, a: 9, por: 'rodadero' as const }] }))?.frase.voz).toBe('rodadero')
  })
})
