'use client'

import { useEffect, useRef } from 'react'
import { Cine } from '@/components/partida/cine'
import { duraciones } from '@/lib/duraciones'
import { tr } from '@/lib/textos'
import { sfx, voz } from '@/lib/audio'

const NARRA = 5200 // ms: la estrella se apaga y el presentador reacciona
// La sala no entra hasta que termina la frase, dure lo que dure el audio generado
const HASTA = NARRA + (duraciones.prologo ?? 6) * 1000 + 500

/** Juanito apaga la estrella del pueblo: el motivo de la carrera */
export function Prologo({ alTerminar }: { alTerminar: () => void }) {
  const desde = useRef(0)

  useEffect(() => {
    desde.current = Date.now()
    const soplo = setTimeout(() => sfx('viento'), 4400)
    const narra = setTimeout(() => voz('prologo'), NARRA)
    return () => {
      clearTimeout(soplo)
      clearTimeout(narra)
    }
  }, [])

  return (
    <div className="escena">
      {/* Al acabar el vídeo se queda en el pueblo apagado lo que le falte a la frase */}
      <Cine src="/video/prologo.mp4" alTerminar={() => setTimeout(alTerminar, Math.max(800, HASTA - (Date.now() - desde.current)))} maximo={11500} />
      <button onClick={alTerminar} className="absolute bottom-[3%] right-[3%] rounded-full bg-noche/70 px-[1.4cqw] py-[0.4cqw] text-[1.4cqw] font-semibold text-crema">
        {tr('Saltar')}
      </button>
    </div>
  )
}
