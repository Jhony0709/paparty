'use client'

import { useEffect, useRef, useState } from 'react'
import { BOCA, LADO_FOTO } from '@/lib/foto'
import { tr } from '@/lib/textos'

/** Recorta al cuadrado central y devuelve un JPEG pequeño. `espejo`: como se ve en la vista previa de la cámara frontal */
function recortar(fuente: CanvasImageSource, ancho: number, alto: number, espejo: boolean) {
  const lado = Math.min(ancho, alto)
  const lienzo = document.createElement('canvas')
  lienzo.width = lienzo.height = LADO_FOTO
  const c = lienzo.getContext('2d')
  if (!c) return null
  if (espejo) {
    c.translate(LADO_FOTO, 0)
    c.scale(-1, 1)
  }
  c.drawImage(fuente, (ancho - lado) / 2, (alto - lado) / 2, lado, lado, 0, 0, LADO_FOTO, LADO_FOTO)
  return lienzo.toDataURL('image/jpeg', 0.72)
}

/** Quien gana se toma una foto con la boca sobre la línea: en la tele esa cara «dice» unas palabras */
export function FotoGanador({ enviar }: { enviar: (imagen: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [camara, setCamara] = useState<'pidiendo' | 'lista' | 'sin'>('pidiendo')
  const [hecha, setHecha] = useState<string | null>(null)

  useEffect(() => {
    if (hecha) return
    let flujo: MediaStream | null = null
    let vivo = true
    // La cámara en directo solo existe con HTTPS; sin ella queda el botón que abre la cámara del sistema
    if (!navigator.mediaDevices?.getUserMedia) return setCamara('sin')
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } }, audio: false })
      .then((f) => {
        if (!vivo) return f.getTracks().forEach((t) => t.stop())
        flujo = f
        if (video.current) {
          video.current.srcObject = f
          void video.current.play().catch(() => {})
        }
        setCamara('lista')
      })
      .catch(() => vivo && setCamara('sin'))
    return () => {
      vivo = false
      flujo?.getTracks().forEach((t) => t.stop())
    }
  }, [hecha])

  // La tele no confirma la foto: se repite un par de veces por si la primera se perdió
  const manda = useRef(enviar)
  manda.current = enviar
  useEffect(() => {
    if (!hecha) return
    const ids = [3000, 8000].map((ms) => setTimeout(() => manda.current(hecha), ms))
    return () => ids.forEach(clearTimeout)
  }, [hecha])

  const mandar = (imagen: string | null) => {
    if (!imagen) return
    setHecha(imagen)
    enviar(imagen)
  }

  const deArchivo = (archivo: File | undefined) => {
    if (!archivo) return
    const img = new Image()
    img.onload = () => {
      mandar(recortar(img, img.naturalWidth, img.naturalHeight, false))
      URL.revokeObjectURL(img.src)
    }
    img.src = URL.createObjectURL(archivo)
  }

  const guia = (
    <>
      <div className="pointer-events-none absolute inset-x-[16%] inset-y-[6%] rounded-[50%] border-4 border-dashed border-crema/80" />
      <div className="pointer-events-none absolute inset-x-[30%] h-1 rounded-full bg-oro" style={{ top: `${BOCA * 100}%` }} />
    </>
  )

  return (
    <>
      <p className="font-titulo text-4xl text-oro">{tr('¡Ganaste! 🏆')}</p>
      {hecha ? (
        <>
          <div className="relative aspect-square w-full max-w-xs overflow-hidden rounded-3xl border-4 border-crema">
            <img src={hecha} alt="" className="h-full w-full object-cover" />
          </div>
          <p className="text-xl">{tr('¡Enviada! Mira la tele 👀')}</p>
          <button onClick={() => setHecha(null)} className="rounded-full border-2 border-crema/60 px-5 py-2 text-lg">
            {tr('Repetir foto')}
          </button>
        </>
      ) : (
        <>
          <p className="text-xl opacity-90">{tr('Tómate una foto: va a salir en la tele.')}</p>
          {camara !== 'sin' && (
            <>
              <div className="relative aspect-square w-full max-w-xs overflow-hidden rounded-3xl border-4 border-crema bg-black">
                <video ref={video} muted playsInline className="h-full w-full -scale-x-100 object-cover" />
                {guia}
              </div>
              <p className="text-base opacity-80">{tr('Pon la boca sobre la línea')}</p>
              <button
                disabled={camara !== 'lista'}
                onClick={() => video.current && mandar(recortar(video.current, video.current.videoWidth, video.current.videoHeight, true))}
                className="w-full max-w-xs rounded-full border-4 border-crema bg-acento px-6 py-4 font-titulo text-3xl transition-transform duration-75 active:scale-95 disabled:opacity-40"
              >
                📸 {tr('Tomar foto')}
              </button>
            </>
          )}
          {camara === 'sin' && (
            <label className="w-full max-w-xs cursor-pointer rounded-full border-4 border-crema bg-acento px-6 py-4 text-center font-titulo text-3xl">
              📸 {tr('Abrir la cámara')}
              <input type="file" accept="image/*" capture="user" className="hidden" onChange={(ev) => deArchivo(ev.target.files?.[0])} />
            </label>
          )}
        </>
      )}
    </>
  )
}
