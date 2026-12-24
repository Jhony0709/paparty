'use client'

import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { FR } from '@/lib/edicion'
import type { Jugador } from '@/lib/sala/mensajes'

// La familia colombiana tiene ocho caras; la francesa, nueve
/** En la edición francesa, el personaje de la niña no es de ningún jugador: acompaña a Juanito en sus fechorías */
export const COMPLICE = 8
export const FICHAS = Array.from({ length: FR ? 9 : 8 }, (_, i) => i + 1).filter((n) => !FR || n !== COMPLICE)
export const rutaFicha = (n: number) => `/arte/fichas/${FR ? 'fr/' : ''}${n}.webp`
export const ENTRA = { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const }

/** La cara del personaje que eligió el jugador */
export function Ficha({ jugador, grande, talla }: { jugador: Jugador; grande?: boolean; talla?: string }) {
  const lado = talla ?? (grande ? 'h-[7cqw] w-[7cqw]' : 'h-[4.4cqw] w-[4.4cqw]')
  return (
    <div className={`ficha overflow-hidden bg-crema ${lado}`}>
      <img src={rutaFicha(jugador.avatar ?? 1)} alt="" className="h-full w-full object-cover" />
    </div>
  )
}

/** Reloj de la tele, refrescado varias veces por segundo mientras `activo` */
export function useAhora(activo = true, cada = 100) {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    if (!activo) return
    const id = setInterval(() => setAhora(Date.now()), cada)
    return () => clearInterval(id)
  }, [activo, cada])
  return ahora
}

/** Barra que se vacía entre `inicio` y `limite` */
export function Barra({ inicio, limite }: { inicio: number; limite: number }) {
  const ahora = Date.now()
  return (
    <div className="h-[1.2cqw] w-[60%] overflow-hidden rounded-full bg-crema/20">
      <motion.div
        key={limite}
        className="h-full origin-left rounded-full bg-oro"
        initial={{ scaleX: Math.min(1, Math.max(0, (limite - ahora) / (limite - inicio))) }}
        animate={{ scaleX: 0 }}
        transition={{ delay: Math.max(0, (inicio - ahora) / 1000), duration: Math.max(0, (limite - Math.max(ahora, inicio)) / 1000), ease: 'linear' }}
      />
    </div>
  )
}

/** Marco navideño para las fotos de las preguntas, la foto de quien gana y el vídeo del mensaje */
export function Marco({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`marco-navidad ${className}`}>
      <div className="marco-dentro h-full w-full">{children}</div>
    </div>
  )
}
