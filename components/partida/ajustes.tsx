'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { activarAudio, ajustesAudio, type CanalAudio } from '@/lib/audio'
import { tr } from '@/lib/textos'

const CANALES: [CanalAudio, string][] = [
  ['musica', tr('Música')],
  ['sfx', tr('Efectos')],
  ['voz', tr('Voces')],
]

/** Engranaje de la tele: silenciar música, efectos o voces, y reiniciar la partida para todos */
export function Ajustes({ alReiniciar, alVaciar }: { alReiniciar: () => void; alVaciar: () => void }) {
  const [abierto, setAbierto] = useState(false)
  const [audio, setAudio] = useState({ musica: true, sfx: true, voz: true })
  const [confirmar, setConfirmar] = useState<'reiniciar' | 'vaciar' | null>(null)

  useEffect(() => setAudio(ajustesAudio()), [])
  useEffect(() => {
    if (!abierto) setConfirmar(null)
  }, [abierto])

  const cambiar = (canal: CanalAudio) => {
    activarAudio(canal, !audio[canal])
    setAudio(ajustesAudio())
  }
  const hacer = (que: 'reiniciar' | 'vaciar') => {
    if (confirmar !== que) return setConfirmar(que)
    ;(que === 'reiniciar' ? alReiniciar : alVaciar)()
    setAbierto(false)
  }
  const fila = 'flex w-full items-center justify-between gap-[2cqw] rounded-[0.8cqw] px-[1.2cqw] py-[0.6cqw] text-[1.7cqw] font-semibold'

  return (
    <div className="absolute bottom-[2%] left-[1.5%] z-10">
      <button
        aria-label={tr('Ajustes')}
        onClick={() => setAbierto(!abierto)}
        className="flex h-[3.6cqw] w-[3.6cqw] items-center justify-center rounded-full bg-noche/80 text-crema transition-transform active:scale-95"
      >
        <svg viewBox="0 0 24 24" className="h-[58%] w-[58%]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.9-2.9l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.9-2.9l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.9 2.9l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
      </button>

      <AnimatePresence>
        {abierto && (
          <motion.div
            initial={{ opacity: 0, y: '4%', scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="absolute bottom-[120%] left-0 flex w-[26cqw] origin-bottom-left flex-col gap-[0.5cqw] rounded-[1.4cqw] border-[0.3cqw] border-noche bg-crema p-[1cqw] text-noche shadow-xl"
          >
            <p className="px-[0.4cqw] font-titulo text-[1.9cqw]">{tr('Sonido')}</p>
            {CANALES.map(([canal, nombre]) => (
              <button key={canal} onClick={() => cambiar(canal)} aria-pressed={audio[canal]} className={`${fila} bg-noche/10`}>
                {nombre}
                <span className={`rounded-full px-[1cqw] py-[0.1cqw] text-[1.4cqw] ${audio[canal] ? 'bg-noche text-crema' : 'bg-acento text-crema'}`}>
                  {audio[canal] ? tr('Suena') : tr('Silencio')}
                </span>
              </button>
            ))}
            <p className="mt-[0.6cqw] px-[0.4cqw] font-titulo text-[1.9cqw]">{tr('Partida')}</p>
            <button onClick={() => hacer('reiniciar')} className={`${fila} ${confirmar === 'reiniciar' ? 'bg-acento text-crema' : 'bg-noche/10'}`}>
              {confirmar === 'reiniciar' ? tr('¿Seguro? Toca otra vez') : tr('Reiniciar partida')}
            </button>
            <button onClick={() => hacer('vaciar')} className={`${fila} ${confirmar === 'vaciar' ? 'bg-acento text-crema' : 'bg-noche/10'}`}>
              {confirmar === 'vaciar' ? tr('¿Seguro? Toca otra vez') : tr('Vaciar la sala')}
            </button>
            <p className="px-[0.4cqw] text-[1.15cqw] leading-tight opacity-70">
              {tr('Reiniciar deja a todos en la sala con cero puntos. Vaciar los saca: tendrán que elegir personaje de nuevo.')}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
