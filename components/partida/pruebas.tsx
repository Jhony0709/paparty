'use client'

import { motion } from 'motion/react'
import { MEMORIA, mayoria, presentes, pruebaActual, sinReloj } from '@/lib/partida/motor'
import { COLORES_MEMORIA, LADO_REJILLA, NOMBRE_SORPRESA, PROGRAMA, ROTULO, SUBRONDAS_PPT, type Prueba, esDeMarcador, GESTOS, PUNTOS_GESTO, type DeMarcador } from '@/lib/partida/preguntas'
import type { Estado } from '@/lib/sala/mensajes'
import { tr } from '@/lib/textos'
import { Barra, ENTRA, Ficha, useAhora } from './piezas'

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

function Observa({ e }: { e: Estado }) {
  return (
    <div className="mt-[1.4cqw] grid gap-[0.7cqw]" style={{ gridTemplateColumns: `repeat(${LADO_REJILLA}, 1fr)` }}>
      {e.rejilla.map((emoji, i) => {
        const quieto = i === e.objetivo
        return (
          <div
            key={i}
            className={`flex h-[4.9cqw] w-[8.6cqw] items-center justify-center rounded-[1cqw] text-[3.1cqw] ${
              e.fase === 'revelacion' && quieto ? 'bg-oro' : 'bg-crema/15'
            }`}
          >
            <span className={quieto ? '' : 'tiembla'} style={{ animationDelay: `${-(i * 137) % 900}ms`, animationDuration: `${700 + ((i * 53) % 400)}ms` }}>
              {emoji}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function Trivia({ e, p }: { e: Estado; p: Extract<Prueba, { tipo: 'trivia' }> }) {
  const revelada = e.fase === 'revelacion'
  return (
    <ol className="mt-[2.2cqw] grid w-[68%] grid-cols-2 gap-[1.1cqw]">
      {p.opciones.map((opcion, i) => (
        <motion.li
          key={opcion}
          animate={{ opacity: revelada && i !== p.correcta ? 0.35 : 1, scale: revelada && i === p.correcta ? 1.04 : 1 }}
          transition={ENTRA}
          className={`flex items-center gap-[1.2cqw] rounded-[1cqw] px-[1.6cqw] py-[0.8cqw] text-left text-noche ${revelada && i === p.correcta ? 'bg-oro' : 'bg-crema'}`}
        >
          <span className="font-titulo text-[2.8cqw]">{'ABCD'[i]}</span>
          <span className="flex-1 text-[2.1cqw] font-semibold leading-tight">{opcion}</span>
          {revelada && <span className="font-titulo text-[2.4cqw]">{Object.values(e.votos).filter((v) => Number(v) === i).length}</span>}
        </motion.li>
      ))}
    </ol>
  )
}

function Ppt({ e }: { e: Estado }) {
  const ahora = useAhora(e.fase === 'pregunta')
  const pausa = e.fase === 'pregunta' && ahora < (e.inicio ?? 0)
  return (
    <p className="mt-[3cqw] font-titulo text-[4cqw] text-oro">
      {e.fase === 'revelacion'
        ? tr('Resultado final')
        : pausa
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
  const techo = Math.max(p.tipo === 'cara' ? p.caras * PUNTOS_GESTO : 30, ...Object.values(e.toques))
  // Soplar y equilibrio se miden en décimas de segundo; en las caras cuenta cuántos gestos van
  const cifra = (n: number) => (p.tipo === 'sopla' || p.tipo === 'equilibrio' ? `${(n / 10).toFixed(1)} s` : p.tipo === 'cara' ? `${Math.min(p.caras, Math.floor(n / PUNTOS_GESTO))}/${p.caras}` : n)
  const antes = e.fase === 'pregunta' && ahora < (e.inicio ?? 0)
  const queda = Math.max(0, Math.ceil(((e.limite ?? 0) - ahora) / 1000))
  return (
    <>
      <p className="mt-[0.6cqw] font-titulo text-[2.6cqw] text-oro">{e.fase === 'revelacion' ? tr('¡Tiempo!') : antes ? tr('Preparados…') : tr('¡Denle, denle! {n}', { n: queda })}</p>
      {p.tipo === 'cara' && (
        <ol className="flex justify-center gap-[1.4cqw]">
          {e.secuencia.map((g, i) => (
            <li key={i} className="flex w-[9cqw] flex-col items-center rounded-[1cqw] bg-crema/10 py-[0.3cqw]">
              <span className="text-[3.4cqw] leading-tight">{GESTOS[g].emoji}</span>
              <span className="text-[1.1cqw] font-semibold text-crema">{GESTOS[g].nombre}</span>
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
  return (
    <motion.div
      className="absolute inset-0 flex flex-col items-center px-[6%] pt-[5%] text-center"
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
        </p>
      )}
      <h2 className={`mt-[0.8cqw] font-titulo leading-tight text-crema ${p.texto.length > 34 ? 'text-[3.6cqw]' : 'text-[4.6cqw]'}`}>{p.texto}</h2>
      {e.fase === 'pregunta' && e.inicio !== null && e.limite !== null && !sinReloj(p) && (
        <div className="mt-[1.6cqw] flex w-full justify-center">
          <Barra inicio={e.inicio} limite={e.limite} />
        </div>
      )}
      {e.fase === 'pregunta' && sinReloj(p) && (
        <p className="mt-[1cqw] text-[1.9cqw] font-semibold text-crema/80">
          {hablando ? tr('Escuchen la pregunta…') : tr('Sin afán: han respondido {n} de {m}', { n: presentes(e).filter((j) => e.votos[j.codigo]).length, m: presentes(e).length })}
        </p>
      )}
      {hablando && !sinReloj(p) && !esDeMarcador(p) && <p className="mt-[1cqw] font-titulo text-[2.2cqw] text-oro">{tr('Atentos a la explicación…')}</p>}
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
        return (
          <li key={j.codigo} className="flex w-[9.4cqw] flex-col items-center gap-[0.5cqw]">
            <Dado key={dado ?? 'rodando'} valor={dado} bono={bono} orden={i} />
            <span className="h-[2cqw] font-titulo text-[1.5cqw] text-oro [text-shadow:0_0.15cqw_0.3cqw_#000,0_0_0.6cqw_#000]">
              {dado ? (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }}>
                  {tr('avanza {n}', { n: dado + (bono ?? 0) })}
                </motion.span>
              ) : bono ? (
                tr('+{n} de bono', { n: bono })
              ) : (
                ''
              )}
            </span>
            <span className="max-w-full truncate rounded-full bg-noche/85 px-[0.7cqw] text-center text-[1.3cqw] font-semibold text-crema">{j.nombre}</span>
          </li>
        )
      })}
    </ul>
  )
}

/** Cartel de la sorpresa: qué pasa y, cuando se resuelve, a quién le tocó */
export function Sorpresa({ e }: { e: Estado }) {
  const sorpresa = PROGRAMA[e.pregunta].sorpresa
  const ahora = useAhora(e.fase === 'sorpresa')
  if (!sorpresa) return null
  const resuelta = e.fase === 'camino'
  const nombre = (codigo: string) => e.jugadores.find((j) => j.codigo === codigo)?.nombre
  const cambios = Object.entries(e.ganados)
  const elegidos = mayoria(e.votos)
  const espera = sorpresa.tipo === 'reflejo' && ahora < (e.inicio ?? 0)
  const que = {
    'villano-atras': tr('Le sopla la velita a quien va de primero: tres casillas atrás.'),
    'villano-adelante': tr('Embiste a quien va de último y lo manda volando: tres casillas adelante.'),
    reflejo: espera ? tr('Esperen la señal… quien toque antes, pierde.') : tr('¡YA! ¡Toquen el celular!'),
    zancadilla: tr('Elijan en el celular a quién le meten el pie. El más elegido retrocede dos.'),
    sino: sorpresa.tipo === 'sino' ? sorpresa.texto : '',
  }[sorpresa.tipo]
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={ENTRA}
      className="absolute inset-x-[10%] top-[2.5%] flex flex-col items-center rounded-[1.6cqw] border-[0.4cqw] border-noche bg-crema px-[2cqw] py-[1cqw] text-center text-noche"
    >
      {sorpresa.tipo.startsWith('villano') && (
        <motion.img
          key={resuelta ? 'ataca' : 'llega'}
          src={`/arte/juanito/${resuelta ? (sorpresa.tipo === 'villano-atras' ? 'sopla' : 'embiste') : 'reposo'}.webp`}
          alt=""
          initial={{ opacity: 0, x: '-40%', rotate: -8 }}
          animate={{ opacity: 1, x: 0, rotate: 0 }}
          transition={{ type: 'spring', bounce: 0.5, duration: 0.7 }}
          className="absolute -left-[9cqw] top-[10%] h-[19cqw] drop-shadow-[0_0.6cqw_0.6cqw_rgba(0,0,0,0.4)]"
        />
      )}
      <p className={`font-titulo text-[3.4cqw] leading-tight ${!resuelta && sorpresa.tipo === 'reflejo' && !espera ? 'text-acento' : ''}`}>
        {NOMBRE_SORPRESA[sorpresa.tipo]}
      </p>
      {resuelta ? (
        <p className="text-[2cqw] font-semibold">
          {cambios.length ? cambios.map(([codigo, n]) => `${nombre(codigo)} ${signo(n)}`).join(' · ') : tr('Esta vez nadie se mueve.')}
        </p>
      ) : (
        <p className="text-[2cqw] font-semibold">{que}</p>
      )}
      {!resuelta && sorpresa.tipo === 'zancadilla' && elegidos.length > 0 && (
        <p className="text-[1.5cqw] opacity-70">{Object.keys(e.votos).length} ya eligieron</p>
      )}
      {!resuelta && e.inicio !== null && e.limite !== null && !espera && (
        <div className="mt-[0.6cqw] flex w-full justify-center [&>div]:bg-noche/20">
          <Barra inicio={e.inicio} limite={e.limite} />
        </div>
      )}
    </motion.div>
  )
}
