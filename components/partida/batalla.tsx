'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { sfx } from '@/lib/audio'
import { MS, presentes } from '@/lib/partida/motor'
import { BATALLA } from '@/lib/partida/preguntas'
import type { Estado } from '@/lib/sala/mensajes'
import { tr } from '@/lib/textos'
import { ENTRA, Ficha, useAhora } from './piezas'
import { Trivia } from './pruebas'

// Dónde está Juanito en la escena y dónde la fila de jugadores, en % del ancho
const JUANITO = { x: 84, y: 40 }
const FILA = { desde: 17, ancho: 49 }

/**
 * Batalla final: Juanito corta el paso a la plaza. Todos responden a la vez las preguntas de la familia
 * y cada acierto es un golpe que le quita un punto de vida.
 */
export function Batalla({ e, mudo }: { e: Estado; mudo?: boolean }) {
  const p = BATALLA[e.asalto]
  const ahora = useAhora(true, 80)
  const golpes = e.golpes
  const resuelta = golpes !== null
  // Cuántos golpes han llegado ya: la vida baja de uno en uno, al ritmo de la animación
  const dados = resuelta ? Math.max(0, Math.min(golpes.length, Math.floor((ahora - (e.inicio ?? ahora) - MS.antesDeGolpear) / MS.golpe) + 1)) : 0
  const vida = resuelta ? e.vida + golpes.length - dados : e.vida
  const vencido = resuelta && vida <= 0
  const hablando = !resuelta && ahora < (e.inicio ?? 0)
  const puesto = (codigo: string) => FILA.desde + ((e.jugadores.findIndex((j) => j.codigo === codigo) + 0.5) * FILA.ancho) / Math.max(1, e.jugadores.length)

  useEffect(() => {
    if (!golpes?.length || mudo) return
    const ids = golpes.map((_, i) => setTimeout(() => sfx('golpe'), MS.antesDeGolpear + i * MS.golpe))
    if (e.vida <= 0) ids.push(setTimeout(() => sfx('caida'), MS.antesDeGolpear + golpes.length * MS.golpe + 150))
    return () => ids.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e.asalto, resuelta])

  if (!p) return null
  return (
    <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={ENTRA}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_82%_45%,rgba(182,35,17,0.55),transparent_55%)]" />

      {/* Vida de Juanito */}
      <div className="absolute right-[3%] top-[11%] flex w-[28%] flex-col items-center gap-[0.4cqw]">
        <p className="font-titulo text-[2.2cqw] text-crema">Juanito · {vida} ❤️</p>
        <div className="h-[1.8cqw] w-full overflow-hidden rounded-full border-[0.25cqw] border-crema bg-noche">
          <motion.div className="h-full origin-left rounded-full bg-acento" animate={{ scaleX: e.vidaMax ? vida / e.vidaMax : 0 }} transition={{ duration: 0.25 }} />
        </div>
      </div>

      {/* Juanito, gigante: tiembla con cada golpe y cae cuando se queda sin vida */}
      <motion.div
        className="absolute bottom-[10%] right-[2%] h-[60%] w-[30%]"
        animate={vencido ? { rotate: 78, y: '22%', opacity: 0.85 } : { rotate: 0, y: 0, opacity: 1 }}
        transition={{ type: 'spring', bounce: 0.35, duration: 1.1 }}
      >
        <motion.img
          key={dados}
          src={`/arte/juanito/${resuelta && !golpes.length ? 'embiste' : 'reposo'}.webp`}
          alt=""
          className="h-full w-full object-contain object-bottom drop-shadow-[0_1cqw_1cqw_rgba(0,0,0,0.5)]"
          initial={dados ? { x: '4%', filter: 'brightness(2.2)' } : false}
          animate={{ x: [null, '-3%', '2%', 0], filter: 'brightness(1)' }}
          transition={{ duration: 0.32 }}
        />
      </motion.div>

      {/* La pregunta */}
      <div className="absolute left-[17%] top-[4%] flex w-[50%] flex-col items-center text-center">
        <p className="text-[1.9cqw] font-semibold text-oro">
          {tr('¡Batalla final!')} · {tr('{n} de {m}', { n: e.asalto + 1, m: BATALLA.length })}
        </p>
        {p.cancion && (
          <p className="mt-[0.4cqw] rounded-full bg-oro px-[1.4cqw] font-titulo text-[1.7cqw] text-noche">
            🎵 {p.titulo ? `${tr('Completen el título')} · ` : p.texto.includes('…') ? `${tr('Completen la letra')} · ` : ''}{p.cancion}
          </p>
        )}
        <h2 className={`mt-[0.4cqw] font-titulo leading-tight text-crema ${p.texto.length > 70 ? 'text-[2.4cqw]' : p.texto.length > 40 ? 'text-[2.9cqw]' : 'text-[3.6cqw]'}`}>{p.texto}</h2>
        <Trivia e={e} p={p} revelada={resuelta} estrecho />
        <p className="mt-[1cqw] font-titulo text-[2cqw] text-oro">
          {resuelta
            ? vencido
              ? tr('¡Juanito no puede más!')
              : golpes.length
                ? golpes.length === 1
                  ? tr('1 golpe')
                  : tr('{n} golpes', { n: golpes.length })
                : tr('Nadie acertó… ¡Juanito se ríe!')
            : hablando
              ? tr('Cada respuesta correcta es un golpe… y desempata la carrera')
              : tr('Han respondido {n} de {m}', { n: presentes(e).filter((j) => e.votos[j.codigo]).length, m: presentes(e).length })}
        </p>
      </div>

      {/* Los jugadores, abajo; quien acierta salta a golpear */}
      <ul className="absolute bottom-[3%] flex items-end" style={{ left: `${FILA.desde}%`, width: `${FILA.ancho}%` }}>
        {e.jugadores.map((j) => (
          <li key={j.codigo} className={`flex flex-1 flex-col items-center gap-[0.2cqw] ${e.ausentes.includes(j.codigo) ? 'opacity-40' : ''}`}>
            <div className={`rounded-full ${!resuelta && e.votos[j.codigo] ? 'ring-[0.4cqw] ring-oro' : ''}`}>
              <Ficha jugador={j} talla="h-[5cqw] w-[5cqw]" />
            </div>
            <span className="w-full truncate text-center text-[1.2cqw] font-semibold text-crema">{j.nombre}</span>
            <span className="font-titulo text-[1.2cqw] leading-none text-oro">{e.toques[j.codigo] ? `💥 ${e.toques[j.codigo]}` : ' '}</span>
          </li>
        ))}
      </ul>
      <AnimatePresence>
        {resuelta &&
          golpes.map((codigo, i) => {
            const j = e.jugadores.find((x) => x.codigo === codigo)
            if (!j) return null
            const sale = (MS.antesDeGolpear + i * MS.golpe) / 1000 - 0.42
            return (
              <motion.div
                key={`${e.asalto}-${codigo}`}
                className="absolute -translate-x-1/2"
                initial={{ left: `${puesto(codigo)}%`, bottom: '9%', scale: 1, opacity: 0 }}
                animate={{ left: `${JUANITO.x - 6}%`, bottom: `${JUANITO.y}%`, scale: [1, 1.9, 1.5], opacity: [0, 1, 1, 0], rotate: 360 }}
                transition={{ delay: Math.max(0, sale), duration: 0.5, ease: 'easeIn', opacity: { delay: Math.max(0, sale), duration: 0.62, times: [0, 0.1, 0.8, 1] } }}
              >
                <Ficha jugador={j} talla="h-[5cqw] w-[5cqw]" />
              </motion.div>
            )
          })}
        {resuelta &&
          golpes.slice(0, dados).map((codigo, i) => (
            <motion.span
              key={`pum-${e.asalto}-${codigo}`}
              className="absolute -translate-x-1/2 font-titulo text-[5cqw]"
              style={{ left: `${JUANITO.x - 8 + ((i * 37) % 14)}%`, bottom: `${JUANITO.y - 6 + ((i * 53) % 18)}%` }}
              initial={{ scale: 0.3, opacity: 1 }}
              animate={{ scale: 1.5, opacity: 0, y: '-40%' }}
              transition={{ duration: 0.7 }}
            >
              💥
            </motion.span>
          ))}
      </AnimatePresence>
    </motion.div>
  )
}
