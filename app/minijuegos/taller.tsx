'use client'

import { useState } from 'react'
import { Partida } from '@/components/partida/partida'
import efectos from '@/data/efectos.json'
import { precargar } from '@/lib/audio'
import type { Invitado } from '@/lib/invitados'
import { tr } from '@/lib/textos'
import { mantenerDespierta } from '@/lib/util/despierta'

export function Taller({ invitados, ensayo = false }: { invitados: Invitado[]; ensayo?: boolean }) {
  // El navegador no deja sonar nada hasta que alguien toca la pantalla
  const [dentro, setDentro] = useState(false)
  return (
    <main className="grid min-h-dvh place-items-center bg-black">
      {dentro ? (
        <Partida invitados={invitados} taller ensayo={ensayo} />
      ) : (
        <div className="escena">
          <img src="/arte/intro/escenario.webp" alt="" className="capa" />
          <div className="absolute inset-0 bg-black/50" />
          <button
            onClick={() => {
              void mantenerDespierta()
              precargar({ sfx: Object.keys(efectos), voz: ['bienvenida'] })
              setDentro(true)
            }}
            className="boton absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          >
            {tr('Probar minijuegos')}
          </button>
        </div>
      )}
    </main>
  )
}
