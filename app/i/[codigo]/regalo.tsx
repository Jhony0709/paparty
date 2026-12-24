'use client'

import { useState } from 'react'
import { tr } from '@/lib/textos'

const COLORES = ['#d7263d', '#f4b400', '#1b998b', '#2e86de', '#f6ecd6', '#ff8fa3']

/** Al llegar la clasificación, cada uno abre en su celular el regalo de su personaje */
export function Regalo({ nombre, mensaje, imagen }: { nombre: string; mensaje?: string; imagen?: string }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <div className="relative flex w-full max-w-sm flex-col items-center gap-4">
      {abierto ? (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 h-80 overflow-hidden">
            {Array.from({ length: 40 }, (_, i) => (
              <span
                key={i}
                className="confeti-cae absolute block h-2 w-3"
                style={{ left: `${(i * 61.8) % 100}%`, background: COLORES[i % COLORES.length], animationDelay: `${(i % 10) * 0.12}s`, animationDuration: `${2.2 + ((i * 0.37) % 1.6)}s` }}
              />
            ))}
          </div>
          {imagen ? (
            <img src={imagen} alt="" className="regalo-salta aspect-square w-full max-w-xs rounded-3xl border-4 border-crema object-cover shadow-lg" />
          ) : (
            <img src="/arte/intro/regalo-caja.webp" alt="" className="regalo-salta w-40" />
          )}
          <p className="font-titulo text-3xl text-oro">{tr('Para {nombre}', { nombre })}</p>
          <p className="rounded-3xl bg-crema px-5 py-4 text-xl font-semibold leading-snug text-noche">
            {mensaje || tr('Tu regalo es el abrazo más grande de toda la familia. ¡Feliz Navidad! 🎄')}
          </p>
        </>
      ) : (
        <>
          <img src="/arte/intro/regalo-cerrado.webp" alt="" className="regalo-tiembla w-44" />
          {/* Se va cargando ya, para que al abrir salga al instante */}
          {imagen && <img src={imagen} alt="" className="hidden" />}
          <button
            onClick={() => setAbierto(true)}
            className="w-full rounded-full border-4 border-crema bg-acento px-6 py-4 font-titulo text-3xl transition-transform duration-75 active:scale-95"
          >
            🎁 {tr('Abrir mi regalo')}
          </button>
        </>
      )}
    </div>
  )
}
