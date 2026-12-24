'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Intro } from '@/components/intro/intro'
import { Prologo } from '@/components/intro/prologo'
import { guardada, Partida } from '@/components/partida/partida'
import efectos from '@/data/efectos.json'
import { ponerMusica, precargar, sfx } from '@/lib/audio'
import type { Invitado } from '@/lib/invitados'
import { mantenerDespierta } from '@/lib/util/despierta'
import { tr } from '@/lib/textos'

type Fase = 'puerta' | 'intro' | 'prologo' | 'sala'

export function Tele({ congelar, invitados, ensayo = false }: { congelar?: number; invitados: Invitado[]; ensayo?: boolean }) {
  const [fase, setFase] = useState<Fase>(congelar === undefined ? 'puerta' : 'intro')
  // Si la tele se recarga a mitad de partida, se puede volver sin ver otra vez la intro
  const [aMedias, setAMedias] = useState(false)

  useEffect(() => {
    const e = guardada()
    setAMedias(e.jugadores.length > 0 || e.fase !== 'sala')
  }, [])

  const preparar = () => {
    void mantenerDespierta()
    precargar({ sfx: Object.keys(efectos), voz: ['intro-01', 'intro-02', 'prologo', 'bienvenida'] })
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-black">
      <AnimatePresence>
        <motion.div
          key={fase}
          className="col-start-1 row-start-1"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: 'easeInOut' }}
        >
          {fase === 'puerta' && (
            <div className="escena">
              <img src="/arte/intro/escena-inicial.png" alt="" className="capa" />
              <div className="absolute inset-0 bg-black/50" />
              <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-[2cqw]">
                <button
                  onClick={() => {
                    preparar()
                    ponerMusica('intro')
                    sfx('viento')
                    setFase('intro')
                  }}
                  className="boton"
                >
                  {tr('Abrir')}
                </button>
                {aMedias && (
                  <button
                    onClick={() => {
                      preparar()
                      setFase('sala')
                    }}
                    className="boton !bg-crema !text-[2cqw] !text-noche"
                  >
                    {tr('Volver a la partida')}
                  </button>
                )}
              </div>
            </div>
          )}
          {fase === 'intro' && <Intro congelar={congelar} onComenzar={() => setFase('prologo')} />}
          {fase === 'prologo' && <Prologo alTerminar={() => setFase('sala')} />}
          {fase === 'sala' && <Partida invitados={invitados} ensayo={ensayo} />}
        </motion.div>
      </AnimatePresence>
    </main>
  )
}
