'use client'

import { useEffect, useRef, useState } from 'react'

/** Un clip a pantalla completa. Si el vídeo falla o no arranca, sigue igual para no bloquear la partida */
export function Cine({ src, alTerminar, maximo = 15000 }: { src: string; alTerminar: () => void; maximo?: number }) {
  const hecho = useRef(false)
  const fin = useRef(alTerminar)
  fin.current = alTerminar
  const terminar = () => {
    if (hecho.current) return
    hecho.current = true
    fin.current()
  }

  useEffect(() => {
    const id = setTimeout(terminar, maximo)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <video src={src} autoPlay muted playsInline preload="auto" onEnded={terminar} onError={terminar} className="capa" />
}

/** Varios clips seguidos. Los que aún no existen se saltan solos. `alCambiar` avisa de cuál empieza */
export function CineSeguido({ clips, alCambiar, alTerminar }: { clips: string[]; alCambiar?: (i: number) => void; alTerminar: () => void }) {
  const [i, setI] = useState(0)
  const avisar = useRef(alCambiar)
  avisar.current = alCambiar
  useEffect(() => avisar.current?.(i), [i])
  return <Cine key={i} src={clips[i]} alTerminar={() => (i + 1 < clips.length ? setI(i + 1) : alTerminar())} />
}
