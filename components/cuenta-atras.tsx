'use client'

import { tr } from '@/lib/textos'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

function partes(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]
}

export function CuentaAtras({ apertura, saludo }: { apertura: number; saludo?: string }) {
  const router = useRouter()
  const [falta, setFalta] = useState<number | null>(null)

  useEffect(() => {
    const tic = () => {
      const ms = apertura - Date.now()
      setFalta(ms)
      if (ms <= 0) router.refresh()
    }
    tic()
    const id = setInterval(tic, 1000)
    return () => clearInterval(id)
  }, [apertura, router])

  const [d, h, m, s] = partes(falta ?? 0)
  const etiquetas = [tr('días'), tr('horas'), 'min', tr('seg')]

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6 text-center">
      <p className="text-2xl md:text-4xl">{saludo ?? tr('Todavía no.')}</p>
      <p className="max-w-xl text-lg opacity-80 md:text-2xl">
        {tr('Don Pepo abre el regalo a las 00:00 del 25 de diciembre, hora de Colombia.')}
      </p>
      <div className="flex gap-4 tabular-nums md:gap-8" aria-live="off">
        {[d, h, m, s].map((v, i) => (
          <div key={etiquetas[i]} className="flex flex-col items-center">
            <span className="text-5xl font-bold text-oro md:text-8xl">
              {falta === null ? '--' : String(v).padStart(2, '0')}
            </span>
            <span className="text-sm uppercase tracking-widest opacity-70 md:text-xl">
              {etiquetas[i]}
            </span>
          </div>
        ))}
      </div>
    </main>
  )
}
