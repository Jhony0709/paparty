'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { ponerMusica, precargar, sfx, voz } from '@/lib/audio'
import { duraciones } from '@/lib/duraciones'
import type { Invitado } from '@/lib/invitados'
import { TITULO } from '@/lib/juego'
import { FR } from '@/lib/edicion'
import { tr } from '@/lib/textos'
import { alCaminar, alExplicar, alFinal, alLlegar, alPreguntar, alRevelar, alSorprender, APURA, BIENVENIDA, enBatalla, enDados, enEspera, LISTOS, YA, type Frase } from '@/lib/partida/guion'
import { casilla, clasificacion, ganadores, golpesDe, INICIAL, plazaAbierta, presentes, primeros, pruebaActual, reducir, sinPlazo, type Accion } from '@/lib/partida/motor'
import { BATALLA, ENSAYO, esDeMarcador, PROGRAMA, ROTULO, vozSorpresa, type Prueba } from '@/lib/partida/preguntas'
import { quienDice, type Host } from '@/lib/partida/reparto'
import { premiosDe } from '@/lib/partida/premios'
import { META, tiempos } from '@/lib/partida/tablero'
import { abrirCanal, type Canal } from '@/lib/sala/canal'
import { Estado } from '@/lib/sala/mensajes'
import { mantenerDespierta } from '@/lib/util/despierta'
import { Ajustes } from './ajustes'
import { Batalla } from './batalla'
import { Final } from './final'
import { ENTRA, Ficha } from './piezas'
import { EscenaNina } from './nina'
import { Presentador } from './presentador'
import { Listos, Reglas } from './reglas'
import { Dados, Sorpresa, VistaPrueba } from './pruebas'
import { Tablero } from './tablero'

const CLAVE = 'partida'

const SILENCIO = 14000
const CADUCA = 3 * 3600 * 1000
// En los juegos de marcador se espera un momento tras el «¡Tiempo!» a la última cifra de cada celular
const ULTIMA_CIFRA = 900
const LATIDO = 8000
// Un celular manda señal cada 5 s; pasado este tiempo sin oírlo, se da por desconectado
const SIN_SEÑAL = 14000

export const CLAVE_PARTIDA = CLAVE

/** Partida guardada en este navegador. Si el programa cambió y ya no encaja, vuelve a la sala con los mismos jugadores */
export function guardada(): Estado {
  try {
    const r = Estado.safeParse(JSON.parse(localStorage.getItem(CLAVE) ?? 'null'))
    if (!r.success) return INICIAL
    // Un ensayo de hace horas no se retoma
    if (r.data.fase !== 'sala' && r.data.inicio !== null && Date.now() - r.data.inicio > CADUCA) return INICIAL
    if (r.data.fase !== 'sala' && !PROGRAMA[r.data.pregunta]) return { ...INICIAL, jugadores: r.data.jugadores }
    return r.data
  } catch {
    return INICIAL
  }
}

// La tele más antigua manda. Tomar el control usa un id que gana a cualquiera
const nuevoId = (prioridad = false) => `${prioridad ? '0' : '1'}${Date.now()}${Math.random().toString(36).slice(2, 6)}`

/** Titular de la pantalla final y, si varios llegan igual de lejos, sus nombres debajo */
function titularFinal(e: Estado) {
  const ganan = ganadores(e)
  const segundo = primeros(e)[1]
  if (ganan.length === 1) return { titulo: tr('¡Gana {nombre}!', { nombre: ganan[0].nombre }), debajo: segundo ? (golpesDe(e, segundo.codigo) < golpesDe(e, ganan[0].codigo) ? tr('Llegaron juntos… ¡y decidieron los golpes a Juanito!') : tr('Llegaron juntos… ¡y decidieron los puntos de los minijuegos!')) : casilla(e, ganan[0].codigo) >= META ? tr('Llevó la velita hasta la plaza y encendió la estrella.') : tr('Fue quien más lejos llevó la velita.') }
  return { titulo: tr('¡Empate!'), debajo: ganan.map((j) => j.nombre).join(' · ') }
}

const EMOJI: Record<Prueba['tipo'], string> = { trivia: '❓', memoria: '🧠', observa: '🦅', ppt: '✊', estima: '🎯', pulso: '👆', agita: '🎁', sopla: '🕯️', equilibrio: '🎱', cara: '😁' }
/** Modo minijuegos: una tarjeta por tipo de juego, con la primera ronda del programa que lo usa */
const JUEGOS = (Object.keys(ENSAYO) as Prueba['tipo'][]).map((tipo) => ({ tipo, ronda: PROGRAMA.findIndex((q) => q.tipo === tipo) })).filter((j) => j.ronda >= 0)

/** `taller`: en vez de la partida, la tele ofrece un menú para probar los minijuegos sueltos */
/** `ensayo`: quien entró con la clave de ensayo puede empezar con un solo jugador y saltar a la batalla o al final */
export function Partida({ invitados, taller = false, ensayo = false }: { invitados: Invitado[]; taller?: boolean; ensayo?: boolean }) {
  const [estado, setEstado] = useState<Estado>(INICIAL)
  const [frase, setFrase] = useState<Frase | null>(null)
  const actual = useRef<Estado>(INICIAL)
  const canal = useRef<Canal | null>(null)
  const cola = useRef<Frase[]>([])
  const ocupado = useRef(false)
  const espera = useRef(0)
  const turno = useRef(0)
  // Solo una tele dirige la partida. Otra pantalla que abra esta página se queda de espejo: muestra y no manda
  const yo = useRef(nuevoId())
  const dirige = useRef(false)
  const cedio = useRef(false)
  const arrancando = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [espejo, setEspejo] = useState(false)
  const [conectada, setConectada] = useState(true)
  const visto = useRef<Record<string, number>>({})
  const reloj = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // `ya` corta lo que esté diciendo: al cambiar de pantalla manda la frase nueva
  const decir = (nueva?: Frase, ya = false) => {
    if (ya) {
      cola.current = []
      ocupado.current = false
    }
    if (nueva) cola.current.push(nueva)
    const siguiente = ocupado.current ? undefined : cola.current.shift()
    if (!siguiente) return
    const mio = ++turno.current
    ocupado.current = true
    clearTimeout(reloj.current)
    setFrase(siguiente)
    voz(siguiente.voz)
    const ms = (duraciones[siguiente.voz] ?? 3) * 1000 + 500
    setTimeout(() => turno.current === mio && setFrase(null), ms)
    setTimeout(() => {
      if (turno.current !== mio) return
      ocupado.current = false
      decir()
      if (!ocupado.current && actual.current.fase === 'sala') {
        const aqui = { ...actual.current, jugadores: presentes(actual.current) }
        reloj.current = setTimeout(() => decir(enEspera(aqui, invitados.length, espera.current++)), SILENCIO)
      }
    }, ms + 600)
  }

  const publicar = (nuevo: Estado) => {
    actual.current = nuevo
    setEstado(nuevo)
    try {
      localStorage.setItem(CLAVE, JSON.stringify(nuevo))
    } catch {}
    emitir()
  }

  const emitir = () => canal.current?.enviar({ tipo: 'estado', estado: actual.current, ahora: Date.now(), tele: yo.current })

  // Los jugadores de una partida guardada tienen unos segundos para dar señal antes de contarse como ausentes
  const revisarPresencia = () => {
    if (!dirige.current) return
    const ahora = Date.now()
    const ausentes = actual.current.jugadores
      .filter((j) => ahora - (visto.current[j.codigo] ??= ahora - SIN_SEÑAL / 2) > SIN_SEÑAL)
      .map((j) => j.codigo)
    despachar({ tipo: 'presencia', ausentes, ahora, semilla: Math.random() })
  }

  const dirigir = () => {
    dirige.current = true
    cedio.current = false
    setEspejo(false)
    publicar(actual.current.jugadores.length || actual.current.fase !== 'sala' ? actual.current : guardada())
    if (actual.current.fase === 'sala') decir(BIENVENIDA)
  }

  const volverASala = (tipo: 'reiniciar' | 'vaciar') => {
    despachar({ tipo })
    decir(BIENVENIDA, true)
  }

  const tomarControl = () => {
    yo.current = nuevoId(true)
    dirigir()
  }

  const despachar = (a: Accion) => {
    if (!dirige.current) return actual.current
    // El motor sabe cuánto dura cada frase para no abrir nada mientras alguien habla
    const nuevo = reducir(actual.current, a, PROGRAMA, (v) => (duraciones[v] ?? 0) * 1000)
    if (nuevo === actual.current) return nuevo
    publicar(nuevo)
    return nuevo
  }

  useEffect(() => {
    canal.current = abrirCanal((m) => {
      if (m.tipo === 'estado') {
        if (!m.tele || m.tele === yo.current) return
        // Otra tele más nueva intenta mandar: esta, que es más antigua, vuelve a imponer su partida
        if (dirige.current && yo.current < m.tele) return void emitir()
        clearTimeout(arrancando.current)
        dirige.current = false
        cedio.current = true
        clearTimeout(reloj.current)
        cola.current = []
        ponerMusica(null)
        setFrase(null)
        setEspejo(true)
        actual.current = m.estado
        setEstado(m.estado)
        return
      }
      if (m.tipo === 'tele') {
        if (dirige.current) emitir()
        return
      }
      if (!dirige.current) return
      if ('codigo' in m) visto.current[m.codigo] = m.tipo === 'salida' ? 0 : Date.now()
      if (m.tipo === 'salida') return void revisarPresencia()
      if (m.tipo === 'foto') {
        if (actual.current.fase === 'fin' && ganadores(actual.current)[0]?.codigo === m.codigo) setFoto(m.imagen)
        return
      }
      if (m.tipo === 'llegada') {
        const invitado = invitados.find((i) => i.codigo === m.codigo)
        if (!invitado) return
        const antes = actual.current
        if (despachar({ tipo: 'llegada', invitado }) === antes) {
          emitir()
          return
        }
        // Solo se anuncia a quien llega mientras se espera en la sala; en plena partida entra (o vuelve) en silencio
        if (antes.fase !== 'sala') return
        sfx('llegada')
        decir(alLlegar(presentes(antes).length, invitado.nombre, invitados.length))
      }
      if (m.tipo === 'avatar') {
        const antes = actual.current
        if (despachar({ tipo: 'avatar', codigo: m.codigo, avatar: m.avatar }) !== antes) sfx('avatar')
      }
      if (m.tipo === 'voto') {
        const antes = actual.current
        if (despachar({ tipo: 'votar', codigo: m.codigo, a: m.a, ahora: Date.now(), semilla: Math.random() }) !== antes) sfx('voto')
      }
      if (m.tipo === 'toques') {
        // Llegan muchos y muy seguidos: se apuntan en la tele sin reenviar el estado a todos los celulares cada vez
        const nuevo = reducir(actual.current, { tipo: 'toques', codigo: m.codigo, n: m.n, ahora: Date.now() })
        if (nuevo !== actual.current) {
          actual.current = nuevo
          setEstado(nuevo)
        }
        return
      }
      if (m.tipo === 'tirar') {
        const antes = actual.current
        const tirado = despachar({ tipo: 'tirar', codigo: m.codigo, valor: 1 + Math.floor(Math.random() * 6), ahora: Date.now(), semilla: Math.random() })
        if (tirado !== antes) sfx('dado')
      }
    }, (si) => {
      setConectada(si)
      if (!si) return
      // Tras una reconexión los celulares pueden haber perdido mensajes: la tele les repite el estado
      if (dirige.current) return void emitir()
      if (cedio.current) return
      // Al conectar por primera vez pregunta si ya hay una tele; si nadie contesta, dirige esta
      canal.current?.enviar({ tipo: 'tele', id: yo.current })
      clearTimeout(arrancando.current)
      arrancando.current = setTimeout(() => {
        if (cedio.current || dirige.current) return
        actual.current = guardada()
        dirigir()
      }, 1500)
    })
    // Latido: aunque se pierda un mensaje, en unos segundos todos vuelven a tener el estado bueno
    const latido = setInterval(() => dirige.current && emitir(), LATIDO)
    const presencia = setInterval(revisarPresencia, 3000)
    void mantenerDespierta()
    return () => {
      clearTimeout(arrancando.current)
      clearInterval(latido)
      clearInterval(presencia)
      canal.current?.cerrar()
      clearTimeout(reloj.current)
      ponerMusica(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invitados])

  // Todo lo que tiene plazo avanza solo cuando se cumple: no hace falta nadie con el control de la tele
  useEffect(() => {
    if (!estado.limite) return
    // Si al cumplirse el plazo un presentador sigue hablando, se le deja terminar
    let id: ReturnType<typeof setTimeout>
    const avanzar = () => {
      if (ocupado.current) return void (id = setTimeout(avanzar, 250))
      despachar({ tipo: 'tiempo', ahora: Date.now(), semilla: Math.random() })
    }
    const cola = estado.fase === 'pregunta' && PROGRAMA[estado.pregunta] && esDeMarcador(pruebaActual(estado)) ? ULTIMA_CIFRA : 60
    id = setTimeout(avanzar, Math.max(0, estado.limite - Date.now()) + cola)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.fase, estado.limite, estado.paso, estado.asalto])

  useEffect(() => {
    const musica = { sala: 'sala', reglas: 'sala', listos: 'pregunta', pregunta: 'pregunta', revelacion: 'pregunta', dados: 'marcador', camino: 'marcador', sorpresa: 'marcador', batalla: 'pregunta', fin: 'final' }
    const efecto = { sala: null, reglas: estado.paso ? 'voto' : 'pregunta', listos: null, pregunta: 'pregunta', revelacion: 'redoble', dados: 'marcador', camino: null, sorpresa: 'pregunta', batalla: estado.golpes === null ? (estado.asalto ? 'voto' : 'pregunta') : 'redoble', fin: 'victoria' }
    if (espejo) return
    const e = actual.current
    // Lo que va a sonar en un momento se baja ya, para que llegue a tiempo
    const proxima = e.pregunta + (e.fase === 'sala' ? 1 : 2)
    if (e.fase === 'camino' || e.fase === 'batalla') precargar({ voz: ['batalla', 'batalla-fin', 'final-juanito', 'final-regalo', 'final-fiesta', 'final-mensaje'] })
    if (e.fase === 'sala' || e.fase === 'reglas') precargar({ voz: ['reglas-1', 'reglas-2', 'reglas-3', 'reglas-4', 'listos', 'ensayo-trivia', 'ensayo-memoria', 'ensayo-observa', 'ensayo-ppt', 'ensayo-estima', 'ensayo-pulso', 'ensayo-agita', 'ensayo-sopla', 'ensayo-equilibrio', 'ensayo-cara'] })
    precargar({ voz: [proxima <= PROGRAMA.length ? `ronda-${proxima}` : 'gana-empate', enDados(e).voz, 'atajo', 'rodadero', 'mis-aguinaldos', PROGRAMA[e.pregunta]?.sorpresa ? vozSorpresa(PROGRAMA[e.pregunta], e.pregunta) : 'atajo'] })
    ponerMusica(musica[estado.fase])
    const nombre = efecto[estado.fase]
    if (nombre) sfx(nombre)
    if (estado.fase === 'sala') return
    clearTimeout(reloj.current)
    setFrase(null)
    const tipo = PROGRAMA[e.pregunta] ? pruebaActual(e).tipo : null
    const guion = {
      reglas: alExplicar,
      listos: () => LISTOS,
      pregunta: (x: Estado) => alPreguntar(x),
      revelacion: alRevelar,
      dados: enDados,
      camino: null,
      sorpresa: alSorprender,
      batalla: (x: Estado) => enBatalla(x, BATALLA.length),
      fin: alFinal,
    }[estado.fase]
    // En el resultado habla sobre el final del redoble
    const dicho = guion ? guion(e) : null
    // En el camino, cada escalera y cada rodadero suena cuando su ficha lo recorre; en el resultado, el acierto tras el redoble
    const sonidos =
      estado.fase === 'camino'
        ? tiempos(e.movimientos)
            .pasos.filter((m) => m.por === 'escalera' || m.por === 'rodadero')
            .map((m) => setTimeout(() => sfx(m.por), Math.max(0, (e.inicio ?? Date.now()) + m.empieza - Date.now())))
        : estado.fase === 'revelacion'
          ? [setTimeout(() => sfx(Object.keys(e.ganados).length ? 'acierto' : 'fallo'), 2600)]
          : []
    const id = dicho ? setTimeout(() => decir(dicho, true), estado.fase === 'revelacion' ? 1500 : 500) : undefined
    const prisa =
      estado.fase === 'pregunta' && e.limite && tipo === 'observa'
        ? setTimeout(() => {
            if (presentes(actual.current).some((j) => !actual.current.votos[j.codigo])) decir(APURA, true)
          }, e.limite - Date.now() - 6000)
        : undefined
    // «¡Mis aguinaldos!» suena justo cuando se puede tocar
    const grito =
      estado.fase === 'sorpresa' && PROGRAMA[e.pregunta]?.sorpresa?.tipo === 'reflejo' && e.inicio
        ? setTimeout(() => decir(YA, true), e.inicio - Date.now())
        : undefined
    const atajo = estado.fase === 'camino' ? alCaminar(e) : null
    const salto = atajo ? setTimeout(() => decir(atajo.frase, true), Math.max(0, (e.inicio ?? Date.now()) + atajo.espera - Date.now())) : undefined
    return () => {
      sonidos.forEach(clearTimeout)
      clearTimeout(id)
      clearTimeout(prisa)
      clearTimeout(grito)
      clearTimeout(salto)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.fase, estado.pregunta, estado.paso, estado.ensayo, estado.asalto, estado.golpes === null, espejo])

  const { fase } = estado
  // El epílogo se ve una vez cada vez que termina una partida
  const [cineVisto, setCineVisto] = useState(false)
  const [anuncio, setAnuncio] = useState(true)
  // La foto que se toma quien gana, para la escena del regalo; solo vive en esta tele
  const [foto, setFoto] = useState<string | null>(null)
  useEffect(() => {
    if (fase !== 'fin') {
      setCineVisto(false)
      setFoto(null)
      setAnuncio(true)
      return
    }
    // Si la tele se recarga con la clasificación ya en pantalla, no se repiten las escenas
    if (actual.current.podio) setCineVisto(true)
  }, [fase])
  // En la sala solo se ven los conectados; en plena partida siguen todos, atenuados si se desconectan
  const jugadores = fase === 'sala' ? presentes(estado) : estado.jugadores
  const muchos = jugadores.length > 8
  const enCamino = fase === 'dados' || fase === 'camino' || fase === 'sorpresa'
  // Quién está en pantalla cuando nadie habla: ella en los minijuegos, él en el camino, el principal al final
  const deTurno: Host =
    fase === 'reglas' ? (['principal', 'ella', 'el', 'principal'] as const)[estado.paso % 4] : fase === 'pregunta' || fase === 'revelacion' || fase === 'listos' ? 'ella' : fase === 'fin' || fase === 'sala' || fase === 'batalla' ? 'principal' : 'el'
  const enQuiz = (fase === 'pregunta' && sinPlazo(estado)) || (fase === 'batalla' && estado.golpes === null)
  const porSorpresa = fase === 'sorpresa' || (fase === 'camino' && !estado.movimientos.some((m) => m.por === 'dado'))

  return (
    <div className={`escena ${espejo ? '[&_button]:hidden' : ''}`}>
      <img src="/arte/intro/escenario.webp" alt="" className="capa" />
      <motion.div
        className="absolute inset-0 bg-noche"
        animate={{ opacity: fase === 'sala' ? 0 : 0.86 }}
        transition={{ duration: 0.8 }}
      />

      <AnimatePresence>
        {fase === 'sala' && (
          <motion.div key="sala" className="absolute inset-0" exit={{ opacity: 0 }} transition={ENTRA}>
            <h1 className="titulo absolute left-1/2 top-[14%] -translate-x-1/2 -translate-y-1/2 scale-60">
              {taller ? tr('Minijuegos') : TITULO}
            </h1>
            {taller && (
              <div className={`absolute left-[19%] top-[24%] grid w-[77%] gap-[0.9cqw] ${BATALLA.length ? 'grid-cols-6' : 'grid-cols-5'}`}>
                {JUEGOS.map(({ tipo, ronda }) => (
                  <div key={tipo} className="flex flex-col items-center gap-[0.5cqw] rounded-[1.2cqw] bg-noche/85 px-[0.6cqw] py-[1cqw] text-crema">
                    <span className="text-[3cqw] leading-none">{EMOJI[tipo]}</span>
                    <span className="w-full truncate text-center font-titulo text-[1.5cqw]">{ROTULO[tipo]}</span>
                    {[false, true].map((ensayo) => (
                      <button
                        key={String(ensayo)}
                        disabled={!jugadores.length}
                        onClick={() => despachar({ tipo: 'probar', ronda, ensayo, ahora: Date.now(), semilla: Math.random() })}
                        className={`w-full rounded-full px-[0.6cqw] py-[0.35cqw] text-[1.15cqw] font-semibold transition-transform duration-75 active:scale-95 disabled:opacity-40 ${ensayo ? 'bg-crema text-noche' : 'bg-acento text-crema'}`}
                      >
                        {ensayo ? tr('Con práctica') : tr('Jugar')}
                      </button>
                    ))}
                  </div>
                ))}
                {BATALLA.length > 0 && (
                  <div className="col-start-6 row-span-2 row-start-1 flex flex-col items-center justify-center gap-[0.8cqw] rounded-[1.2cqw] bg-acento px-[0.6cqw] py-[1cqw] text-crema">
                    <span className="text-[4cqw] leading-none">⚔️</span>
                    <span className="text-center font-titulo text-[1.6cqw] leading-tight">{tr('Batalla final contra Juanito')}</span>
                    <button
                      disabled={!jugadores.length}
                      onClick={() => despachar({ tipo: 'probarBatalla', ahora: Date.now(), semilla: Math.random() })}
                      className="w-full rounded-full bg-crema px-[0.6cqw] py-[0.35cqw] text-[1.15cqw] font-semibold text-noche transition-transform duration-75 active:scale-95 disabled:opacity-40"
                    >
                      {tr('Jugar')}
                    </button>
                  </div>
                )}
                {!jugadores.length && (
                  <p className="col-span-full rounded-full bg-noche/85 px-[1.4cqw] py-[0.4cqw] text-center text-[1.3cqw] text-crema">{tr('Conecta al menos un celular para probar.')}</p>
                )}
              </div>
            )}
            {!taller && <Presentador pose={frase?.pose ?? 'reposo'} frase={frase?.texto || null} />}
            <ul className="absolute inset-x-[4%] bottom-[5%] flex flex-wrap items-end justify-center gap-x-[2cqw] gap-y-[1.5cqw]">
              {jugadores.map((j) => (
                <motion.li
                  key={j.codigo}
                  layout
                  initial={{ opacity: 0, y: '25%' }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={ENTRA}
                  className="flex flex-col items-center gap-[0.6cqw]"
                  style={muchos ? { width: '9cqw' } : { width: '11cqw' }}
                >
                  {j.avatar ? (
                    <Ficha jugador={j} grande={!muchos} />
                  ) : (
                    <div className="ficha h-[4.4cqw] w-[4.4cqw] bg-noche/40 text-[2.2cqw]">?</div>
                  )}
                  <span className="w-full truncate text-center text-[1.7cqw] font-semibold text-noche">
                    {j.nombre}
                  </span>
                </motion.li>
              ))}
            </ul>
            <p className="absolute left-[3%] top-[4%] text-[1.6cqw] font-semibold text-crema">
              {tr('{n} de {m}', { n: jugadores.length, m: invitados.length })}
            </p>
            {!taller && jugadores.length >= (ensayo ? 1 : 2) && (
              <button
                onClick={() => despachar({ tipo: 'empezar', ahora: Date.now(), semilla: Math.random(), solo: ensayo })}
                className="boton absolute right-[4%] top-[5%] !text-[2.2cqw]"
              >
                {tr('Empezar')}
              </button>
            )}
          </motion.div>
        )}

        {fase === 'reglas' && <Reglas key="reglas" e={estado} />}
        {fase === 'listos' && <Listos key={`listos-${estado.pregunta}`} e={estado} />}
        {(fase === 'pregunta' || fase === 'revelacion') && <VistaPrueba key={`prueba-${estado.pregunta}-${estado.ensayo}`} e={estado} />}

        {fase === 'batalla' && <Batalla key="batalla" e={estado} mudo={espejo} />}

        {enCamino && (
          <motion.div key="camino" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={ENTRA}>
            <Tablero estado={estado} />
            <div className="absolute inset-x-0 top-0 h-[22%] bg-gradient-to-b from-noche/90 to-transparent" />
            <AnimatePresence mode="wait">
              {porSorpresa ? <Sorpresa key="sorpresa" e={estado} alElegir={(codigo) => despachar({ tipo: 'elegir', codigo, ahora: Date.now() })} /> : <Dados key="dados" e={estado} />}
            </AnimatePresence>
            {FR && porSorpresa && PROGRAMA[estado.pregunta].sorpresa?.tipo === 'elige' && <EscenaNina e={estado} mudo={espejo} />}
            {!porSorpresa && (plazaAbierta(estado) || jugadores.some((j) => casilla(estado, j.codigo) >= META - 1)) && (
              <p className="absolute bottom-[4%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-[0.3cqw] border-crema bg-acento px-[2cqw] py-[0.5cqw] font-titulo text-[1.9cqw] text-crema">
                {plazaAbierta(estado) ? tr('¡Última ronda: la plaza está abierta!') : tr('Juanito guarda la plaza: nadie entra hasta la última ronda')}
              </p>
            )}
          </motion.div>
        )}

        {fase === 'fin' && (
          <motion.div
            key="fin"
            className="absolute inset-0 flex flex-col items-center px-[6%] pt-[4%]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={ENTRA}
          >
            <Tablero estado={estado} luz />
            <AnimatePresence>
              {!cineVisto && (
                <motion.div key="cine" className="absolute inset-0" exit={{ opacity: 0 }} transition={{ duration: 1 }}>
                  <Final
                    ganador={ganadores(estado)[0]}
                    foto={foto}
                    decir={(voz) => !espejo && decir({ texto: '', pose: 'celebra', voz })}
                    alPaso={setAnuncio}
                    alTerminar={() => {
                      setCineVisto(true)
                      despachar({ tipo: 'podio' })
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>
            <motion.div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-noche/90 via-noche/40 to-transparent" animate={{ opacity: cineVisto ? 1 : 0 }} transition={{ duration: 1 }} />
            {/* El titular acompaña al encendido y a la clasificación; en las demás escenas deja ver el vídeo */}
            <motion.div className="pointer-events-none relative flex flex-col items-center" animate={{ opacity: cineVisto || anuncio ? 1 : 0 }} transition={{ duration: 0.6 }}>
              <h2 className="titulo max-w-[64cqw] text-center !text-[6cqw]">{titularFinal(estado).titulo}</h2>
              <p className="mt-[0.4cqw] max-w-[70cqw] text-center font-titulo text-[2.2cqw] text-oro [text-shadow:0_0.2cqw_0.4cqw_#134b57]">{titularFinal(estado).debajo}</p>
            </motion.div>
            <ol
              className="relative mt-[2cqw] flex w-[46%] flex-col gap-[0.6cqw] self-end [&>li]:py-[0.35cqw]"
            >
              {cineVisto && clasificacion(estado).map((j, i) => (
                <motion.li
                  key={j.codigo}
                  initial={{ opacity: 0, x: '-4%' }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ ...ENTRA, delay: 0.08 * i }}
                  className="flex items-center gap-[1.4cqw] rounded-[1cqw] bg-crema px-[1.6cqw] py-[0.7cqw] text-noche"
                >
                  <span className="w-[2.4cqw] font-titulo text-[2.2cqw]">{i + 1}</span>
                  <span className="flex-1 truncate text-[2cqw] font-semibold">{j.nombre}</span>
                  <span className="whitespace-nowrap text-[1.4cqw] font-semibold">{premiosDe(estado)[j.codigo]?.emoji} {premiosDe(estado)[j.codigo]?.nombre}</span>
                </motion.li>
              ))}
            </ol>
            {/* Solo con la clasificación en pantalla: en pleno final, un toque de más borraría la partida */}
            {cineVisto && (
              <button onClick={() => volverASala('reiniciar')} className="boton absolute right-[4%] top-[5%] !text-[2.2cqw]">
                {tr('Jugar otra vez')}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {(fase === 'reglas' || fase === 'listos' || enQuiz) && (
        <button
          onClick={() => despachar({ tipo: fase === 'reglas' ? 'saltar' : 'cerrar', ahora: Date.now(), semilla: Math.random() })}
          className="boton absolute right-[3%] top-[4%] !bg-crema !px-[1.6cqw] !py-[0.5cqw] !text-[1.6cqw] !text-noche"
        >
          {fase === 'reglas' ? tr('Saltar reglas') : fase === 'listos' ? tr('Empezar ya') : tr('Cerrar pregunta')}
        </button>
      )}
      {fase === 'dados' && presentes(estado).some((j) => !estado.dados[j.codigo]) && (
        <button
          onClick={() => despachar({ tipo: 'cerrar', ahora: Date.now(), semilla: Math.random() })}
          className="boton absolute bottom-[4%] right-[3%] !bg-crema !px-[1.6cqw] !py-[0.5cqw] !text-[1.6cqw] !text-noche"
        >
          {tr('Tirar por quien falta')}
        </button>
      )}
      {ensayo && !espejo && (
        <div className="absolute left-1/2 top-[1%] z-10 flex -translate-x-1/2 items-center gap-[0.6cqw] rounded-full bg-noche/85 px-[1cqw] py-[0.3cqw] text-[1.15cqw] font-semibold text-crema">
          <span className="text-oro">{tr('Modo ensayo')}</span>
          {fase === 'sala' && (
            <a href={taller ? '/' : '/minijuegos'} className="rounded-full bg-crema px-[0.9cqw] py-[0.1cqw] text-noche">
              {taller ? tr('Ir a la partida') : tr('Probar minijuegos')}
            </a>
          )}
          {!estado.taller && fase !== 'sala' && fase !== 'fin' && fase !== 'batalla' && BATALLA.length > 0 && (
            <button onClick={() => despachar({ tipo: 'atajo', a: 'batalla', ahora: Date.now(), semilla: Math.random() })} className="rounded-full bg-crema px-[0.9cqw] py-[0.1cqw] text-noche">
              {tr('Saltar a la batalla')}
            </button>
          )}
          {!estado.taller && fase !== 'sala' && fase !== 'fin' && (
            <button onClick={() => despachar({ tipo: 'atajo', a: 'fin', ahora: Date.now(), semilla: Math.random() })} className="rounded-full bg-crema px-[0.9cqw] py-[0.1cqw] text-noche">
              {tr('Saltar al final')}
            </button>
          )}
        </div>
      )}
      {estado.taller && fase !== 'sala' && (
        <button onClick={() => despachar({ tipo: 'menu' })} className="boton absolute left-[2%] top-[4%] !bg-crema !px-[1.6cqw] !py-[0.5cqw] !text-[1.6cqw] !text-noche">
          {tr('← Minijuegos')}
        </button>
      )}
      {!estado.taller && fase !== 'sala' && fase !== 'fin' && fase !== 'reglas' && fase !== 'batalla' && (
        // La velita se va gastando con las rondas: es el reloj de la partida
        <div className="absolute left-[1.6%] top-[2%] flex flex-col items-center">
          <img src={`/arte/vela/${Math.min(4, 1 + Math.floor((estado.pregunta * 4) / PROGRAMA.length))}.webp`} alt="" className="h-[8cqw]" />
          <span className="rounded-full bg-noche/80 px-[0.7cqw] font-titulo text-[1.1cqw] text-crema">
            {tr('{n} de {m}', { n: estado.pregunta + 1, m: PROGRAMA.length })}
          </span>
        </div>
      )}
      {espejo && (
        <div className="absolute bottom-[1.5%] right-[2%] flex items-center gap-[1cqw] rounded-full bg-noche/85 py-[0.3cqw] pl-[1.2cqw] pr-[0.4cqw] text-[1.3cqw] text-crema">
          {tr('Pantalla espejo: la partida se dirige desde otra tele')}
          <span
            role="button"
            tabIndex={0}
            onClick={tomarControl}
            onKeyDown={(e) => e.key === 'Enter' && tomarControl()}
            className="cursor-pointer rounded-full bg-crema px-[1cqw] py-[0.2cqw] font-semibold text-noche"
          >
            {tr('Dirigir desde aquí')}
          </span>
        </div>
      )}
      {!conectada && (
        <p className="absolute left-1/2 top-[1.5%] -translate-x-1/2 rounded-full bg-acento px-[1.4cqw] py-[0.3cqw] text-[1.4cqw] font-semibold text-crema">
          {tr('Sin conexión con los celulares… reconectando')}
        </p>
      )}
      {!espejo && <Ajustes alReiniciar={() => volverASala('reiniciar')} alVaciar={() => volverASala('vaciar')} />}
      {(fase !== 'sala' || taller) && <Presentador pose={frase?.pose ?? 'reposo'} frase={frase?.texto || null} esquina quien={frase ? quienDice(frase.voz) : deTurno} />}
    </div>
  )
}
