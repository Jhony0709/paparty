import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const leer = (ruta: string) => JSON.parse(readFileSync(new URL(`../../data/${ruta}`, import.meta.url), 'utf8'))
const EDICIONES = ['', '.fr']
const TIPOS = ['trivia', 'memoria', 'observa', 'ppt', 'estima', 'pulso', 'agita', 'sopla', 'equilibrio', 'cara']

describe('contenido de las dos ediciones', () => {
  it('cada ronda está bien formada', () => {
    for (const s of EDICIONES) {
      for (const [i, p] of leer(`preguntas${s}.json`).entries()) {
        const donde = `preguntas${s}.json, ronda ${i + 1}`
        expect(TIPOS, donde).toContain(p.tipo)
        expect(p.texto?.length, donde).toBeGreaterThan(3)
        if (p.tipo === 'trivia') {
          expect(p.opciones.length, donde).toBeGreaterThanOrEqual(2)
          expect(p.opciones.length, donde).toBeLessThanOrEqual(4)
          expect(p.correcta >= 0 && p.correcta < p.opciones.length, donde).toBe(true)
          expect(new Set(p.opciones).size, donde).toBe(p.opciones.length)
        }
        if (p.tipo === 'estima') expect(p.min < p.max && p.correcta >= p.min && p.correcta <= p.max, donde).toBe(true)
        if (p.tipo === 'memoria') expect(p.pasos >= 2 && p.pasos <= 8, donde).toBe(true)
        if (p.tipo === 'cara') expect(p.caras >= 1 && p.caras <= 6, donde).toBe(true)
        if (p.sorpresa) expect(['villano-atras', 'villano-adelante', 'reflejo', 'zancadilla', 'sino', 'cuenta', 'elige'], donde).toContain(p.sorpresa.tipo)
        if (p.sorpresa?.tipo === 'sino') expect(p.sorpresa.texto?.length, donde).toBeGreaterThan(3)
      }
    }
  })

  it('la edición francesa tiene las mismas frases y plantillas que la colombiana (las rondas pueden ser distintas)', () => {
    expect(Object.keys(leer('voces.fr.json')).sort()).toEqual(Object.keys(leer('voces.json')).sort())
    expect(Object.keys(leer('voces-invitado.fr.json')).sort()).toEqual(Object.keys(leer('voces-invitado.json')).sort())
  })

  it('las preguntas de la batalla final están completas y sus fotos existen', () => {
    for (const s of EDICIONES) {
      for (const [i, p] of leer(`batalla${s}.json`).entries()) {
        const donde = `batalla${s}.json, pregunta ${i + 1}`
        expect(p.tipo, donde).toBe('trivia')
        expect(p.texto?.length, donde).toBeGreaterThan(3)
        expect(p.opciones.length, donde).toBe(4)
        expect(new Set(p.opciones).size, donde).toBe(4)
        expect(p.correcta >= 0 && p.correcta < 4, donde).toBe(true)
        if (p.fotos) expect(p.fotos.length, donde).toBe(4)
        for (const foto of [...(p.fotos ?? []), ...(p.imagen ? [p.imagen] : [])]) expect(existsSync(new URL(`../../public${foto}`, import.meta.url)), `${donde}: ${foto}`).toBe(true)
      }
    }
  })

  it('toda frase tiene su tono, y todo juego su explicación de práctica y su entrada de ronda', () => {
    for (const s of EDICIONES) {
      const voces = leer(`voces${s}.json`)
      const tono = leer(`voces-tono${s}.json`)
      for (const clave of Object.keys(voces)) expect(typeof tono[clave], `tono de ${clave} en voces-tono${s}.json`).toBe('string')
      expect(tono.llegada.length).toBeGreaterThan(0)
      expect(typeof tono.ronda.ultima).toBe('string')
      for (const { tipo } of leer(`preguntas${s}.json`)) {
        expect(voces[`ensayo-${tipo}`], `ensayo-${tipo} en voces${s}.json`).toBeTruthy()
        const entradas = [].concat(tono.ronda[tipo] ?? [])
        expect(entradas.length, `ronda.${tipo} en voces-tono${s}.json`).toBeGreaterThan(0)
        // Solo las preguntas llevan su texto dentro de la entrada
        for (const e of entradas as string[]) expect(e.includes('{texto}'), `ronda.${tipo}${s}`).toBe(tipo === 'trivia' || tipo === 'estima')
      }
      for (const [, frase] of Object.entries(leer(`voces-invitado${s}.json`)) as [string, { texto: string; tono: string }][]) {
        expect(frase.texto).toContain('{nombre}')
        expect(frase.tono).toContain('{nombre}')
      }
    }
  })

  it('quien habla cada frase existe en el reparto', () => {
    const reparto = leer('reparto.json')
    const voces = Object.keys(leer('voces.json'))
    for (const [host, { dice }] of Object.entries(reparto) as [string, { dice: string[] }][]) {
      for (const clave of dice.filter((c) => !['ronda', 'mejor', 'mejor2'].includes(c))) {
        expect(voces.some((v) => v === clave || v.startsWith(`${clave}-`)), `${host} dice «${clave}», que no existe`).toBe(true)
      }
    }
  })
})
