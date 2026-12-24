'use client'

import { AnimatePresence, motion } from 'motion/react'
import { REGLAS } from '@/lib/partida/preguntas'
import type { Estado } from '@/lib/sala/mensajes'
import { tr } from '@/lib/textos'
import { ENTRA, Ficha } from './piezas'

const PASOS = [
  { titulo: tr('Enciendan la estrella'), texto: tr('Gana quien lleve primero su velita hasta la plaza.'), arte: ['/arte/vela/1.webp', '/arte/tablero/estrella.webp'] },
  { titulo: tr('Un minijuego por ronda'), texto: tr('Se juega en el celular. Los tres mejores ganan casillas extra para el dado: +3, +2 y +1.'), arte: ['/arte/tablero/regalo.webp'] },
  { titulo: tr('Dado, escaleras y rodaderos'), texto: tr('Todos tiran el dado. La escalera sube; el rodadero baja.'), arte: ['/arte/tablero/dado.webp', '/arte/tablero/escalera.webp', '/arte/tablero/rodadero.webp'] },
  { titulo: tr('Cuidado con Juanito'), texto: tr('El reno y los aguinaldos del presentador pueden cambiarlo todo.'), arte: ['/arte/juanito/reposo.webp'] },
]

/** Las reglas, una por pantalla, mientras los presentadores las explican */
export function Reglas({ e }: { e: Estado }) {
  const paso = PASOS[Math.min(e.paso, PASOS.length - 1)]
  return (
    <motion.div className="absolute inset-0 flex flex-col items-center justify-center pl-[14%] pr-[6%] text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={ENTRA}>
      <p className="font-titulo text-[2.2cqw] text-oro">{tr('Cómo se juega')}</p>
      <AnimatePresence mode="wait">
        <motion.div key={e.paso} className="flex flex-col items-center" initial={{ opacity: 0, x: '6%' }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: '-6%' }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
          <div className="mt-[1.5cqw] flex h-[17cqw] items-end justify-center gap-[2.5cqw]">
            {paso.arte.map((src, i) => (
              <motion.img
                key={src}
                src={src}
                alt=""
                className="max-h-full w-auto drop-shadow-[0_0.6cqw_0.6cqw_rgba(0,0,0,0.35)]"
                style={{ height: src.includes('escalera') || src.includes('rodadero') || src.includes('juanito') || src.includes('vela') ? '100%' : '62%' }}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.15 + i * 0.18, type: 'spring', bounce: 0.45 }}
              />
            ))}
          </div>
          <h2 className="mt-[2cqw] font-titulo text-[5cqw] leading-tight text-crema">{paso.titulo}</h2>
          <p className="mt-[0.8cqw] max-w-[60cqw] text-[2.5cqw] font-semibold leading-snug text-crema/90">{paso.texto}</p>
        </motion.div>
      </AnimatePresence>
      <div className="mt-[2.4cqw] flex gap-[0.9cqw]">
        {Array.from({ length: REGLAS }, (_, i) => (
          <span key={i} className={`h-[1.1cqw] rounded-full transition-all duration-300 ${i === e.paso ? 'w-[3.4cqw] bg-oro' : 'w-[1.1cqw] bg-crema/40'}`} />
        ))}
      </div>
    </motion.div>
  )
}

/** Tras la práctica: quién está ya listo para jugar en serio */
export function Listos({ e }: { e: Estado }) {
  const aqui = e.jugadores.filter((j) => !e.ausentes.includes(j.codigo))
  const listos = aqui.filter((j) => e.votos[j.codigo]).length
  return (
    <motion.div className="absolute inset-0 flex flex-col items-center pl-[15%] pr-[6%] pt-[9%] text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={ENTRA}>
      <p className="rounded-full bg-oro px-[1.6cqw] py-[0.2cqw] font-titulo text-[2cqw] text-noche">{tr('Era de práctica: no contaba')}</p>
      <h2 className="mt-[1.2cqw] font-titulo text-[6cqw] leading-tight text-crema">{tr('¿Listos?')}</h2>
      <p className="mt-[0.4cqw] text-[2.4cqw] font-semibold text-crema/90">{tr('Toquen «¡Listo!» en el celular. Ahora sí va en serio.')}</p>
      <ul className="mt-[3.5cqw] flex flex-wrap justify-center gap-x-[2.4cqw] gap-y-[1.6cqw]">
        {e.jugadores.map((j) => {
          const ya = Boolean(e.votos[j.codigo])
          return (
            <li key={j.codigo} className={`flex w-[10cqw] flex-col items-center gap-[0.5cqw] ${e.ausentes.includes(j.codigo) ? 'opacity-30' : ''}`}>
              <motion.div className="relative" animate={{ scale: ya ? 1.12 : 1, opacity: ya ? 1 : 0.55 }} transition={{ type: 'spring', bounce: 0.5 }}>
                <Ficha jugador={j} grande />
                {ya && (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', bounce: 0.6 }} className="absolute -bottom-[0.6cqw] -right-[0.6cqw] flex h-[3cqw] w-[3cqw] items-center justify-center rounded-full bg-[#1f8a3a] font-titulo text-[1.9cqw] text-crema">
                    ✓
                  </motion.span>
                )}
              </motion.div>
              <span className="w-full truncate text-[1.7cqw] font-semibold text-crema">{j.nombre}</span>
            </li>
          )
        })}
      </ul>
      <p className="mt-[2.4cqw] font-titulo text-[2.2cqw] text-oro">
        {tr('{n} de {m} listos', { n: listos, m: aqui.length })}
      </p>
    </motion.div>
  )
}
