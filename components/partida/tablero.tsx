'use client'

import { AnimatePresence, motion } from 'motion/react'
import { casilla, clasificacion, plazaAbierta } from '@/lib/partida/motor'
import { ESCALERAS, lugar, META, RODADEROS, tiempos } from '@/lib/partida/tablero'
import type { Estado } from '@/lib/sala/mensajes'
import { Ficha, useAhora } from './piezas'

const CASILLAS = Array.from({ length: META + 1 }, (_, i) => i)
const ZOOM = 2.1

/** Dónde se ve cada ficha ahora mismo y a cuál sigue la cámara */
function enPantalla(e: Estado, t: number) {
  const donde: Record<string, { x: number; y: number; salta: boolean }> = {}
  const vistos = new Set<string>()
  const { pasos } = tiempos(e.movimientos)
  let foco: string | null = null
  for (const j of e.jugadores) donde[j.codigo] = { ...lugar(casilla(e, j.codigo)), salta: false }
  // Antes de su primer movimiento cada ficha está donde empezó
  for (const p of pasos) {
    if (!vistos.has(p.codigo)) donde[p.codigo] = { ...lugar(p.de), salta: false }
    vistos.add(p.codigo)
  }
  for (const p of pasos) {
    // La cámara se adelanta un instante a quien va a moverse
    // Con los dados se mueven varias a la vez: se ve el pueblo entero
    if (p.por !== 'dado' && t >= p.empieza - 500 && t <= p.empieza + p.dura + 500) foco = p.codigo
    if (t < p.empieza) continue
    const avance = Math.min(1, (t - p.empieza) / p.dura)
    if (p.por === 'dado') {
      const hechas = Math.round(avance * Math.abs(p.a - p.de))
      donde[p.codigo] = { ...lugar(p.de + Math.sign(p.a - p.de) * hechas), salta: avance < 1 }
    } else {
      const [a, b] = [lugar(p.de), lugar(p.a)]
      donde[p.codigo] = { x: a.x + (b.x - a.x) * avance, y: a.y + (b.y - a.y) * avance, salta: avance < 1 }
    }
  }
  return { donde, foco }
}

/**
 * El pueblo con el camino al pesebre. Mientras las fichas se mueven, la cámara se acerca y sigue a cada una;
 * el resto del tiempo se ve el pueblo entero. `luz`: versión encendida, para el final
 */
export function Tablero({ estado, luz }: { estado: Estado; luz?: boolean }) {
  const enMarcha = estado.fase === 'camino' && estado.inicio !== null
  const ahora = useAhora(enMarcha, 60)
  const { donde, foco } = enPantalla(estado, enMarcha ? ahora - estado.inicio! : Infinity)
  const zoom = foco ? ZOOM : 1
  // Centra el foco sin enseñar nunca el borde del mapa
  const mover = (centro: number) => Math.min(0, Math.max(100 - 100 * zoom, 50 - centro * zoom))
  const camara = foco ? { x: mover(donde[foco].x), y: mover(donde[foco].y) } : { x: 0, y: 0 }
  // Las fichas que comparten casilla se abren en abanico
  const juntas: Record<string, number> = {}

  return (
    <div className="absolute inset-0 isolate overflow-hidden">
      <motion.div
        className="absolute inset-0 origin-top-left"
        animate={{ scale: zoom, x: `${camara.x}%`, y: `${camara.y}%` }}
        transition={{ duration: foco ? 0.7 : 1.1, ease: [0.22, 1, 0.36, 1] }}
      >
        <img src="/arte/tablero/pueblo.webp" alt="" className="capa" />
        <motion.img src="/arte/tablero/pueblo-luz.webp" alt="" className="capa" initial={false} animate={{ opacity: luz ? 1 : 0 }} transition={{ duration: 2.5 }} />

        {Object.entries({ ...ESCALERAS, ...RODADEROS }).map(([de, a]) => {
          const sube = a > Number(de)
          // La escalera se apoya en la casilla de salida; el rodadero empieza arriba, en la suya
          const [pie, cima] = sube ? [lugar(Number(de)), lugar(a)] : [lugar(a), lugar(Number(de))]
          const [dx, dy] = [cima.x - pie.x, ((cima.y - pie.y) * 9) / 16]
          return (
            <img
              key={de}
              src={`/arte/tablero/${sube ? 'escalera' : 'rodadero'}.webp`}
              alt=""
              className="absolute drop-shadow-[0_0.3cqw_0.3cqw_rgba(0,0,0,0.35)]"
              style={{
                left: `${(pie.x + cima.x) / 2}%`,
                top: `${(pie.y + cima.y) / 2}%`,
                width: '2.6cqw',
                height: `${Math.hypot(dx, dy) + 1.6}cqw`,
                transform: `translate(-50%, -50%) rotate(${(Math.atan2(dx, -dy) * 180) / Math.PI}deg)`,
              }}
            />
          )
        })}

        {CASILLAS.map((c) => {
          const { x, y } = lugar(c)
          const sube = ESCALERAS[c] !== undefined
          const baja = RODADEROS[c] !== undefined
          return (
            <div
              key={c}
              className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center bg-contain bg-center bg-no-repeat font-titulo drop-shadow-[0_0.25cqw_0_rgba(0,0,0,0.3)] ${
                c === META ? 'h-[6cqw] w-[6cqw]' : `h-[2.5cqw] w-[2.5cqw] text-[1cqw] ${sube ? 'text-[#1f8a3a]' : baja ? 'text-acento' : 'text-noche'}`
              }`}
              style={{ left: `${x}%`, top: `${y}%`, backgroundImage: `url(/arte/tablero/${c === META ? 'estrella' : 'piedra'}.webp)` }}
            >
              {c === META ? '' : sube ? '▲' : baja ? '▼' : c || ''}
            </div>
          )
        })}

        {/* Juanito guarda la plaza hasta la última ronda */}
        <AnimatePresence>
          {!luz && !estado.taller && !plazaAbierta(estado) && (
            <motion.img
              key="guardia"
              src="/arte/juanito/reposo.webp"
              alt=""
              className="absolute h-[9cqw] drop-shadow-[0_0.4cqw_0.4cqw_rgba(0,0,0,0.5)]"
              style={{ left: `${lugar(META).x + 1}%`, top: `${lugar(META).y - 12}%` }}
              exit={{ opacity: 0, x: '120%' }}
            />
          )}
        </AnimatePresence>

        {clasificacion(estado)
          .reverse()
          .map((j) => {
            const { x, y, salta } = donde[j.codigo]
            const clave = `${Math.round(x)}-${Math.round(y)}`
            const n = (juntas[clave] = (juntas[clave] ?? -1) + 1)
            return (
              <motion.div
                key={j.codigo}
                className="absolute flex flex-col items-center"
                animate={{ left: `${x + n * 1.3}%`, top: `${y - 4.6 - n * 1.6}%`, scale: salta ? 1.15 : 1 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                style={{ translate: '-50% -50%', zIndex: salta || j.codigo === foco ? 5 : 1 }}
              >
                <Ficha jugador={j} talla="h-[3.2cqw] w-[3.2cqw]" />
                <span className="rounded-full bg-noche/85 px-[0.5cqw] text-[0.95cqw] font-semibold text-crema">{j.nombre}</span>
              </motion.div>
            )
          })}
      </motion.div>
    </div>
  )
}
