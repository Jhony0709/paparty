'use client'

import { useState } from 'react'

export function ElegirAvatar({ nombre }: { nombre: string }) {
  const [avatar, setAvatar] = useState<number | null>(null)

  if (avatar) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
        <p className="text-3xl font-bold">Listo, {nombre}.</p>
        <p className="text-xl opacity-80">Mira la tele: ya estás en la sala de espera.</p>
      </main>
    )
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6 text-center">
      <p className="text-3xl font-bold">Hola, {nombre}</p>
      <p className="text-xl opacity-80">Elige tu avatar: mira los tres en la tele.</p>
      <div className="grid w-full max-w-md grid-cols-3 gap-4">
        {[1, 2, 3].map((n) => (
          <button
            key={n}
            onClick={() => setAvatar(n)}
            className="aspect-square rounded-3xl bg-acento text-6xl font-bold text-crema active:scale-95"
          >
            {n}
          </button>
        ))}
      </div>
    </main>
  )
}
