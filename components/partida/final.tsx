'use client'

import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { nivelVoz, ponerMusica, voz } from '@/lib/audio'
import { duraciones } from '@/lib/duraciones'
import { FR } from '@/lib/edicion'
import { BOCA } from '@/lib/foto'
import type { Jugador } from '@/lib/sala/mensajes'
import { tr } from '@/lib/textos'
import { Cine } from './cine'
import { ENTRA, rutaFicha } from './piezas'

const VIDEO = (nombre: string, deEdicion = false) => `/video/${deEdicion && FR ? 'fr/' : ''}${nombre}.mp4`
/** El mensaje especial grabado por la familia: si el archivo no existe, esa parte no sale */
export const MENSAJE = VIDEO('mensaje', true)
/** Cuánto se espera a que quien ganó se tome la foto antes de seguir con su personaje */
const ESPERA_FOTO = 45000

type Paso = 'epilogo' | 'rendicion' | 'espera' | 'regalo' | 'fiesta' | 'aviso' | 'mensaje'

/** Cuánto abre la boca quien habla, de 0 a 1, siguiendo el volumen de la voz */
function useApertura() {
  const [abre, setAbre] = useState(0)
  useEffect(() => {
    let id = 0
    let suave = 0
    let pico = 0.08
    const mirar = (t: number) => {
      const medido = nivelVoz()
      const nivel = medido < 0 ? (Math.floor(t / 120) % 3 === 2 ? 0 : 0.7 * pico) : medido
      pico = Math.max(0.08, nivel, pico * 0.995)
      const quiere = Math.min(1, nivel / (pico * 0.6))
      suave += (quiere - suave) * (quiere > suave ? 0.6 : 0.3)
      setAbre(suave < 0.06 ? 0 : suave)
      id = requestAnimationFrame(mirar)
    }
    id = requestAnimationFrame(mirar)
    return () => cancelAnimationFrame(id)
  }, [])
  return abre
}

/** La cara de quien ganó, con la mandíbula suelta como un muñeco: baja al ritmo de lo que «dice» */
function Marioneta({ src }: { src: string }) {
  const abre = useApertura()
  const corte = `${BOCA * 100}%`
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-[2cqw] border-[0.8cqw] border-crema bg-[#3a0d12] shadow-[0_1.2cqw_2.4cqw_rgba(0,0,0,0.5)]">
      <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 0 ${100 - BOCA * 100}% 0)` }} />
      <img
        src={src}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
        style={{ clipPath: `inset(${corte} 0 0 0)`, transform: `translateY(${abre * 7}%)` }}
      />
    </div>
  )
}

/**
 * Las escenas del final, una tras otra: se enciende la estrella, Juanito entrega el regalo, quien ganó dice unas palabras,
 * la fiesta y, si lo hay, el mensaje especial en vídeo. Los vídeos que no existan se saltan solos.
 */
export function Final({
  ganador,
  foto,
  decir,
  alPaso,
  alTerminar,
}: {
  ganador: Jugador | undefined
  foto: string | null
  decir: (voz: string) => void
  /** Avisa de si en pantalla está el anuncio de quién ganó (para dejar ver el titular) */
  alPaso: (anuncio: boolean) => void
  alTerminar: () => void
}) {
  const [paso, setPaso] = useState<Paso>('epilogo')
  const [hayMensaje, setHayMensaje] = useState(false)
  const fin = useRef(alTerminar)
  fin.current = alTerminar
  const habla = useRef(decir)
  habla.current = decir
  const avisa = useRef(alPaso)
  avisa.current = alPaso

  useEffect(() => {
    fetch(MENSAJE, { method: 'HEAD' })
      .then((r) => setHayMensaje(r.ok && (r.headers.get('content-type') ?? '').startsWith('video')))
      .catch(() => setHayMensaje(false))
  }, [])

  useEffect(() => {
    avisa.current(paso === 'epilogo')
    const en = (ms: number, hacer: () => void) => setTimeout(hacer, ms)
    const dura = (clave: string, defecto: number) => (duraciones[clave] ?? defecto) * 1000
    let ids: ReturnType<typeof setTimeout>[] = []
    if (paso === 'rendicion') ids = [en(900, () => habla.current('final-juanito'))]
    if (paso === 'espera') ids = [en(ESPERA_FOTO, () => setPaso('regalo'))]
    // Aquí no habla el presentador: la voz sale «de la boca» de quien ganó
    if (paso === 'regalo') ids = [en(900, () => voz('final-regalo')), en(900 + dura('final-regalo', 6) + 1600, () => setPaso('fiesta'))]
    if (paso === 'fiesta') ids = [en(900, () => habla.current('final-fiesta'))]
    if (paso === 'aviso') ids = [en(300, () => habla.current('final-mensaje')), en(300 + dura('final-mensaje', 4) + 700, () => setPaso('mensaje'))]
    if (paso === 'mensaje') ponerMusica(null)
    return () => {
      ids.forEach(clearTimeout)
      if (paso === 'mensaje') ponerMusica('final')
    }
  }, [paso])

  // En cuanto llega la foto se deja de esperar
  useEffect(() => {
    if (foto && paso === 'espera') setPaso('regalo')
  }, [foto, paso])

  const trasFiesta = () => (hayMensaje ? setPaso('aviso') : fin.current())
  const nombre = ganador?.nombre ?? ''

  if (paso === 'epilogo') return <Cine key="epilogo" src={VIDEO('epilogo')} alTerminar={() => setPaso('rendicion')} />
  if (paso === 'rendicion') return <Cine key="rendicion" src={VIDEO('rendicion')} alTerminar={() => setPaso(foto || !ganador ? 'regalo' : 'espera')} />
  if (paso === 'fiesta') return <Cine key="fiesta" src={VIDEO('fiesta', true)} alTerminar={trasFiesta} />

  return (
    <motion.div key={paso === 'espera' ? 'regalo' : paso} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={ENTRA}>
      <img src="/arte/intro/escenario.webp" alt="" className="capa" />
      <div className="absolute inset-0 bg-noche/80" />
      {(paso === 'espera' || paso === 'regalo') && (
        <div className="absolute inset-0 flex items-center justify-center gap-[4cqw] pl-[19%] pr-[5%]">
          <motion.div className="w-[30cqw] shrink-0" initial={{ scale: 0.6, rotate: -6 }} animate={{ scale: 1, rotate: -2 }} transition={{ type: 'spring', bounce: 0.45, duration: 0.9 }}>
            {paso === 'regalo' ? (
              <Marioneta src={foto ?? rutaFicha(ganador?.avatar ?? 1)} />
            ) : (
              <div className="flex aspect-square w-full items-center justify-center rounded-[2cqw] border-[0.8cqw] border-dashed border-crema/70 text-[12cqw]">📸</div>
            )}
          </motion.div>
          <div className="flex max-w-[44cqw] flex-col items-start gap-[1.2cqw] text-crema">
            <p className="font-titulo text-[2.4cqw] text-oro">🎁 {nombre}</p>
            {paso === 'regalo' ? (
              <p className="rounded-[1.6cqw] bg-crema px-[2cqw] py-[1.2cqw] font-titulo text-[3.4cqw] leading-tight text-noche">
                {tr('El verdadero regalo… es que estemos todos juntos.')}
              </p>
            ) : (
              <>
                <p className="font-titulo text-[3.4cqw] leading-tight">{tr('{nombre}, mira tu celular y tómate una foto para la tele.', { nombre })}</p>
                <button onClick={() => setPaso('regalo')} className="boton !bg-crema !px-[1.6cqw] !py-[0.5cqw] !text-[1.6cqw] !text-noche">
                  {tr('Seguir sin foto')}
                </button>
              </>
            )}
          </div>
        </div>
      )}
      {(paso === 'aviso' || paso === 'mensaje') && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-[1.4cqw]">
          <motion.p className="titulo !text-[4.4cqw]" initial={{ y: '-30%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={ENTRA}>
            {tr('¡Llegó un mensaje especial!')}
          </motion.p>
          <motion.div
            className="relative aspect-video w-[58cqw] overflow-hidden rounded-[1.6cqw] border-[0.8cqw] border-crema bg-black shadow-[0_1.2cqw_2.4cqw_rgba(0,0,0,0.5)]"
            initial={{ scale: 0.7, rotate: 3 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', bounce: 0.4, duration: 0.9 }}
          >
            {paso === 'mensaje' ? (
              <video src={MENSAJE} autoPlay playsInline controls onEnded={() => fin.current()} onError={() => fin.current()} className="h-full w-full object-contain" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[10cqw]">💌</div>
            )}
          </motion.div>
          {paso === 'mensaje' && (
            <button onClick={() => fin.current()} className="boton !bg-crema !px-[1.6cqw] !py-[0.5cqw] !text-[1.6cqw] !text-noche">
              {tr('Seguir')}
            </button>
          )}
        </div>
      )}
    </motion.div>
  )
}
