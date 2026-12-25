'use client'

import { useEffect, useRef, useState } from 'react'
import { respuestaDe, ARRANQUE, arranque, casilla, clasificacion, ganadores, pruebaActual } from '@/lib/partida/motor'
import { BATALLA, COLORES_MEMORIA, MANOS, NOMBRE_SORPRESA, PROGRAMA, ROTULO, SUBRONDAS_PPT, enOrden, esDeMarcador, type Trivia } from '@/lib/partida/preguntas'
import { premiosDe } from '@/lib/partida/premios'
import { META, tramoDe } from '@/lib/partida/tablero'
import { abrirCanal, type Canal } from '@/lib/sala/canal'
import type { Estado } from '@/lib/sala/mensajes'
import { FICHAS, rutaFicha } from '@/components/partida/piezas'
import { mantenerDespierta } from '@/lib/util/despierta'
import { FR } from '@/lib/edicion'
import { tr } from '@/lib/textos'
import { pip } from '@/lib/toque'
import { FotoGanador } from './foto'
import { Regalo } from './regalo'
import { Agita, Cara, Equilibrio, liberarSensores, Sopla } from './sensores'

// La tele repite su estado cada 8 s: si pasa más de esto sin oírla, el celular vuelve a anunciarse
const SIN_TELE = 20000

const OPCION =
  'rounded-2xl border-4 border-crema px-4 py-5 font-titulo text-2xl transition-transform duration-150 active:scale-[0.97]'

const MANO: Record<string, string> = { piedra: '✊', papel: '✋', tijera: '✌️' }
const MIRA = <p className="text-xl opacity-80">{tr(tr('Mira la tele 👀'))}</p>

const ordinal = (n: number) => (FR ? (n === 1 ? '1er' : `${n}e`) : `${n}º`)

const MiCara = ({ avatar }: { avatar: number | null }) => <img src={rutaFicha(avatar ?? 1)} alt="" className="h-32 w-32 rounded-full border-4 border-crema bg-crema object-cover" />

/** Mientras se mueve el tablero: tu personaje y, al terminar, tu puesto y a quién persigues */
function MiPuesto({ e, codigo, visto }: { e: Estado; codigo: string; visto: boolean }) {
  const orden = clasificacion(e)
  const i = orden.findIndex((j) => j.codigo === codigo)
  if (i < 0) return null
  const mia = casilla(e, codigo)
  const delante = orden[i - 1]
  const detras = orden[1]
  const falta = delante ? casilla(e, delante.codigo) - mia : 0
  return (
    <>
      <img src={rutaFicha(orden[i].avatar ?? 1)} alt="" className="h-44 w-44 rounded-full border-8 border-crema bg-crema object-cover" />
      <div className={`flex flex-col items-center gap-2 transition-opacity duration-500 ${visto ? '' : 'opacity-0'}`} aria-hidden={!visto}>
        <p className="font-titulo text-6xl text-oro">{ordinal(i + 1)}</p>
        <p className="text-xl">{tr('Vas por {tramo}: casilla {n} de {m}', { tramo: tramoDe(mia).toLowerCase(), n: mia, m: META })}</p>
        <p className="rounded-3xl bg-crema px-5 py-2 font-titulo text-xl text-noche [text-wrap:balance]">
          {!delante
            ? detras && casilla(e, detras.codigo) < mia
              ? tr('¡Vas en cabeza! {nombre} te persigue a {n}', { nombre: detras.nombre, n: mia - casilla(e, detras.codigo) })
              : tr('¡Vas en cabeza, pero te pisan los talones!')
            : falta
              ? tr('Delante de ti: {nombre}, a {n}', { nombre: delante.nombre, n: falta })
              : tr('¡En la misma casilla que {nombre}!', { nombre: delante.nombre })}
        </p>
      </div>
    </>
  )
}

/** Botones de un quiz, en el mismo orden barajado que enseña la tele; se manda el índice original */
function Opciones({ p, orden, elegir }: { p: Trivia; orden: number[]; elegir: (i: number) => void }) {
  return (
    <div className={`grid w-full max-w-md gap-3 ${p.fotos ? 'grid-cols-2' : ''}`}>
      {enOrden(p, orden).map((i, puesto) => (
        <button key={i} onClick={() => elegir(i)} className={`${OPCION} flex items-center bg-crema text-left text-noche ${p.fotos ? 'flex-col gap-1 !px-2 !py-2' : ''}`}>
          <span className="mr-3 text-oro [-webkit-text-stroke:1px_var(--color-noche)]">{'ABCD'[puesto]}</span>
          {p.fotos?.[i] ? <img src={p.fotos[i]} alt={p.opciones[i]} className="h-28 w-full rounded-xl object-cover" /> : p.opciones[i]}
          {p.fotos?.[i] && p.rotulos && <span className="text-center text-base leading-tight">{p.opciones[i]}</span>}
        </button>
      ))}
    </div>
  )
}

/** Hora de la tele vista desde el celular. `desfase` = reloj del celular − reloj de la tele */
function useHoraTele(desfase: number) {
  const [ahora, setAhora] = useState(() => Date.now() - desfase)
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now() - desfase), 100)
    return () => clearInterval(id)
  }, [desfase])
  return ahora
}

/** A ojo: una barra para elegir la cantidad y un botón para enviarla */
function Estima({ min, max, unidad, enviar }: { min: number; max: number; unidad?: string; enviar: (a: string) => void }) {
  const [valor, setValor] = useState(Math.round((min + max) / 2))
  const mover = (n: number) => setValor((v) => Math.min(max, Math.max(min, v + n)))
  const paso = Math.max(1, Math.round((max - min) / 100))
  return (
    <>
      <p className="font-titulo text-7xl text-oro">{valor}</p>
      {unidad && <p className="-mt-4 text-xl opacity-80">{unidad}</p>}
      <input
        type="range"
        min={min}
        max={max}
        value={valor}
        onChange={(e) => setValor(Number(e.target.value))}
        aria-label={tr('Cantidad')}
        className="h-12 w-full max-w-md touch-pan-x accent-[var(--color-oro)]"
      />
      <div className="flex w-full max-w-md justify-between gap-3">
        {[-paso * 5, -1, 1, paso * 5].map((n) => (
          <button key={n} onClick={() => mover(n)} className="flex-1 rounded-2xl border-2 border-crema/60 py-3 font-titulo text-xl active:scale-95">
            {n > 0 ? `+${n}` : n}
          </button>
        ))}
      </div>
      <button onClick={() => enviar(String(valor))} className={`${OPCION} w-full max-w-md bg-acento`}>
        {tr('Enviar {n}', { n: valor })}
      </button>
    </>
  )
}

/** Tras la práctica: cuál era la respuesta y si este celular la acertó */
function Respuesta({ e, codigo }: { e: Estado; codigo: string }) {
  const r = respuestaDe(e)
  if (!r) return null
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-lg opacity-80">{tr('La respuesta era')}</p>
      {typeof r === 'string' ? (
        <p className="font-titulo text-3xl text-oro">{r}</p>
      ) : (
        <div className="flex gap-2">
          {r.map((c, i) => (
            <span key={i} className="h-8 w-8 rounded-full border-2 border-crema" style={{ background: COLORES_MEMORIA[c] }} />
          ))}
        </div>
      )}
      {pruebaActual(e).tipo !== 'memoria' && pruebaActual(e).tipo !== 'estima' && <p className="text-lg">{(e.ganados[codigo] ?? 0) > 0 ? tr('¡Acertaste! 🎉') : tr('Esta se te escapó 😅')}</p>}
    </div>
  )
}

/** Pulso: un botón enorme. Cuenta los toques aquí y manda el total cada poco, y una última vez al acabar */
function Pulso({ abierto, cerrado, enviar }: { abierto: boolean; cerrado: boolean; enviar: (n: number) => void }) {
  const [n, setN] = useState(0)
  const cuenta = useRef(0)
  const mandado = useRef(0)
  const manda = useRef(enviar)
  manda.current = enviar
  useEffect(() => {
    const soltar = () => {
      if (cuenta.current === mandado.current) return
      mandado.current = cuenta.current
      manda.current(cuenta.current)
    }
    const id = setInterval(soltar, 400)
    return () => {
      clearInterval(id)
      soltar()
    }
  }, [])
  return (
    <>
      <button
        disabled={!abierto || cerrado}
        // Un botón apagado sigue recibiendo `pointerdown`: sin mirarlo aquí, los toques de antes de empezar daban ventaja
        onPointerDown={() => abierto && !cerrado && setN(++cuenta.current)}
        className="flex aspect-square w-full max-w-xs touch-manipulation select-none flex-col items-center justify-center rounded-full border-8 border-crema bg-acento font-titulo text-5xl transition-transform duration-75 active:scale-90 disabled:opacity-50"
      >
        <span className="text-8xl">{n}</span>
        {cerrado ? tr('¡Tiempo!') : abierto ? tr('¡Dale!') : tr('Espera…')}
      </button>
      <p className="text-xl opacity-80">{abierto ? tr('Toca sin parar hasta que se acabe el tiempo.') : tr('Empieza cuando terminen de explicar.')}</p>
    </>
  )
}

/** Cuatro colores para repetir la secuencia. Se tocan tantos como tenga, acierte o no, y entonces se envía */
function Memoria({ secuencia, enviar }: { secuencia: number[]; enviar: (a: string) => void }) {
  const [entrada, setEntrada] = useState('')
  const tocar = (i: number) => {
    if (entrada.length >= secuencia.length) return
    const nueva = entrada + i
    setEntrada(nueva)
    if (nueva.length === secuencia.length) enviar(nueva)
  }
  return (
    <>
      <div className="grid w-full max-w-sm grid-cols-2 gap-3">
        {COLORES_MEMORIA.map((color, i) => (
          <button
            key={color}
            aria-label={`Color ${i + 1}`}
            onPointerDown={() => tocar(i)}
            className="aspect-[4/3] touch-manipulation rounded-3xl border-4 border-crema transition-transform duration-75 active:scale-95"
            style={{ background: color }}
          />
        ))}
      </div>
      {/* Lo que lleva tocado, sin decir si va bien: eso se ve al final en la tele */}
      <div className="flex gap-2">
        {secuencia.map((_, n) => (
          <span
            key={n}
            className="h-6 w-6 rounded-full border-2 border-crema"
            style={{ background: entrada[n] === undefined ? 'transparent' : COLORES_MEMORIA[Number(entrada[n])] }}
          />
        ))}
      </div>
      <p className="text-xl opacity-80">
        {tr('Toca {n} colores: llevas {m}', { n: secuencia.length, m: entrada.length })}
      </p>
    </>
  )
}

export function ElegirAvatar({ codigo, nombre, regalo, regaloImagen }: { codigo: string; nombre: string; regalo?: string; regaloImagen?: string }) {
  const [estado, setEstado] = useState<Estado | null>(null)
  const canal = useRef<Canal | null>(null)
  const [desfase, setDesfase] = useState(0)
  const [conectado, setConectado] = useState(true)
  const [oyeTele, setOyeTele] = useState(true)
  // Lo que este celular mandó y la tele aún no confirmó; se reenvía hasta verlo en el estado
  const [pendiente, setPendiente] = useState<{ tipo: 'voto' | 'avatar' | 'tirar'; valor: string; ronda: string } | null>(null)
  const ultimo = useRef(0)
  const actual = useRef<Estado | null>(null)

  useEffect(() => {
    const llegar = () => c.enviar({ tipo: 'llegada', codigo })
    const c = abrirCanal(
      (m) => {
        if (m.tipo !== 'estado') return
        ultimo.current = Date.now()
        actual.current = m.estado
        setOyeTele(true)
        setEstado(m.estado)
        if (m.ahora) setDesfase(Date.now() - m.ahora)
      },
      (si) => {
        setConectado(si)
        if (si) llegar()
      },
    )
    canal.current = c
    // Mientras la tele no lo tenga en su lista (o lo dé por ausente), o si lleva rato sin oírla, el celular se anuncia.
    // Si ya está dentro, basta un latido corto para que la tele sepa que sigue conectado
    let vuelta = 0
    const id = setInterval(() => {
      const e = actual.current
      const enLista = e?.jugadores.some((j) => j.codigo === codigo) && !e.ausentes.includes(codigo)
      const callada = Date.now() - ultimo.current > SIN_TELE
      if (callada && ultimo.current) setOyeTele(false)
      if (!enLista || callada) llegar()
      else if (++vuelta % 2 === 0) c.enviar({ tipo: 'aqui', codigo })
    }, 2500)
    // Al cerrar la pestaña avisa, para salir de la lista al momento
    const alSalir = () => c.enviar({ tipo: 'salida', codigo })
    window.addEventListener('pagehide', alSalir)
    // Al desbloquear el celular pide el estado al momento: pudo perderse cambios con la pantalla apagada
    const alVolver = () => {
      if (document.visibilityState === 'visible') llegar()
    }
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      clearInterval(id)
      window.removeEventListener('pagehide', alSalir)
      document.removeEventListener('visibilitychange', alVolver)
      c.cerrar()
    }
  }, [codigo])

  const mensaje = (tipo: 'voto' | 'avatar' | 'tirar', valor: string) =>
    tipo === 'voto'
      ? ({ tipo, codigo, a: valor } as const)
      : tipo === 'tirar'
        ? ({ tipo, codigo } as const)
        : ({ tipo, codigo, avatar: Number(valor) } as const)
  const ronda = estado ? `${estado.fase}-${estado.pregunta}-${estado.subronda}-${estado.ensayo}-${estado.asalto}` : ''
  const confirmado =
    !pendiente ||
    pendiente.ronda !== ronda ||
    (pendiente.tipo === 'voto'
      ? Boolean(estado?.votos[codigo])
      : pendiente.tipo === 'tirar'
        ? Boolean(estado?.dados[codigo])
        : Boolean(estado?.jugadores.find((j) => j.codigo === codigo)?.avatar))

  // Al cambiar de pantalla, lo mandado en la anterior ya no cuenta: una práctica repetida vuelve a pasar por las mismas
  // pantallas, y sin esto se reenviaría solo el «otra vez» (o la respuesta vieja) cada vez que se llega a ellas
  useEffect(() => {
    setPendiente((p) => (p && p.ronda !== ronda ? null : p))
  }, [ronda])

  useEffect(() => {
    if (!pendiente || confirmado) return
    const id = setInterval(() => canal.current?.enviar(mensaje(pendiente.tipo, pendiente.valor)), 2000)
    return () => clearInterval(id)
  }, [pendiente, confirmado, codigo])

  const mandar = (tipo: 'voto' | 'avatar' | 'tirar', valor = '') => {
    void mantenerDespierta()
    pip('toque')
    setPendiente({ tipo, valor, ronda })
    canal.current?.enviar(mensaje(tipo, valor))
  }
  const esperando = Boolean(pendiente && !confirmado)

  const yo = estado?.jugadores.find((j) => j.codigo === codigo)
  const miVoto = estado?.votos[codigo]
  const ronda0 = PROGRAMA[estado?.pregunta ?? 0]
  // Micrófono y cámara solo quedan encendidos entre la práctica y la ronda de verdad del mismo juego
  const conSensor = estado && (estado.fase === 'pregunta' || estado.fase === 'listos') ? `${estado.pregunta}` : ''
  useEffect(() => {
    if (!conSensor) return
    return liberarSensores
  }, [conSensor])
  const prueba = estado && ronda0 ? pruebaActual(estado) : ronda0
  const gano = estado?.ganados[codigo] ?? 0
  const tele = useHoraTele(desfase)
  const sorpresa = ronda0?.sorpresa
  const abierto = Boolean(estado?.inicio != null && tele >= estado.inicio)
  // «3, 2, 1» antes de cada juego con reloj, igual que en la tele
  const hasta = estado && estado.fase === 'pregunta' && PROGRAMA[estado.pregunta] ? arranque(estado, pruebaActual(estado)) : null
  const cuenta = hasta !== null && hasta > tele && hasta - tele <= ARRANQUE ? Math.ceil((hasta - tele) / 1000) : 0
  useEffect(() => {
    if (cuenta) pip('tic')
  }, [cuenta])
  const arranca = hasta !== null && tele >= hasta && tele - hasta < 600
  useEffect(() => {
    if (arranca) pip('ya')
  }, [arranca])
  // Al saberse el resultado, el celular también lo celebra o lo lamenta
  const resultado = estado?.fase === 'revelacion' ? ((estado.ganados[codigo] ?? 0) > 0 ? 'bien' : 'mal') : estado?.fase === 'batalla' && estado.golpes ? (estado.golpes.includes(codigo) ? 'bien' : 'mal') : null
  useEffect(() => {
    if (resultado) pip(resultado)
  }, [resultado, estado?.asalto, estado?.pregunta])
  const miCasilla = estado ? casilla(estado, codigo) : 0
  const puesto = estado ? clasificacion(estado).findIndex((j) => j.codigo === codigo) + 1 : 0

  return (
    <main
      className="relative flex min-h-dvh flex-col items-center justify-center gap-6 bg-noche p-6 text-center"
      onPointerDown={() => void mantenerDespierta()}
    >
      {estado && (!conectado || !oyeTele) && (
        <p className="absolute inset-x-4 top-4 rounded-full bg-acento px-4 py-2 text-base font-semibold">
          {conectado ? tr('No se oye la tele… esperando') : tr('Sin conexión… reconectando')}
        </p>
      )}
      {(!estado || !yo) && (
        <>
          <p className="font-titulo text-4xl">{tr('Hola, {nombre}', { nombre })}</p>
          <p className="text-xl opacity-80">{tr('Buscando la tele…')}</p>
        </>
      )}

      {estado && yo && estado.fase === 'sala' && (
        <>
          <p className="font-titulo text-4xl">{tr('Hola, {nombre}', { nombre })}</p>
          {yo.avatar ? <img src={rutaFicha(yo.avatar)} alt="" className="h-40 w-40 rounded-full border-4 border-crema bg-crema object-cover" /> : null}
          {yo.avatar ? (
            <p className="text-xl opacity-80">{estado.taller ? tr('Modo minijuegos: el juego se elige en la tele 👀') : tr('Listo. Ya estás en la sala de espera.')}</p>
          ) : esperando ? (
            <p className="text-xl opacity-80">{tr(tr('Enviando…'))}</p>
          ) : (
            <>
              <p className="text-xl opacity-80">{tr('Elige tu personaje.')}</p>
              <div className="grid w-full max-w-md grid-cols-3 gap-3">
                {FICHAS.map((n) => {
                  // Cada personaje es de un solo jugador mientras queden libres
                  const ocupado = estado.jugadores.some((j) => j.avatar === n && j.codigo !== codigo)
                  const quedan = FICHAS.some((f) => !estado.jugadores.some((j) => j.avatar === f))
                  return (
                    <button
                      key={n}
                      disabled={ocupado && quedan}
                      onClick={() => mandar('avatar', String(n))}
                      className="aspect-square overflow-hidden rounded-full border-4 border-crema bg-crema transition-transform duration-150 active:scale-[0.97] disabled:opacity-30"
                    >
                      <img src={rutaFicha(n)} alt={tr('Personaje {n}', { n })} className="h-full w-full object-cover" />
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </>
      )}

      {estado && yo && estado.fase === 'reglas' && (
        <>
          <p className="font-titulo text-4xl">{tr('Así se juega')}</p>
          <p className="text-xl opacity-80">{tr('Mira la tele: te están explicando las reglas 👀')}</p>
        </>
      )}

      {estado && yo && estado.fase === 'listos' && (
        <>
          <p className="rounded-full bg-oro px-4 py-1 font-titulo text-lg text-noche">{tr('Era de práctica: no contaba')}</p>
          <Respuesta e={estado} codigo={codigo} />
          {miVoto ? (
            <p className="font-titulo text-3xl">{tr('¡Listo! Esperando a los demás…')}</p>
          ) : (
            <button
              disabled={esperando}
              onClick={() => mandar('voto', 'listo')}
              className="flex aspect-square w-full max-w-xs touch-manipulation flex-col items-center justify-center rounded-[3rem] border-8 border-crema bg-acento font-titulo text-5xl transition-transform duration-75 active:scale-95"
            >
              <span className="text-8xl">👍</span>
              {esperando ? tr('Enviando…') : tr('¡Listo!')}
            </button>
          )}
          <p className="text-lg opacity-80">{tr('Cuando todos toquen, empieza la de verdad.')}</p>
          <button onClick={() => mandar('voto', 'otra')} className="rounded-full border-2 border-crema/70 px-6 py-3 text-xl font-semibold transition-transform duration-75 active:scale-95">
            🔁 {tr('Practicar otra vez')}
          </button>
        </>
      )}

      {estado && yo && estado.fase === 'pregunta' && (
        <>
          <p className={estado.ensayo ? 'rounded-full bg-oro px-4 py-1 font-titulo text-lg text-noche' : 'text-lg text-oro'}>
            {estado.ensayo ? tr('Práctica · {juego}', { juego: ROTULO[prueba.tipo] }) : ROTULO[prueba.tipo]}
          </p>
          {prueba.tipo === 'trivia' && <p className="font-titulo text-3xl">{prueba.texto}</p>}
          {prueba.tipo === 'estima' && <p className="font-titulo text-3xl">{prueba.texto}</p>}
          {esDeMarcador(prueba) ? (
            (() => {
              const comun = { abierto, cerrado: Boolean(estado.limite && tele >= estado.limite), enviar: (n: number) => canal.current?.enviar({ tipo: 'toques', codigo, n }) }
              return prueba.tipo === 'pulso' ? (
                <Pulso key={ronda} {...comun} />
              ) : prueba.tipo === 'agita' ? (
                <Agita key={ronda} {...comun} />
              ) : prueba.tipo === 'sopla' ? (
                <Sopla key={ronda} {...comun} />
              ) : prueba.tipo === 'equilibrio' ? (
                <Equilibrio key={ronda} {...comun} />
              ) : (
                <Cara key={ronda} {...comun} gestos={estado.secuencia} />
              )
            })()
          ) : miVoto ? (
            <p className="text-xl opacity-80">{tr('Enviado. Mira la tele 👀')}</p>
          ) : esperando ? (
            <p className="text-xl opacity-80">{tr(tr('Enviando…'))}</p>
          ) : !abierto ? (
            <p className="font-titulo text-3xl">{prueba.tipo === 'memoria' ? tr('Memoriza los colores en la tele 👀') : tr('Escucha la explicación en la tele 👀')}</p>
          ) : prueba.tipo === 'trivia' ? (
            <Opciones p={prueba} orden={estado.orden} elegir={(i) => mandar('voto', String(i))} />
          ) : prueba.tipo === 'memoria' ? (
            <Memoria key={ronda} secuencia={estado.secuencia} enviar={(a) => mandar('voto', a)} />
          ) : prueba.tipo === 'estima' ? (
            <Estima key={ronda} min={prueba.min} max={prueba.max} unidad={prueba.unidad} enviar={(a) => mandar('voto', a)} />
          ) : prueba.tipo === 'observa' ? (
            <>
              <p className="font-titulo text-2xl">{tr('¿Cuál NO se mueve en la tele?')}</p>
              <div className="grid w-full max-w-sm gap-1" style={{ gridTemplateColumns: `repeat(${Math.round(Math.sqrt(estado.rejilla.length))}, 1fr)` }}>
                {estado.rejilla.map((emoji, i) => (
                  <button
                    key={i}
                    onClick={() => mandar('voto', String(i))}
                    className="aspect-square rounded-xl border-2 border-crema/60 bg-crema/10 text-2xl transition-transform duration-75 active:scale-90"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <p className="font-titulo text-2xl">
                {tr('Ronda {n} de {m}', { n: estado.subronda + 1, m: SUBRONDAS_PPT })}
              </p>
              <div className="grid w-full max-w-md grid-cols-3 gap-3">
                {MANOS.map((mano) => (
                  <button
                    key={mano}
                    aria-label={mano}
                    onClick={() => mandar('voto', mano)}
                    className="aspect-square rounded-3xl border-4 border-crema bg-crema/10 text-6xl transition-transform duration-75 active:scale-90"
                  >
                    {MANO[mano]}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {estado && yo && estado.fase === 'revelacion' && (
        <>
          <MiCara avatar={yo.avatar} />
          <p className="text-lg text-oro">{ROTULO[prueba.tipo]}</p>
          <p className="font-titulo text-5xl">{tr('{n} puntos', { n: gano })}</p>
          <p className={estado.taller ? 'hidden' : 'text-2xl'}>
            {estado.bonos[codigo] ? tr('¡Bono de +{n} casillas para tu dado! 🎲', { n: estado.bonos[codigo] }) : tr('Esta vez sin bono. ¡A confiar en el dado!')}
          </p>
          {estado.empuje[codigo] ? <p className="rounded-full bg-oro px-4 py-1 font-titulo text-xl text-noche">🚀 {tr('Empujón: +{n} por ir atrás', { n: estado.empuje[codigo] })}</p> : null}
        </>
      )}

      {estado && yo && estado.fase === 'dados' && (
        <>
          {estado.pausa.includes(codigo) ? (
            <>
              <p className="text-8xl">💃</p>
              <p className="font-titulo text-3xl">{tr('Estás tan elegante que se te olvidó tirar. ¡Esta ronda no mueves!')}</p>
            </>
          ) : estado.dados[codigo] ? (
            <>
              <p className="font-titulo text-8xl text-oro">{estado.dados[codigo]}</p>
              <p className="text-2xl">{(estado.bonos[codigo] ?? 0) + (estado.empuje[codigo] ?? 0) ? tr('más {n} de bono', { n: (estado.bonos[codigo] ?? 0) + (estado.empuje[codigo] ?? 0) }) : tr('Mira la tele 👀')}</p>
            </>
          ) : (
            <button
              disabled={esperando}
              onClick={() => mandar('tirar')}
              className="flex aspect-square w-full max-w-xs touch-manipulation flex-col items-center justify-center rounded-[3rem] border-8 border-crema bg-acento font-titulo text-4xl transition-transform duration-75 active:scale-95"
            >
              <span className="text-8xl">🎲</span>
              {esperando ? tr('Rodando…') : tr('Tirar el dado')}
            </button>
          )}
        </>
      )}

      {estado && yo && estado.fase === 'camino' && (
        <>
          {/* El puesto sale cuando las fichas ya se han movido en la tele: que el celular no se adelante */}
          <MiPuesto e={estado} codigo={codigo} visto={Boolean(estado.limite && tele >= estado.limite - 1200)} />
          {MIRA}
        </>
      )}

      {estado && yo && estado.fase === 'sorpresa' && sorpresa && (
        <>
          <p className="font-titulo text-4xl text-oro">{NOMBRE_SORPRESA[sorpresa.tipo]}</p>
          {miVoto ? (
            <p className="text-xl opacity-80">{miVoto === 'antes' ? tr('¡Te adelantaste! 🙈') : tr('Listo. Mira la tele 👀')}</p>
          ) : esperando ? (
            <p className="text-xl opacity-80">{tr(tr('Enviando…'))}</p>
          ) : sorpresa.tipo === 'reflejo' ? (
            <button
              onPointerDown={() => mandar('voto', 'ya')}
              className={`flex aspect-square w-full max-w-xs touch-manipulation items-center justify-center rounded-full border-8 border-crema font-titulo text-4xl transition-colors ${
                abierto ? 'bg-acento' : 'bg-crema/15'
              }`}
            >
              {abierto ? tr('¡YA!') : tr('Espera la señal…')}
            </button>
          ) : sorpresa.tipo === 'cuenta' ? (
            <>
              <button
                onPointerDown={() => abierto && mandar('voto', 'ya')}
                className={`flex aspect-square w-full max-w-xs touch-manipulation items-center justify-center rounded-full border-8 border-crema font-titulo text-5xl transition-colors ${abierto ? 'bg-acento' : 'bg-crema/15'}`}
              >
                {abierto ? tr('¡CERO!') : tr('Mira la tele…')}
              </button>
              <p className="text-lg opacity-80">{tr('Toca justo cuando la cuenta llegue a cero. Solo vale un toque.')}</p>
            </>
          ) : sorpresa.tipo === 'zancadilla' ? (
            <>
              <p className="text-xl opacity-80">{tr('¿A quién le metes el pie?')}</p>
              <div className="grid w-full max-w-md grid-cols-2 gap-3">
                {estado.jugadores
                  .filter((j) => j.codigo !== codigo)
                  .map((j) => (
                    <button key={j.codigo} onClick={() => mandar('voto', j.codigo)} className={`${OPCION} bg-crema text-noche`}>
                      {j.nombre}
                    </button>
                  ))}
              </div>
            </>
          ) : sorpresa.tipo === 'sino' ? (
            <>
              <p className="font-titulo text-3xl">{sorpresa.texto}</p>
              <div className="grid w-full max-w-md gap-3">
                {(
                  [
                    ['si', tr('Sí')],
                    ['no', tr('No')],
                    ['ni', tr('Ajá 😏')],
                  ] as const
                ).map(([a, texto]) => (
                  <button key={a} onClick={() => mandar('voto', a)} className={`${OPCION} bg-crema text-noche`}>
                    {texto}
                  </button>
                ))}
              </div>
            </>
          ) : (
            MIRA
          )}
        </>
      )}

      {estado && yo && estado.fase === 'batalla' && BATALLA[estado.asalto] && (
        <>
          <p className="rounded-full bg-acento px-4 py-1 font-titulo text-lg">{tr('¡Batalla final!')}</p>
          {estado.golpes !== null ? (
            estado.golpes.includes(codigo) ? (
              <p className="font-titulo text-5xl text-oro">{tr('¡Golpe! 💥')}</p>
            ) : (
              <p className="font-titulo text-3xl">{miVoto ? tr('Fallaste… ¡a la próxima!') : tr('Mira la tele 👀')}</p>
            )
          ) : miVoto ? (
            <p className="text-xl opacity-80">{tr('Enviado. Mira la tele 👀')}</p>
          ) : esperando ? (
            <p className="text-xl opacity-80">{tr('Enviando…')}</p>
          ) : !abierto ? (
            <p className="font-titulo text-3xl">{tr('Escucha la explicación en la tele 👀')}</p>
          ) : (
            <>
              {BATALLA[estado.asalto].cancion && <p className="text-lg text-oro">🎵 {BATALLA[estado.asalto].titulo ? `${tr('Completen el título')} · ` : BATALLA[estado.asalto].texto.includes('…') ? `${tr('Completen la letra')} · ` : ''}{BATALLA[estado.asalto].cancion}</p>}
              <p className="font-titulo text-2xl">{BATALLA[estado.asalto].texto}</p>
              <Opciones p={BATALLA[estado.asalto]} orden={estado.orden} elegir={(i) => mandar('voto', String(i))} />
            </>
          )}
        </>
      )}

      {estado && yo && estado.fase === 'fin' && estado.podio && (
        <>
          <p className="font-titulo text-5xl text-oro">{ordinal(puesto)}</p>
          {premiosDe(estado)[codigo] && (
            <p className="rounded-full bg-oro px-5 py-2 font-titulo text-xl text-noche">{premiosDe(estado)[codigo].emoji} {premiosDe(estado)[codigo].nombre}</p>
          )}
          <Regalo nombre={nombre} mensaje={regalo} imagen={regaloImagen} />
        </>
      )}
      {estado && yo && estado.fase === 'fin' && !estado.podio && ganadores(estado)[0]?.codigo === codigo && (
        <FotoGanador enviar={(imagen) => canal.current?.enviar({ tipo: 'foto', codigo, imagen })} />
      )}
      {estado && yo && estado.fase === 'fin' && !estado.podio && ganadores(estado)[0]?.codigo !== codigo && (
        <>
          <p className="text-xl opacity-80">{tr('Resultado final')}</p>
          <p className="font-titulo text-7xl text-oro">{ordinal(puesto)}</p>
          <p className="text-2xl">
            {miCasilla >= META ? tr('¡Llegaste a la plaza! ⭐') : tr('Te quedaste en {tramo}, casilla {n}', { tramo: tramoDe(miCasilla).toLowerCase(), n: miCasilla })}
          </p>
        </>
      )}
      {cuenta > 0 && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-noche/75">
          <span key={cuenta} className="cuenta-pop font-titulo text-[11rem] leading-none text-oro">{cuenta}</span>
        </div>
      )}
    </main>
  )
}
