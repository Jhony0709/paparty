'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { sfx } from '@/lib/audio'
import { ARRANQUE, arranque, MEMORIA, mayoria, NIVELES_MEMORIA, presentes, pruebaActual, sinPlazo } from '@/lib/partida/motor'
import { FR } from '@/lib/edicion'
import { COLORES_MEMORIA, CUENTA, NOMBRE_SORPRESA, PROGRAMA, ROTULO, SUBRONDAS_PPT, type Prueba, type Trivia as TriviaP, enOrden, esDeMarcador, GESTOS, PUNTOS_GESTO, type DeMarcador } from '@/lib/partida/preguntas'
import type { Estado } from '@/lib/sala/mensajes'
import { tr } from '@/lib/textos'
import { Barra, COMPLICE, ENTRA, Ficha, Marco, rutaFicha, useAhora } from './piezas'

export const MANO: Record<string, string> = { piedra: '✊', papel: '✋', tijera: '✌️' }
const signo = (n: number) => (n > 0 ? `+${n}` : `${n}`)

/** Fila de jugadores de abajo: quién respondió ya y, al revelar, puntos y bono de dado */
function Jugadores({ e, extra }: { e: Estado; extra?: (codigo: string) => React.ReactNode }) {
  const revelada = e.fase === 'revelacion'
  const ancho = { width: `${Math.min(11, 88 / Math.max(1, e.jugadores.length))}cqw` }
  return (
    <ul className={`absolute bottom-[4%] left-[7%] right-[3%] flex items-end justify-center ${e.jugadores.length > 8 ? 'gap-[0.6cqw]' : 'gap-[2cqw]'}`}>
      {e.jugadores.map((j) => (
        <li key={j.codigo} style={ancho} className={`flex flex-col items-center gap-[0.5cqw] transition-opacity ${e.ausentes.includes(j.codigo) ? 'opacity-30' : ''}`}>
          {extra?.(j.codigo)}
          <motion.div animate={{ opacity: !revelada && e.votos[j.codigo] === undefined && !e.toques[j.codigo] ? 0.4 : 1 }}>
            <Ficha jugador={j} />
          </motion.div>
          <span className="w-full truncate text-center text-[1.6cqw] font-semibold text-crema">{j.nombre}</span>
          <div className="flex h-[2.6cqw] items-center gap-[0.5cqw]">
            {revelada && (
              <>
                <span className="font-titulo text-[1.8cqw] text-crema">{e.ganados[j.codigo] ?? 0}</span>
                {e.bonos[j.codigo] && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 1.2, type: 'spring', bounce: 0.6 }}
                    className="rounded-full bg-oro px-[0.7cqw] font-titulo text-[1.7cqw] text-noche"
                  >
                    +{e.bonos[j.codigo]} 🎲
                  </motion.span>
                )}
              </>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

function Memoria({ e }: { e: Estado }) {
  const ahora = useAhora(e.fase === 'pregunta')
  const empieza = (e.inicio ?? 0) - 500 - e.secuencia.length * MEMORIA.paso
  const paso = Math.floor((ahora - empieza) / MEMORIA.paso)
  const viendo = e.fase === 'pregunta' && ahora < (e.inicio ?? 0)
  // Cada color se enciende tres cuartos de su turno, para que dos iguales seguidos se distingan
  const encendido = viendo && paso >= 0 && paso < e.secuencia.length && (ahora - empieza) % MEMORIA.paso < MEMORIA.paso * 0.75 ? e.secuencia[paso] : -1
  return (
    <>
      <div className="mt-[1.6cqw] grid grid-cols-2 gap-[1cqw]">
        {COLORES_MEMORIA.map((color, i) => (
          <div
            key={color}
            className="h-[8cqw] w-[15cqw] rounded-[1.4cqw] border-[0.4cqw] border-crema transition-[opacity,scale] duration-100"
            style={{ background: color, opacity: encendido === i ? 1 : 0.22, scale: encendido === i ? '1.06' : '1' }}
          />
        ))}
      </div>
      <p className="mt-[0.8cqw] text-[2cqw] font-semibold text-crema/85">
        {e.fase === 'revelacion' ? tr('La secuencia era:') : viendo ? tr('Miren bien… {n} de {m}', { n: Math.min(e.secuencia.length, Math.max(0, paso + 1)), m: e.secuencia.length }) : tr('¡Repítanla en el celular!')}
      </p>
      {e.fase === 'revelacion' && (
        <div className="mt-[0.8cqw] flex gap-[0.8cqw]">
          {e.secuencia.map((c, i) => (
            <span key={i} className="h-[2.2cqw] w-[2.2cqw] rounded-full border-[0.3cqw] border-crema" style={{ background: COLORES_MEMORIA[c] }} />
          ))}
        </div>
      )}
    </>
  )
}

/** Nada se mueve hasta que quien presenta termina de hablar. En la de verdad, además, cada dibujo descansa a ratos: hay que mirar con calma */
function Observa({ e }: { e: Estado }) {
  const ahora = useAhora(e.fase === 'pregunta', 100)
  const moviendo = e.fase === 'revelacion' || ahora >= (e.inicio ?? 0)
  const mueve = !moviendo ? '' : e.ensayo ? 'tiembla' : 'tiembla-a-ratos'
  return (
    <div className="mt-[0.9cqw] grid gap-[0.25cqw]" style={{ gridTemplateColumns: `repeat(${Math.round(Math.sqrt(e.rejilla.length))}, 1fr)` }}>
      {e.rejilla.map((emoji, i) => {
        const quieto = i === e.objetivo
        return (
          <div
            key={i}
            className={`flex h-[3.1cqw] w-[4.6cqw] items-center justify-center rounded-[0.7cqw] text-[2.3cqw] ${
              e.fase === 'revelacion' && quieto ? 'bg-oro' : 'bg-crema/15'
            }`}
          >
            <span
              className={quieto ? '' : mueve}
              style={e.ensayo ? { animationDelay: `${-(i * 137) % 900}ms`, animationDuration: `${700 + ((i * 53) % 400)}ms` } : { animationDelay: `${-((i * 617) % 3000)}ms`, animationDuration: `${2600 + ((i * 271) % 1200)}ms` }}
            >
              {emoji}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** Opciones de un quiz, en el orden barajado de esta partida. `revelada`: ya se enseña cuál era y cuántos la eligieron */
export function Trivia({ e, p, revelada = e.fase === 'revelacion', estrecho = false }: { e: Estado; p: TriviaP; revelada?: boolean; estrecho?: boolean }) {
  const votos = (i: number) => Object.values(e.votos).filter((v) => Number(v) === i).length
  const orden = enOrden(p, e.orden)
  // Cuando lo que se elige es una foto, las cuatro van en fila con su letra
  if (p.fotos?.length) {
    return (
      <ol className={`mt-[1.6cqw] grid grid-cols-4 gap-[1.4cqw] ${estrecho ? 'w-full' : 'w-[86%]'}`}>
        {orden.map((i, puesto) => (
          <motion.li
            key={i}
            animate={{ opacity: revelada && i !== p.correcta ? 0.35 : 1, scale: revelada && i === p.correcta ? 1.06 : 1 }}
            transition={ENTRA}
            className="flex flex-col items-center gap-[0.5cqw]"
          >
            <Marco className="w-full">
              <img src={p.fotos![i]} alt="" className={`w-full object-cover ${estrecho ? 'h-[13.5cqw]' : 'h-[19cqw]'}`} />
            </Marco>
            <span className={`rounded-full px-[1.2cqw] text-center font-titulo ${p.rotulos ? 'whitespace-nowrap text-[1.35cqw]' : 'text-[2cqw]'} leading-tight text-noche ${revelada && i === p.correcta ? 'bg-oro' : 'bg-crema'}`}>
              {'ABCD'[puesto]}
              {p.rotulos && ` · ${tr(p.opciones[i])}`}
              {revelada && ` · ${votos(i)}`}
            </span>
          </motion.li>
        ))}
      </ol>
    )
  }
  // Con opciones largas, más ancho y letra algo menor, para no llegar a los jugadores de abajo
  const largas = !estrecho && !p.imagen && p.opciones.some((o) => o.length > 45)
  return (
    <div className={`flex items-center justify-center gap-[2.4cqw] ${largas ? 'ml-[6%] mt-[1.2cqw] w-[74%]' : `mt-[2.2cqw] ${estrecho ? 'w-full' : p.imagen ? 'w-[88%]' : 'w-[68%]'}`}`}>
      {p.imagen && (
        <Marco className="shrink-0">
          <img src={p.imagen} alt="" className={`object-cover ${estrecho ? 'h-[16cqw] max-w-[17cqw]' : 'h-[21cqw] max-w-[34cqw]'}`} />
        </Marco>
      )}
      <ol className={`grid flex-1 gap-[1cqw] ${p.imagen ? 'grid-cols-1' : 'grid-cols-2'}`}>
        {orden.map((i, puesto) => (
          <motion.li
            key={i}
            animate={{ opacity: revelada && i !== p.correcta ? 0.35 : 1, scale: revelada && i === p.correcta ? 1.04 : 1 }}
            transition={ENTRA}
            className={`flex items-center gap-[1.2cqw] rounded-[1cqw] px-[1.4cqw] text-left text-noche ${p.imagen || estrecho ? 'py-[0.5cqw]' : 'py-[0.8cqw]'} ${revelada && i === p.correcta ? 'bg-oro' : 'bg-crema'}`}
          >
            <span className={`font-titulo ${estrecho ? 'text-[2.2cqw]' : 'text-[2.8cqw]'}`}>{'ABCD'[puesto]}</span>
            <span className={`flex-1 font-semibold leading-tight ${estrecho ? 'text-[1.5cqw]' : p.imagen || largas ? 'text-[1.8cqw]' : 'text-[2.1cqw]'}`}>{p.opciones[i]}</span>
            {revelada && <span className="font-titulo text-[2.2cqw]">{votos(i)}</span>}
          </motion.li>
        ))}
      </ol>
    </div>
  )
}

function Ppt({ e }: { e: Estado }) {
  const ahora = useAhora(e.fase === 'pregunta')
  const pausa = e.fase === 'pregunta' && ahora < (e.inicio ?? 0)
  return (
    <p className="mt-[3cqw] font-titulo text-[4cqw] text-oro">
      {e.fase === 'revelacion'
        ? tr('Resultado final')
        : pausa && e.subronda > 0
          ? tr('Así quedó la ronda {n}', { n: e.subronda })
          : tr('Ronda {n} de {m}: elijan en el celular', { n: e.subronda + 1, m: SUBRONDAS_PPT })}
    </p>
  )
}

/** A ojo: una regla con el rango; al revelar, dónde cayó cada uno y dónde está el número bueno */
function Estima({ e, p }: { e: Estado; p: Extract<Prueba, { tipo: 'estima' }> }) {
  const revelada = e.fase === 'revelacion'
  const en = (n: number) => `${((Math.min(p.max, Math.max(p.min, n)) - p.min) / (p.max - p.min)) * 100}%`
  const tiros = e.jugadores.filter((j) => e.votos[j.codigo] !== undefined).sort((a, b) => Number(e.votos[a.codigo]) - Number(e.votos[b.codigo]))
  return (
    <div className="relative mt-[9cqw] h-[10cqw] w-[70%]">
      <div className="absolute inset-x-0 top-1/2 h-[1.2cqw] -translate-y-1/2 rounded-full bg-crema/25" />
      <span className="absolute left-0 top-[70%] font-titulo text-[2cqw] text-crema/70">{p.min}</span>
      <span className="absolute right-0 top-[70%] font-titulo text-[2cqw] text-crema/70">{p.max}</span>
      {revelada &&
        tiros.map((j, i) => (
          <motion.div
            key={j.codigo}
            className="absolute top-1/2 flex -translate-x-1/2 flex-col items-center"
            style={{ left: en(Number(e.votos[j.codigo])) }}
            initial={{ opacity: 0, y: '-260%' }}
            animate={{ opacity: 1, y: i % 2 ? '-185%' : '-130%' }}
            transition={{ ...ENTRA, delay: 0.25 * i }}
          >
            <span className="font-titulo text-[1.7cqw] text-crema">{e.votos[j.codigo]}</span>
            <Ficha jugador={j} talla="h-[3.4cqw] w-[3.4cqw]" />
            <span className="h-[1.6cqw] w-[0.3cqw] bg-crema/70" />
          </motion.div>
        ))}
      {revelada && (
        <motion.div
          className="absolute top-1/2 flex -translate-x-1/2 flex-col items-center"
          style={{ left: en(p.correcta) }}
          initial={{ opacity: 0, scale: 0.3 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 * tiros.length + 0.6, type: 'spring', bounce: 0.55 }}
        >
          <span className="h-[2.2cqw] w-[2.2cqw] -translate-y-1/2 rounded-full border-[0.4cqw] border-crema bg-oro" />
          <span className="-mt-[0.4cqw] rounded-[0.8cqw] bg-oro px-[1.2cqw] font-titulo text-[3cqw] text-noche">
            {p.correcta} {p.unidad ?? ''}
          </span>
        </motion.div>
      )}
      {!revelada && (
        <p className="absolute inset-x-0 -top-[5cqw] text-center font-titulo text-[3cqw] text-oro">
          {tr('Entre {a} y {b}{unidad}: muevan la barra en el celular', { a: p.min, b: p.max, unidad: p.unidad ? ` ${p.unidad}` : '' })}
        </p>
      )}
    </div>
  )
}

/** Minijuegos de marcador (pulso, agitar, soplar, equilibrio, caras): cada ficha sube por su escalera según la cifra que lleva */
function Marcador({ e, p }: { e: Estado; p: Extract<Prueba, { tipo: DeMarcador }> }) {
  const ahora = useAhora(e.fase === 'pregunta', 100)
  const techo = Math.max(p.tipo === 'cara' ? 5 * PUNTOS_GESTO : 30, ...Object.values(e.toques))
  // Soplar y equilibrio se miden en décimas de segundo; en las caras cuenta cuántos gestos van
  const cifra = (n: number) => (p.tipo === 'sopla' || p.tipo === 'equilibrio' ? `${(n / 10).toFixed(1)} s` : p.tipo === 'cara' ? `${Math.round(n / PUNTOS_GESTO)} 😁` : n)
  const antes = e.fase === 'pregunta' && ahora < (e.inicio ?? 0)
  const queda = Math.max(0, Math.ceil(((e.limite ?? 0) - ahora) / 1000))
  return (
    <>
      <p className="mt-[0.6cqw] font-titulo text-[2.6cqw] text-oro">{e.fase === 'revelacion' ? tr('¡Tiempo!') : antes ? tr('Preparados…') : tr('¡Denle, denle! {n}', { n: queda })}</p>
      {p.tipo === 'cara' && (
        <ol className="flex justify-center gap-[1.4cqw]">
          {/* Cada celular va por su gesto: aquí se enseñan los que pueden salir */}
          {GESTOS.map((g) => (
            <li key={g.emoji} className="flex w-[9cqw] flex-col items-center rounded-[1cqw] bg-crema/10 py-[0.3cqw]">
              <span className="text-[3.4cqw] leading-tight">{g.emoji}</span>
              <span className="text-[1.1cqw] font-semibold text-crema">{g.nombre}</span>
            </li>
          ))}
        </ol>
      )}
      <ul className={`mt-[0.8cqw] flex items-end justify-center gap-[2.2cqw] ${p.tipo === 'cara' ? 'h-[13.5cqw]' : 'h-[19cqw]'}`}>
        {e.jugadores.map((j) => {
          const n = e.toques[j.codigo] ?? 0
          return (
            <li key={j.codigo} className="relative h-full w-[5cqw]">
              <img src="/arte/tablero/escalera.webp" alt="" className="absolute inset-x-[22%] bottom-0 h-full w-[56%] opacity-80" />
              <motion.div className="absolute inset-x-0 flex flex-col items-center" animate={{ bottom: `${(n / techo) * 68}%` }} transition={{ type: 'spring', stiffness: 220, damping: 22 }}>
                <span className="whitespace-nowrap font-titulo text-[1.8cqw] text-crema [text-shadow:0_0.15cqw_0.3cqw_#000]">{cifra(n)}</span>
                <Ficha jugador={j} talla="h-[4cqw] w-[4cqw]" />
              </motion.div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/** Pantalla del minijuego en curso y de su resultado */
export function VistaPrueba({ e }: { e: Estado }) {
  const p = pruebaActual(e)
  const ahora = useAhora(e.fase === 'pregunta', 250)
  const hablando = e.fase === 'pregunta' && ahora < (e.inicio ?? 0) && p.tipo !== 'memoria' && !(p.tipo === 'ppt' && e.subronda > 0)
  // En piedra, papel o tijera se enseñan las manos de la subronda que acaba de cerrarse
  const manos = p.tipo !== 'ppt' ? null : e.fase === 'revelacion' || ahora < (e.inicio ?? 0) ? e.manos : null
  // «3, 2, 1» antes de cada juego con reloj
  const hasta = arranque(e, p)
  const cuenta = hasta !== null && hasta > ahora && hasta - ahora <= ARRANQUE ? Math.ceil((hasta - ahora) / 1000) : 0
  const ya = hasta !== null && ahora >= hasta && ahora - hasta < 700
  useEffect(() => {
    if (cuenta) sfx('tic')
  }, [cuenta])
  useEffect(() => {
    if (ya) sfx('ya')
  }, [ya])
  // Zona segura: con fotos, todo se corre a la derecha de la esquina donde está quien presenta, para que no las tape
  const conFoto = p.tipo === 'trivia' && Boolean(p.imagen || p.fotos?.length)
  return (
    <motion.div
      className={`absolute inset-0 flex flex-col items-center pt-[5%] text-center ${conFoto ? 'pl-[18%] pr-[5%]' : 'px-[6%]'}`}
      initial={{ opacity: 0, y: '3%' }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={ENTRA}
    >
      {e.ensayo ? (
        <p className="rounded-full bg-oro px-[1.6cqw] py-[0.2cqw] font-titulo text-[2cqw] text-noche">{tr('Práctica · {juego} · no cuenta', { juego: ROTULO[p.tipo] })}</p>
      ) : (
        <p className="text-[2.2cqw] font-semibold text-oro">
          {tr('Ronda {n} de {m}', { n: e.pregunta + 1, m: PROGRAMA.length })} · {ROTULO[p.tipo]}
          {p.tipo === 'memoria' && ` · ${[tr('Nivel fácil'), tr('Nivel medio'), tr('Nivel difícil')][Math.min(e.subronda, NIVELES_MEMORIA - 1)]}`}
        </p>
      )}
      <h2 className={`mt-[0.8cqw] font-titulo leading-tight text-crema ${p.texto.length > 34 ? 'text-[3.6cqw]' : 'text-[4.6cqw]'}`}>{p.texto}</h2>
      {e.fase === 'pregunta' && e.inicio !== null && e.limite !== null && !sinPlazo(e) && (
        <div className="mt-[1.6cqw] flex w-full justify-center">
          <Barra inicio={e.inicio} limite={e.limite} />
        </div>
      )}
      {e.fase === 'pregunta' && sinPlazo(e) && (
        <p className="mt-[1cqw] text-[1.9cqw] font-semibold text-crema/80">
          {hablando ? tr('Escuchen la pregunta…') : tr('Sin afán: han respondido {n} de {m}', { n: presentes(e).filter((j) => e.votos[j.codigo]).length, m: presentes(e).length })}
        </p>
      )}
      {hablando && !sinPlazo(e) && !esDeMarcador(p) && <p className="mt-[1cqw] font-titulo text-[2.2cqw] text-oro">{tr('Atentos a la explicación…')}</p>}
      {p.tipo === 'memoria' && <Memoria e={e} />}
      {p.tipo === 'observa' && <Observa e={e} />}
      {p.tipo === 'trivia' && <Trivia e={e} p={p} />}
      {p.tipo === 'ppt' && <Ppt e={e} />}
      {p.tipo === 'estima' && <Estima e={e} p={p} />}
      {esDeMarcador(p) && <Marcador e={e} p={p} />}
      <Jugadores
        e={e}
        extra={(codigo) => (manos ? <span className="text-[4.4cqw] leading-none">{MANO[manos[codigo]] ?? '💤'}</span> : null)}
      />
      <AnimatePresence>
        {(cuenta > 0 || ya) && (
          <motion.p
            key={ya ? 'ya' : cuenta}
            className="pointer-events-none absolute left-1/2 top-[46%] z-10 whitespace-nowrap font-titulo leading-none text-oro [-webkit-text-stroke:0.35cqw_var(--color-noche)] [paint-order:stroke_fill]"
            style={{ fontSize: ya ? '11cqw' : '16cqw', x: '-50%', y: '-50%' }}
            initial={{ scale: 2.2, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            {ya ? tr('¡YA!') : cuenta}
          </motion.p>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

// Dónde va cada punto en una cara de dado, en una rejilla de 3 × 3
const PUNTOS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }

function Cara({ valor, apagada }: { valor: number; apagada?: boolean }) {
  return (
    <div
      className={`grid h-[6.2cqw] w-[6.2cqw] grid-cols-3 grid-rows-3 gap-[0.35cqw] rounded-[1.3cqw] border-[0.3cqw] border-[#d9c7a3] bg-crema p-[0.85cqw] shadow-[inset_0_-0.5cqw_0_rgba(0,0,0,0.12),0_0.5cqw_0.8cqw_rgba(0,0,0,0.35)] ${apagada ? 'opacity-55' : ''}`}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={`rounded-full ${PUNTOS[valor].includes(i) ? 'bg-[#0f6b63] shadow-[inset_0_0.15cqw_0.2cqw_rgba(0,0,0,0.4)]' : ''}`} />
      ))}
    </div>
  )
}

/** Un dado: da tumbos cambiando de cara hasta que su jugador tira; entonces cae, rebota y enseña el total */
function Dado({ valor, bono, orden }: { valor?: number; bono?: number; orden: number }) {
  // Mientras rueda, cada dado va a su ritmo para que no cambien todos a la vez
  const ahora = useAhora(valor === undefined, 110)
  if (valor === undefined) {
    return (
      <motion.div
        animate={{ rotate: [-9, 9, -9], y: ['0%', '-10%', '0%'] }}
        transition={{ duration: 0.5 + (orden % 3) * 0.07, repeat: Infinity, ease: 'easeInOut' }}
      >
        <Cara valor={1 + ((Math.floor(ahora / 110) + orden * 5) % 6)} apagada />
      </motion.div>
    )
  }
  return (
    <motion.div
      className="relative"
      initial={{ y: '-260%', rotate: -540, scale: 1.5 }}
      animate={{ y: ['-260%', '0%', '-28%', '0%', '-8%', '0%'], rotate: [-540, 0, 12, 0, -4, 0], scale: [1.5, 1, 1.05, 1, 1, 1] }}
      transition={{ duration: 0.95, times: [0, 0.42, 0.6, 0.78, 0.9, 1], ease: 'easeOut' }}
    >
      <motion.span
        className="absolute inset-[-18%] rounded-full bg-oro/70 blur-[0.8cqw]"
        initial={{ opacity: 0, scale: 0.4 }}
        animate={{ opacity: [0, 0.9, 0], scale: [0.4, 1.5, 1.9] }}
        transition={{ delay: 0.38, duration: 0.6 }}
      />
      <div className="relative">
        <Cara valor={valor} />
      </div>
      {bono ? (
        <motion.span
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 8 }}
          transition={{ delay: 0.9, type: 'spring', bounce: 0.6 }}
          className="absolute -right-[1.6cqw] -top-[1.2cqw] rounded-full border-[0.2cqw] border-noche bg-oro px-[0.6cqw] font-titulo text-[1.7cqw] leading-tight text-noche"
        >
          +{bono}
        </motion.span>
      ) : null}
    </motion.div>
  )
}

/** Tira de dados sobre el tablero: lo que sacó cada uno, su bono y cuánto avanza */
export function Dados({ e }: { e: Estado }) {
  return (
    <ul className="absolute inset-x-[9%] top-[2.5%] flex justify-center gap-[1.4cqw]">
      {e.jugadores.map((j, i) => {
        const dado = e.dados[j.codigo]
        const bono = e.bonos[j.codigo]
        const empuje = e.empuje[j.codigo] ?? 0
        return (
          <li key={j.codigo} className="flex w-[9.4cqw] flex-col items-center gap-[0.5cqw]">
            {e.pausa.includes(j.codigo) || dado === 0 ? (
              <span className="flex h-[6cqw] items-center text-[4.4cqw] leading-none">💃</span>
            ) : (
              <Dado key={dado ?? 'rodando'} valor={dado} bono={bono} orden={i} />
            )}
            <span className="h-[2cqw] font-titulo text-[1.5cqw] text-oro [text-shadow:0_0.15cqw_0.3cqw_#000,0_0_0.6cqw_#000]">
              {e.pausa.includes(j.codigo) || dado === 0 ? (
                <span className="whitespace-nowrap">{tr('pasa turno')}</span>
              ) : dado ? (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }}>
                  {tr('avanza {n}', { n: dado + (bono ?? 0) + empuje })}
                </motion.span>
              ) : bono ? (
                tr('+{n} de bono', { n: bono })
              ) : (
                ''
              )}
            </span>
            <span className="max-w-full truncate rounded-full bg-noche/85 px-[0.7cqw] text-center text-[1.3cqw] font-semibold text-crema">{j.nombre}</span>
            {empuje > 0 && <span className="whitespace-nowrap rounded-full bg-oro px-[0.7cqw] font-titulo text-[1.2cqw] text-noche">🚀 +{empuje}</span>}
          </li>
        )
      })}
    </ul>
  )
}

/** Cartel de la sorpresa: qué pasa y, cuando se resuelve, a quién le tocó */
/** `alElegir`: en «Decide Nina» las fichas se pueden tocar en la tele; sin código es «a nadie» */
export function Sorpresa({ e, alElegir }: { e: Estado; alElegir?: (codigo?: string) => void }) {
  const sorpresa = PROGRAMA[e.pregunta].sorpresa
  const ahora = useAhora(e.fase === 'sorpresa')
  if (!sorpresa) return null
  const resuelta = e.fase === 'camino'
  const nombre = (codigo: string) => e.jugadores.find((j) => j.codigo === codigo)?.nombre
  const cambios = Object.entries(e.ganados)
  const elige = sorpresa.tipo === 'elige' ? sorpresa : null
  // Qué hace Juanito al resolverse: lo suyo, o lo que le mande Nina
  const golpe = sorpresa.tipo === 'villano-atras' ? 'sopla' : sorpresa.tipo === 'villano-adelante' ? 'embiste' : elige?.juanito
  const elegidos = mayoria(e.votos)
  const espera = sorpresa.tipo === 'reflejo' && ahora < (e.inicio ?? 0)
  const que = {
    'villano-atras': tr('Le sopla la velita a quien va de primero: tres casillas atrás.'),
    'villano-adelante': tr('Embiste a quien va de último y lo manda volando: tres casillas adelante.'),
    reflejo: espera ? tr('Esperen la señal… quien toque antes, pierde.') : tr('¡YA! ¡Toquen el celular!'),
    zancadilla: tr('Elijan en el celular a quién le meten el pie. El más elegido retrocede dos.'),
    sino: sorpresa.tipo === 'sino' ? sorpresa.texto : '',
    // En francés el signo va tras un espacio: que no se quede solo en otra línea
    elige: sorpresa.tipo === 'elige' ? sorpresa.texto.replace(/ ([?!])/g, '\u00a0$1') : '',
    cuenta: tr('Sigan contando en la cabeza y toquen el celular justo en el cero. ¡Gana quien más se acerque!'),
  }[sorpresa.tipo]
  // Cuenta regresiva: el reloj se ve los primeros segundos y luego se esconde
  const falta = sorpresa.tipo === 'cuenta' ? sorpresa.segundos - Math.max(0, ahora - (e.inicio ?? ahora)) / 1000 : 0
  const seVe = sorpresa.tipo === 'cuenta' && falta > sorpresa.segundos - CUENTA.visible
  const decimas = (ms: string) => `${Number(ms) > 0 ? '+' : '−'}${(Math.abs(Number(ms)) / 1000).toFixed(2).replace('.', ',')} s`
  const toques = Object.entries(e.votos).sort((a, b) => Math.abs(Number(a[1])) - Math.abs(Number(b[1])))
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={ENTRA}
      className="absolute inset-x-[10%] top-[2.5%] flex flex-col items-center rounded-[1.6cqw] border-[0.4cqw] border-noche bg-crema px-[2cqw] py-[1cqw] text-center text-noche"
    >
      {golpe && !(FR && elige) && (
        <motion.img
          key={resuelta ? 'ataca' : 'llega'}
          src={`/arte/juanito/${resuelta ? golpe : 'reposo'}.webp`}
          alt=""
          initial={{ opacity: 0, x: '-40%', rotate: -8 }}
          animate={{ opacity: 1, x: 0, rotate: 0 }}
          transition={{ type: 'spring', bounce: 0.5, duration: 0.7 }}
          className="absolute -left-[9cqw] top-[10%] h-[19cqw] drop-shadow-[0_0.6cqw_0.6cqw_rgba(0,0,0,0.4)]"
        />
      )}
      {/* En la edición francesa Juanito no va solo: lo acompaña la niña de la familia */}
      {FR && sorpresa.tipo.startsWith('villano') && (
        <motion.img
          src={rutaFicha(COMPLICE)}
          alt=""
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', bounce: 0.5, duration: 0.7, delay: 0.25 }}
          className={`absolute ${golpe ? '-left-[4.5cqw] top-[10.5cqw]' : '-left-[2.5cqw] top-[3.4cqw]'} h-[8cqw] w-[8cqw] rounded-full border-[0.5cqw] border-crema bg-crema object-cover drop-shadow-[0_0.5cqw_0.5cqw_rgba(0,0,0,0.4)]`}
        />
      )}
      <p className={`font-titulo text-[3.4cqw] leading-tight ${!resuelta && sorpresa.tipo === 'reflejo' && !espera ? 'text-acento' : ''}`}>
        {NOMBRE_SORPRESA[sorpresa.tipo]}
      </p>
      {resuelta ? (
        <p className="text-[2cqw] font-semibold">
          {elige?.pausa && cambios.length
            ? tr('{nombre} se pavonea… ¡y se le olvida tirar el dado en la próxima ronda!', { nombre: nombre(cambios[0][0]) ?? '' })
            : cambios.length ? cambios.map(([codigo, n]) => `${nombre(codigo)} ${signo(n)}`).join(' · ') : tr('Esta vez nadie se mueve.')}
        </p>
      ) : (
        <>
          <p className={elige ? 'font-titulo text-[2.4cqw] leading-tight text-acento' : 'text-[2cqw] font-semibold'}>{que}</p>
          {elige && (
            <p className="mt-[0.2cqw] text-[1.6cqw] font-semibold opacity-80">
              {elige.efecto ?? (elige.casillas > 0 ? tr('Avanza {n} casillas.', { n: elige.casillas }) : tr('Retrocede {n} casillas.', { n: -elige.casillas }))}
            </p>
          )}
        </>
      )}
      {sorpresa.tipo === 'elige' && !resuelta && (
        <div className="mt-[0.8cqw] flex flex-wrap items-start justify-center gap-[1cqw]">
          {e.jugadores.map((j) => (
            <button key={j.codigo} onClick={() => alElegir?.(j.codigo)} className="flex w-[8cqw] flex-col items-center gap-[0.3cqw] transition-transform duration-75 hover:scale-105 active:scale-95">
              <Ficha jugador={j} talla="h-[5.6cqw] w-[5.6cqw]" />
              <span className="w-full truncate text-[1.3cqw] font-semibold">{j.nombre}</span>
            </button>
          ))}
          <button onClick={() => alElegir?.()} className="self-center rounded-full bg-noche/15 px-[1.2cqw] py-[0.5cqw] text-[1.3cqw] font-semibold">
            {tr('A nadie')}
          </button>
        </div>
      )}
      {sorpresa.tipo === 'cuenta' && !resuelta && (
        <p className={`font-titulo leading-none ${seVe ? 'text-[9cqw] text-acento' : 'text-[7cqw] text-noche/40'}`}>{seVe ? Math.ceil(falta) : '¿ ?'}</p>
      )}
      {sorpresa.tipo === 'cuenta' && resuelta && toques.length > 0 && (
        <p className="text-[1.6cqw]">{toques.map(([codigo, ms]) => `${nombre(codigo)} ${decimas(ms)}`).join(' · ')}</p>
      )}
      {!resuelta && sorpresa.tipo === 'zancadilla' && elegidos.length > 0 && (
        <p className="text-[1.5cqw] opacity-70">{tr('Ya eligieron {n}', { n: Object.keys(e.votos).length })}</p>
      )}
      {!resuelta && sorpresa.tipo !== 'cuenta' && sorpresa.tipo !== 'elige' && e.inicio !== null && e.limite !== null && !espera && (
        <div className="mt-[0.6cqw] flex w-full justify-center [&>div]:bg-noche/20">
          <Barra inicio={e.inicio} limite={e.limite} />
        </div>
      )}
    </motion.div>
  )
}
