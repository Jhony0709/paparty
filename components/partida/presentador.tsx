'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import type { Pose } from '@/lib/partida/guion'
import { carpetaDe, type Host } from '@/lib/partida/reparto'
import { useBoca } from './boca'

const CENTRO = 'bottom-[38%] left-1/2 h-[43%] w-[24%] -translate-x-1/2'

const ESQUINA = 'bottom-[27%] left-[1.5%] h-[27%] w-[15%]'

/**
 * `esquina`: versión pequeña para las pantallas de juego, con el bocadillo encima.
 * Si a un anfitrión le falta su arte sale el presentador principal; si falta una pose, la de reposo
 */
export function Presentador({ pose, frase, esquina, quien = 'principal' }: { pose: Pose; frase: string | null; esquina?: boolean; quien?: Host }) {
  const lugar = esquina ? ESQUINA : CENTRO
  const [faltan, setFaltan] = useState<string[]>([])
  const carpeta = faltan.includes(`${carpetaDe(quien)}/reposo`) ? carpetaDe('principal') : carpetaDe(quien)
  const visible = faltan.includes(`${carpeta}/${pose}`) ? 'reposo' : pose
  const sinArte = faltan.includes(`${carpetaDe('principal')}/reposo`)
  const { abierta, cerrada, boca, hay } = useBoca(visible, carpeta)

  return (
    <div className={`absolute ${lugar}`}>
      <motion.div
        key={carpeta}
        initial={esquina ? { opacity: 0, x: '-30%' } : false}
        className="absolute inset-0 origin-bottom"
        animate={{ opacity: 1, x: 0, y: ['0%', '-1.5%', '0%'], scaleY: [1, 1.01, 1] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut', opacity: { duration: 0.35 }, x: { duration: 0.35 } }}
      >
        {sinArte ? (
          <div className="flex h-full w-full items-center justify-center rounded-[2cqw] border-[0.4cqw] border-dashed border-noche/50 text-center text-[1.6cqw] font-semibold text-noche/70">
            Presentador
            <br />({pose})
          </div>
        ) : (
          <>
            <img
              src={cerrada}
              alt=""
              onError={() => setFaltan((f) => [...f, `${carpeta}/${visible}`])}
              className="h-full w-full object-contain object-bottom"
            />
            {hay && (
              <img
                src={boca}
                alt=""
                data-boca={abierta}
                style={{ opacity: abierta ? 1 : 0 }}
                className="absolute inset-0 h-full w-full object-contain object-bottom transition-opacity duration-[45ms]"
              />
            )}
          </>
        )}
      </motion.div>

      <AnimatePresence>
        {frase && (
          <motion.p
            key={frase}
            initial={{ opacity: 0, scale: 0.92, y: '10%' }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className={`bocadillo absolute w-max origin-bottom-left ${
              esquina ? 'bottom-[104%] left-0 max-w-[15cqw] !text-[1.5cqw]' : 'bottom-[52%] left-[84%] max-w-[27cqw]'
            }`}
          >
            {frase.replace(/ ([?!:;»])/g, '\u00a0$1')}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
