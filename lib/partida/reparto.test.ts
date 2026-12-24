import { describe, expect, it } from 'vitest'
import { quienDice } from './reparto'

describe('reparto', () => {
  it('ella lleva los minijuegos, él el camino y el principal todo lo demás', () => {
    expect(quienDice('ronda-3')).toBe('ella')
    expect(quienDice('mejor-tio-beto')).toBe('ella')
    expect(quienDice('dados')).toBe('el')
    expect(quienDice('villano-atras')).toBe('el')
    expect(quienDice('mis-aguinaldos')).toBe('principal')
    expect(quienDice('bienvenida')).toBe('principal')
    expect(quienDice('gana-marta')).toBe('principal')
  })
})
