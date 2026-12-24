'use client'

import { useEffect, useState } from 'react'
import { nivelVoz } from '@/lib/audio'
import type { Pose } from '@/lib/partida/guion'

const MINIMO = 70 // ms que dura como poco cada posición, para que no vibre
const MAXIMO = 260 // ms abierta seguidos; en una vocal larga se cierra un instante
const conBoca = new Map<string, boolean>()

/** Boca de quien habla al ritmo de su voz: se abre en cada golpe de volumen (sílaba) y se cierra cuando baja */
export function useBoca(pose: Pose, carpeta = '/arte/presentador') {
  const base = `${carpeta}/${pose}`
  const [abierta, setAbierta] = useState(false)
  const [, repintar] = useState(0)

  useEffect(() => {
    if (conBoca.has(base)) return
    const prueba = new Image()
    prueba.onload = () => (conBoca.set(base, true), repintar((n) => n + 1))
    prueba.onerror = () => conBoca.set(base, false)
    prueba.src = `${base}-boca.webp`
  }, [base])

  useEffect(() => {
    let id = 0
    let pico = 0.05
    let media = 0
    let antes = 0
    let ahoraAbierta = false
    let cambio = 0
    const mirar = (t: number) => {
      const medido = nivelVoz()
      // Sin medidor (audio por HTML5): habla, pero la boca sigue un ritmo fijo
      const nivel = medido < 0 ? (Math.floor(t / 130) % 3 === 2 ? 0 : 1) : medido
      pico = Math.max(0.05, nivel, pico * 0.99)
      // Media de las últimas décimas: la boca se abre cuando el volumen la supera y se cierra cuando cae por debajo
      media += (nivel - media) * (1 - Math.exp(-(t - antes) / 160))
      antes = t
      const hace = t - cambio
      const suena = nivel > pico * 0.18
      const quiere = suena && (ahoraAbierta ? nivel > media * 0.9 && hace < MAXIMO : nivel > media * 1.05)
      if (quiere !== ahoraAbierta && hace >= MINIMO) {
        ahoraAbierta = quiere
        cambio = t
        setAbierta(quiere)
      }
      id = requestAnimationFrame(mirar)
    }
    id = requestAnimationFrame(mirar)
    return () => cancelAnimationFrame(id)
  }, [])

  const hay = conBoca.get(base) === true
  return { abierta: abierta && hay, cerrada: `${base}.webp`, boca: `${base}-boca.webp`, hay }
}
