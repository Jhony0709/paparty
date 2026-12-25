'use client'

import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { sfx } from '@/lib/audio'
import { PROGRAMA } from '@/lib/partida/preguntas'
import type { Estado } from '@/lib/sala/mensajes'
import { COMPLICE, Ficha, Marco, rutaFicha, useAhora } from './piezas'

type Escena = 'piensa' | 'embiste' | 'sopla' | 'pasarela'
const clip = (escena: Escena) => `/video/fr/nina-${escena}.mp4`

/** Qué clips de Nina existen: los que falten se sustituyen por la escena de marionetas */
function useClips() {
  const [hay, setHay] = useState<Partial<Record<Escena, boolean>>>({})
  useEffect(() => {
    for (const escena of ['piensa', 'embiste', 'sopla', 'pasarela'] as const)
      fetch(clip(escena), { method: 'HEAD' })
        .then((r) => r.ok && (r.headers.get('content-type') ?? '').startsWith('video') && setHay((h) => ({ ...h, [escena]: true })))
        .catch(() => {})
  }, [])
  return hay
}

const Nina = ({ className = '' }: { className?: string }) => (
  <img src={rutaFicha(COMPLICE)} alt="" className={`rounded-full border-[0.4cqw] border-crema bg-crema object-cover ${className}`} />
)

/** El teatrillo de Nina, bajo el cartel: mientras decide, piensa con Juanito al lado; cuando señala, se ve lo que pasa */
export function EscenaNina({ e, mudo }: { e: Estado; mudo?: boolean }) {
  const hay = useClips()
  const ahora = useAhora(true, 150)
  const s = PROGRAMA[e.pregunta].sorpresa
  const elegido = e.jugadores.find((j) => j.codigo === Object.keys(e.votos)[0])
  const resuelta = e.fase === 'camino'
  const escena: Escena | null = s?.tipo !== 'elige' ? null : !resuelta ? 'piensa' : !elegido ? null : s.pausa ? 'pasarela' : (s.juanito ?? (s.casillas < 0 ? 'sopla' : 'embiste'))
  useEffect(() => {
    if (mudo || !escena || escena === 'piensa') return
    const id = setTimeout(() => sfx(escena === 'embiste' ? 'golpe' : escena === 'sopla' ? 'rodadero' : 'acierto'), escena === 'embiste' ? 1450 : 900)
    return () => clearTimeout(id)
  }, [escena, mudo])
  // Antes de que la ficha se mueva hay que dejar ver el tablero
  if (!escena || (resuelta && ahora > (e.inicio ?? 0) + 300)) return null
  return (
    <motion.div
      key={escena}
      className="absolute left-[29%] top-[50%] w-[42cqw]"
      initial={{ opacity: 0, y: '30%', scale: 0.85 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', bounce: 0.4, duration: 0.7 }}
    >
      <Marco>
        <div className="relative aspect-video w-full overflow-hidden bg-noche">
          {hay[escena] ? (
            <video src={clip(escena)} autoPlay muted playsInline loop={escena === 'piensa'} preload="auto" className="h-full w-full object-cover" />
          ) : (
            <>
              <img src="/arte/intro/escenario.webp" alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
              <Teatro escena={escena} elegido={elegido} />
            </>
          )}
          {/* Los clips no saben a quién le tocó: su ficha va siempre encima */}
          {hay[escena] && elegido && (
            <div className="absolute bottom-[4%] right-[3%] flex flex-col items-center">
              <Ficha jugador={elegido} talla="h-[6cqw] w-[6cqw]" />
              <span className="rounded-full bg-noche/85 px-[0.8cqw] text-[1.3cqw] font-semibold text-crema">{elegido.nombre}</span>
            </div>
          )}
        </div>
      </Marco>
    </motion.div>
  )
}

function Teatro({ escena, elegido }: { escena: Escena; elegido?: Estado['jugadores'][number] }) {
  if (escena === 'piensa')
    return (
      <>
        <motion.img src="/arte/juanito/reposo.webp" alt="" className="absolute bottom-[-6%] left-[14%] h-[88%]" animate={{ rotate: [-3, 3, -3], y: ['0%', '-3%', '0%'] }} transition={{ duration: 1.6, repeat: Infinity }} />
        <motion.div className="absolute bottom-[10%] right-[18%]" animate={{ rotate: [-7, 7, -7], y: ['0%', '-8%', '0%'] }} transition={{ duration: 1.1, repeat: Infinity }}>
          <Nina className="h-[13cqw] w-[13cqw]" />
        </motion.div>
        {['🤔', '👀', '😏'].map((emoji, i) => (
          <motion.span key={emoji} className="absolute right-[12%] top-[8%] text-[4cqw]" animate={{ opacity: [0, 1, 1, 0], scale: [0.4, 1.2, 1, 0.6], y: ['40%', '0%', '0%', '-40%'] }} transition={{ duration: 1.3, delay: i * 1.3, repeat: Infinity, repeatDelay: 2.6 }}>
            {emoji}
          </motion.span>
        ))}
      </>
    )
  if (!elegido) return null
  const suelta = (
    <div className="flex flex-col items-center">
      <Ficha jugador={elegido} talla="h-[10cqw] w-[10cqw]" />
      <span className="rounded-full bg-noche/85 px-[0.9cqw] font-titulo text-[1.6cqw] text-crema">{elegido.nombre}</span>
    </div>
  )
  if (escena === 'embiste')
    return (
      <>
        <motion.div className="absolute bottom-[14%] left-[52%]" animate={{ x: ['0%', '0%', '260%'], y: ['0%', '0%', '-190%'], rotate: [0, 0, 720] }} transition={{ duration: 3, times: [0, 0.48, 0.85], ease: 'easeOut' }}>
          {suelta}
        </motion.div>
        <motion.div className="absolute bottom-[-4%] h-[84%]" initial={{ left: '-45%' }} animate={{ left: ['-45%', '-30%', '24%', '20%'] }} transition={{ duration: 3, times: [0, 0.28, 0.48, 0.7], ease: 'easeIn' }}>
          <img src="/arte/juanito/embiste.webp" alt="" className="h-full max-w-none" />
          <Nina className="absolute -top-[4%] left-[2%] h-[5.5cqw] w-[5.5cqw]" />
        </motion.div>
        <motion.span className="absolute left-[48%] top-[22%] text-[10cqw]" initial={{ opacity: 0, scale: 0 }} animate={{ opacity: [0, 1, 0], scale: [0.2, 1.6, 2] }} transition={{ delay: 1.4, duration: 0.7 }}>
          💥
        </motion.span>
      </>
    )
  if (escena === 'sopla')
    return (
      <>
        <motion.div className="absolute bottom-[-4%] left-[6%] h-[86%]" initial={{ x: '-60%' }} animate={{ x: 0, rotate: [0, -7, 5, 0] }} transition={{ duration: 1.4 }}>
          <img src="/arte/juanito/sopla.webp" alt="" className="h-full max-w-none" />
          <Nina className="absolute -top-[2%] left-[-8%] h-[5.5cqw] w-[5.5cqw]" />
        </motion.div>
        {[0, 1, 2, 3].map((i) => (
          <motion.span key={i} className="absolute text-[5cqw]" style={{ top: `${22 + i * 9}%` }} initial={{ left: '42%', opacity: 0 }} animate={{ left: '92%', opacity: [0, 1, 0] }} transition={{ delay: 0.8 + i * 0.22, duration: 0.8, repeat: 2 }}>
            💨
          </motion.span>
        ))}
        <motion.div className="absolute bottom-[14%] left-[60%]" animate={{ x: ['0%', '0%', '180%'], rotate: [0, 0, 400] }} transition={{ duration: 3.4, times: [0, 0.38, 1], ease: 'easeIn' }}>
          {suelta}
        </motion.div>
      </>
    )
  return (
    <>
      <motion.div className="absolute inset-y-0 left-1/2 w-[60%] -translate-x-1/2 bg-[radial-gradient(ellipse_at_50%_100%,rgba(244,180,0,0.75),transparent_65%)]" animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 0.7, repeat: Infinity }} />
      <motion.div className="absolute bottom-[14%]" initial={{ left: '-20%' }} animate={{ left: ['-20%', '38%', '38%'], rotate: [-8, 8, 0] }} transition={{ duration: 2.8, times: [0, 0.45, 1] }}>
        <div className="flex flex-col items-center">
          {/* Gira la ficha, no el nombre: del revés no se lee */}
          <motion.div animate={{ rotateY: [0, 0, 720] }} transition={{ duration: 2.8, times: [0, 0.45, 1] }}>
            <Ficha jugador={elegido} talla="h-[10cqw] w-[10cqw]" />
          </motion.div>
          <span className="rounded-full bg-noche/85 px-[0.9cqw] font-titulo text-[1.6cqw] text-crema">{elegido.nombre}</span>
        </div>
      </motion.div>
      {['✨', '📸', '✨', '📸', '✨'].map((emoji, i) => (
        <motion.span key={i} className="absolute text-[3.6cqw]" style={{ left: `${8 + i * 19}%`, top: `${8 + (i % 2) * 14}%` }} animate={{ opacity: [0, 1, 0], scale: [0.4, 1.4, 0.6] }} transition={{ duration: 0.6, delay: 0.4 + i * 0.25, repeat: 3 }}>
          {emoji}
        </motion.span>
      ))}
      <motion.div className="absolute bottom-[8%] right-[5%]" animate={{ y: ['0%', '-14%', '0%'] }} transition={{ duration: 0.5, repeat: Infinity }}>
        <Nina className="h-[7cqw] w-[7cqw]" />
      </motion.div>
    </>
  )
}
