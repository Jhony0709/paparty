'use client'

import { useEffect, useRef, useState } from 'react'
import { GESTOS, PUNTOS_GESTO } from '@/lib/partida/preguntas'
import { tr } from '@/lib/textos'
import { pip } from '@/lib/toque'

type Props = { abierto: boolean; cerrado: boolean; enviar: (n: number) => void }
/** sensor = se juega con el sensor; boton = no hay permiso o no existe, se juega tocando */
type Modo = 'pedir' | 'sensor' | 'boton'

// Lo que se activó en la práctica sigue activo en la ronda de verdad: no se vuelve a pedir permiso.
// Se suelta al pasar a otra cosa, para que el micrófono o la cámara no queden encendidos
type Detector = { detectForVideo: (v: HTMLVideoElement, t: number) => { faceBlendshapes?: { categories: { categoryName: string; score: number }[] }[] }; close: () => void }
const activo: { movimiento?: boolean; giro?: boolean; audio?: { flujo: MediaStream; ctx: AudioContext }; camara?: { flujo: MediaStream; detector: Detector } } = {}
// Y quien se quedó sin sensor sigue con el botón, sin que se lo vuelvan a preguntar en cada ronda
const sin: Record<string, boolean> = {}
function useRecordar(juego: string, modo: string) {
  useEffect(() => {
    if (modo === 'boton') sin[juego] = true
  }, [juego, modo])
}
const inicial = (juego: string, yaActivo: unknown): Modo => (yaActivo ? 'sensor' : sin[juego] ? 'boton' : 'pedir')

export function liberarSensores() {
  activo.audio?.flujo.getTracks().forEach((t) => t.stop())
  void activo.audio?.ctx.close()
  activo.camara?.flujo.getTracks().forEach((t) => t.stop())
  activo.camara?.detector.close()
  delete activo.audio
  delete activo.camara
}

const BOTON = 'flex aspect-square w-full max-w-xs touch-manipulation select-none flex-col items-center justify-center rounded-full border-8 border-crema bg-acento font-titulo text-4xl transition-transform duration-75 active:scale-90 disabled:opacity-50'
const pide = (Evento: unknown) => (Evento as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission

/** Lleva la cuenta en el celular y manda el total cada segundo (con ocho celulares, más seguido se acerca al tope del canal) y al sonar el «¡Tiempo!» */
function useMarcador(enviar: (n: number) => void, cerrado: boolean) {
  const [n, setN] = useState(0)
  const cuenta = useRef(0)
  const mandado = useRef(0)
  const manda = useRef(enviar)
  manda.current = enviar
  const soltar = () => {
    if (cuenta.current === mandado.current) return
    mandado.current = cuenta.current
    manda.current(cuenta.current)
  }
  useEffect(() => {
    const id = setInterval(soltar, 1000)
    return () => {
      clearInterval(id)
      soltar()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (cerrado) soltar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cerrado])
  const poner = (valor: number) => {
    if (valor <= cuenta.current) return
    cuenta.current = valor
    setN(valor)
  }
  return { n, cuenta, poner, sumar: (mas = 1) => poner(cuenta.current + mas) }
}

/** Botón para dar permiso al sensor. Hace falta un toque: los navegadores no dejan pedirlo solos */
function Activar({ que, alTocar }: { que: string; alTocar: () => void }) {
  return (
    <>
      <button onClick={alTocar} className={`${BOTON} !rounded-[3rem] bg-oro text-noche`}>
        <span className="text-7xl">👆</span>
        {tr('Toca para activar')}
      </button>
      <p className="text-xl opacity-80">{que}</p>
    </>
  )
}

const estado = (p: Props) => (p.cerrado ? tr('¡Tiempo!') : p.abierto ? '' : tr('Espera…'))

/** Agita el regalo: cada sacudida del celular cuenta. Sin sensor, cada toque */
export function Agita(p: Props) {
  const { n, sumar } = useMarcador(p.enviar, p.cerrado)
  const [modo, setModo] = useState<Modo>(inicial('agita', activo.movimiento))
  useRecordar('agita', modo)
  const vivo = useRef(false)
  vivo.current = p.abierto && !p.cerrado

  const activar = async () => {
    try {
      const permiso = pide(globalThis.DeviceMotionEvent)
      if (permiso && (await permiso.call(globalThis.DeviceMotionEvent)) !== 'granted') return setModo('boton')
      setModo(window.isSecureContext && 'DeviceMotionEvent' in window ? 'sensor' : 'boton')
    } catch {
      setModo('boton')
    }
  }

  useEffect(() => {
    if (modo !== 'sensor') return
    let ultima = 0
    let previa: number | null = null
    let llego = false
    const oir = (ev: DeviceMotionEvent) => {
      const sin = ev.acceleration
      const con = ev.accelerationIncludingGravity
      const a = sin && sin.x !== null ? sin : con
      if (!a || a.x === null) return
      llego = true
      activo.movimiento = true
      const fuerza = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0)
      // Sin la gravidad aparte, se mide el cambio brusco entre dos lecturas
      const golpe = a === sin ? fuerza > 13 : previa !== null && Math.abs(fuerza - previa) > 7
      previa = fuerza
      const ahora = performance.now()
      if (golpe && vivo.current && ahora - ultima > 110) {
        ultima = ahora
        sumar()
      }
    }
    window.addEventListener('devicemotion', oir)
    // Hay celulares que dan el permiso pero no mandan lecturas: se pasa al botón
    const id = setTimeout(() => !llego && setModo('boton'), 2000)
    return () => {
      window.removeEventListener('devicemotion', oir)
      clearTimeout(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo])

  if (modo === 'pedir') return <Activar que={tr('Para contar tus sacudidas hace falta el sensor de movimiento.')} alTocar={activar} />
  return (
    <>
      <button disabled={!vivo.current || modo === 'sensor'} onPointerDown={() => modo === 'boton' && vivo.current && sumar()} className={`${BOTON} disabled:opacity-100`}>
        <span className={`text-8xl ${vivo.current ? 'animate-bounce' : ''}`}>🎁</span>
        <span className="text-6xl">{n}</span>
        {estado(p)}
      </button>
      <p className="text-xl opacity-80">{modo === 'sensor' ? tr('¡Sacude el celular con ganas! Agárralo bien.') : tr('Sin sensor: toca el regalo sin parar.')}</p>
    </>
  )
}

/** Sopla la velita: cuenta las décimas de segundo soplando sobre el micrófono. Sin micrófono, manteniendo el dedo */
export function Sopla(p: Props) {
  const { n, cuenta, poner } = useMarcador(p.enviar, p.cerrado)
  const [modo, setModo] = useState<Modo>(inicial('sopla', activo.audio))
  useRecordar('sopla', modo)
  const [nivel, setNivel] = useState(0)
  const pulsado = useRef(false)
  const vivo = useRef(false)
  vivo.current = p.abierto && !p.cerrado

  const activar = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) return setModo('boton')
      // Sin filtros: lo que se quiere oír es justo el ruido del aire
      const flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
      activo.audio = { flujo, ctx: new AudioContext() }
      setModo('sensor')
    } catch {
      setModo('boton')
    }
  }

  useEffect(() => {
    if (modo === 'pedir') return
    let analizador: AnalyserNode | null = null
    let muestras = new Uint8Array(0)
    let fuente: MediaStreamAudioSourceNode | null = null
    if (modo === 'sensor' && activo.audio) {
      void activo.audio.ctx.resume()
      analizador = activo.audio.ctx.createAnalyser()
      analizador.fftSize = 1024
      muestras = new Uint8Array(analizador.fftSize)
      fuente = activo.audio.ctx.createMediaStreamSource(activo.audio.flujo)
      fuente.connect(analizador)
    }
    let acumulado = cuenta.current * 100
    let antes = performance.now()
    const id = setInterval(() => {
      const ahora = performance.now()
      const paso = ahora - antes
      antes = ahora
      let fuerza = pulsado.current ? 0.5 : 0
      if (analizador) {
        analizador.getByteTimeDomainData(muestras)
        let suma = 0
        for (const m of muestras) suma += (m - 128) ** 2
        fuerza = Math.sqrt(suma / muestras.length) / 128
      }
      setNivel(Math.min(1, fuerza * 2.2))
      // El soplido satura el micrófono; una voz cerca no llega a tanto. Con el dedo cuenta la mitad
      if (vivo.current && fuerza > 0.16) {
        acumulado += analizador ? paso : paso / 2
        poner(Math.floor(acumulado / 100))
      }
    }, 60)
    return () => {
      clearInterval(id)
      fuente?.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo])

  if (modo === 'pedir') return <Activar que={tr('Para oír tu soplido hace falta el micrófono. No se graba ni se envía nada.')} alTocar={activar} />
  return (
    <>
      <button
        disabled={!vivo.current}
        onPointerDown={() => (pulsado.current = modo === 'boton')}
        onPointerUp={() => (pulsado.current = false)}
        onPointerLeave={() => (pulsado.current = false)}
        className={`${BOTON} bg-noche disabled:opacity-100`}
      >
        <span className="leading-none transition-[font-size] duration-100" style={{ fontSize: `${3 + nivel * 5}rem` }}>
          🔥
        </span>
        <span className="text-6xl">🕯️</span>
        <span className="text-4xl text-oro">{(n / 10).toFixed(1)} s</span>
        {estado(p)}
      </button>
      <p className="text-xl opacity-80">{modo === 'sensor' ? tr('Sopla fuerte y seguido sobre el micrófono, abajo del celular.') : tr('Sin micrófono: mantén el dedo sobre la vela.')}</p>
    </>
  )
}

/** Radio del aro de Equilibrio, en la escala del tablero (de −1 a 1): en pantalla mide el 22 % del lado */
const RADIO_ARO = 0.22

/** Equilibrio: se inclina el celular para mover el aro y atrapar la vela, que no para quieta. Sin sensor, con el dedo */
export function Equilibrio(p: Props) {
  const { n, cuenta, poner } = useMarcador(p.enviar, p.cerrado)
  const [modo, setModo] = useState<Modo>(inicial('equilibrio', activo.giro))
  useRecordar('equilibrio', modo)
  const [dibujo, setDibujo] = useState({ x: 0, y: 0, vx: 0, vy: 0, dentro: false })
  const aro = useRef({ x: 0, y: 0 })
  const cero = useRef<{ b: number; g: number } | null>(null)
  const vivo = useRef(false)
  vivo.current = p.abierto && !p.cerrado
  const limita = (v: number) => Math.max(-1, Math.min(1, v))

  const activar = async () => {
    try {
      const permiso = pide(globalThis.DeviceOrientationEvent)
      if (permiso && (await permiso.call(globalThis.DeviceOrientationEvent)) !== 'granted') return setModo('boton')
      setModo(window.isSecureContext && 'DeviceOrientationEvent' in window ? 'sensor' : 'boton')
    } catch {
      setModo('boton')
    }
  }

  useEffect(() => {
    if (modo === 'pedir') return
    let llego = false
    const oir = (ev: DeviceOrientationEvent) => {
      if (ev.beta === null || ev.gamma === null) return
      llego = true
      activo.giro = true
      // La postura en que cada uno sostiene el celular al empezar es su «plano»
      cero.current ??= { b: ev.beta, g: ev.gamma }
      aro.current = { x: limita((ev.gamma - cero.current.g) / 28), y: limita((ev.beta - cero.current.b) / 28) }
    }
    if (modo === 'sensor') window.addEventListener('deviceorientation', oir)
    const sinDatos = setTimeout(() => modo === 'sensor' && !llego && setModo('boton'), 2000)
    const t0 = performance.now()
    let acumulado = cuenta.current * 100
    let antes = t0
    const id = setInterval(() => {
      const ahora = performance.now()
      const t = (ahora - t0) / 1000
      // La vela se mueve rápido y el aro es pequeño: hay que seguirla de verdad
      const [vx, vy] = [0.6 * Math.sin(t * 1.6), 0.6 * Math.sin(t * 2.4 + 1)]
      const dentro = Math.hypot(aro.current.x - vx, aro.current.y - vy) < RADIO_ARO
      if (vivo.current && dentro) {
        acumulado += ahora - antes
        poner(Math.floor(acumulado / 100))
      }
      antes = ahora
      setDibujo({ ...aro.current, vx, vy, dentro })
    }, 40)
    return () => {
      window.removeEventListener('deviceorientation', oir)
      clearTimeout(sinDatos)
      clearInterval(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo])

  if (modo === 'pedir') return <Activar que={tr('Para saber cómo inclinas el celular hace falta el sensor de movimiento.')} alTocar={activar} />
  const en = (v: number) => `${50 + v * 42}%`
  const conDedo = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (modo !== 'boton') return
    const r = ev.currentTarget.getBoundingClientRect()
    aro.current = { x: limita(((ev.clientX - r.left) / r.width - 0.5) / 0.42), y: limita(((ev.clientY - r.top) / r.height - 0.5) / 0.42) }
  }
  return (
    <>
      <div onPointerMove={conDedo} onPointerDown={conDedo} className="relative aspect-square w-full max-w-xs touch-none rounded-[2.5rem] border-8 border-crema bg-noche">
        <span className={`absolute h-[22%] w-[22%] -translate-x-1/2 -translate-y-1/2 rounded-full border-8 ${dibujo.dentro ? 'border-oro bg-oro/30' : 'border-crema'}`} style={{ left: en(dibujo.x), top: en(dibujo.y) }} />
        <span className="absolute -translate-x-1/2 -translate-y-1/2 text-4xl" style={{ left: en(dibujo.vx), top: en(dibujo.vy) }}>
          🕯️
        </span>
      </div>
      <p className="font-titulo text-4xl text-oro">
        {(n / 10).toFixed(1)} s {estado(p)}
      </p>
      <p className="text-xl opacity-80">{modo === 'sensor' ? tr('Inclina el celular para mover el aro y atrapar la vela.') : tr('Sin sensor: mueve el aro con el dedo y atrapa la vela.')}</p>
    </>
  )
}

// El reconocimiento de caras se descarga solo cuando hace falta: pesa demasiado para cargarlo siempre
const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0'
const MODELO = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
type Rasgos = Record<string, number>
/** Qué tiene que verse en la cara para dar por hecho cada gesto de GESTOS */
const HECHO: ((r: Rasgos) => boolean)[] = [
  // Umbrales holgados: con poca luz o gafas la cámara ve los gestos más flojos de lo que son
  (r) => (r.mouthSmileLeft + r.mouthSmileRight) / 2 > 0.4,
  (r) => r.jawOpen > 0.35,
  (r) => r.mouthPucker > 0.4 || r.mouthFunnel > 0.4,
  // Guiño: basta con que un ojo esté claramente más cerrado que el otro
  (r) => Math.abs(r.eyeBlinkLeft - r.eyeBlinkRight) > 0.25 && Math.max(r.eyeBlinkLeft, r.eyeBlinkRight) > 0.4,
  (r) => r.browInnerUp > 0.4 || (r.browOuterUpLeft + r.browOuterUpRight) / 2 > 0.4,
]

/** Sin cámara, lo que hay que esperar entre un gesto y otro: si no, ganaría quien toque más rápido */
const PAUSA_BOTON = 2200

/** Pon la cara: un gesto tras otro ante la cámara hasta que se acabe el tiempo; gana quien más haga. Sin cámara, se da por hecho con un botón y vale menos */
export function Cara({ gestos, ...p }: Props & { gestos: number[] }) {
  const { cuenta, poner } = useMarcador(p.enviar, p.cerrado)
  const [modo, setModo] = useState<Modo | 'cargando'>(inicial('cara', activo.camara))
  useRecordar('cara', modo)
  const [hechos, setHechos] = useState(0)
  // Si la cámara no ve la cara o se atasca en un gesto, se avisa y se ofrece darlo por hecho (vale menos)
  const [sinCara, setSinCara] = useState(false)
  const [atascado, setAtascado] = useState(false)
  const [descansa, setDescansa] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const van = useRef(0)
  const vivo = useRef(false)
  vivo.current = p.abierto && !p.cerrado

  const lograr = (valor: number) => {
    if (!vivo.current) return
    van.current++
    setHechos(van.current)
    pip('bien')
    poner(cuenta.current + valor)
  }
  const lograrRef = useRef(lograr)
  lograrRef.current = lograr

  const activar = async () => {
    setModo('cargando')
    let flujo: MediaStream | null = null
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('sin cámara')
      flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 480, height: 480 }, audio: false })
      // Se importa en tiempo de ejecución para que no entre en el paquete de la página
      const mp = await (new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>)(`${MP}/vision_bundle.mjs`)
      const archivos = await mp.FilesetResolver.forVisionTasks(`${MP}/wasm`)
      const crear = (delegate: 'GPU' | 'CPU'): Promise<Detector> =>
        mp.FaceLandmarker.createFromOptions(archivos, { baseOptions: { modelAssetPath: MODELO, delegate }, outputFaceBlendshapes: true, runningMode: 'VIDEO', numFaces: 1 })
      // En algunos celulares la aceleración gráfica falla: entonces se usa el procesador, más lento pero seguro
      const detector: Detector = await crear('GPU').catch(() => crear('CPU'))
      activo.camara = { flujo, detector }
      setModo('sensor')
    } catch {
      flujo?.getTracks().forEach((t) => t.stop())
      setModo('boton')
    }
  }

  useEffect(() => {
    if (modo !== 'sensor' || !video.current || !activo.camara) return
    const v = video.current
    const { detector } = activo.camara
    v.srcObject = activo.camara.flujo
    void v.play().catch(() => {})
    let desde = 0
    let ultimaCara = performance.now()
    let enEste = performance.now()
    let cual = -1
    const id = setInterval(() => {
      if (!vivo.current || v.readyState < 2) return
      const ya = performance.now()
      if (cual !== van.current) {
        cual = van.current
        enEste = ya
        setAtascado(false)
      }
      try {
        const cara = detector.detectForVideo(v, ya).faceBlendshapes?.[0]
        const rasgos: Rasgos = Object.fromEntries((cara?.categories ?? []).map((c) => [c.categoryName, c.score]))
        if (cara) ultimaCara = ya
        setSinCara(ya - ultimaCara > 1200)
        // Hay que aguantar el gesto un instante para que no cuente uno de pasada
        if (cara && HECHO[gestos[van.current % gestos.length]](rasgos)) {
          desde ||= ya
          if (ya - desde > 220) {
            desde = 0
            lograrRef.current(PUNTOS_GESTO)
          }
        } else desde = 0
      } catch {}
      if (ya - enEste > 5000) setAtascado(true)
    }, 110)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo])

  if (modo === 'pedir') return <Activar que={tr('Para ver tu gesto hace falta la cámara. La imagen no sale de tu celular.')} alTocar={activar} />
  if (modo === 'cargando')
    return (
      <>
        <p className="font-titulo text-3xl">{tr('Preparando la cámara…')}</p>
        {/* Con mala conexión tarda: se puede ir jugando con el botón, y al terminar de cargar pasa sola a la cámara */}
        <button onClick={() => setModo('boton')} className="rounded-full border-2 border-crema/70 px-6 py-3 text-xl font-semibold">
          {tr('Empezar sin cámara')}
        </button>
      </>
    )
  const gesto = GESTOS[gestos[hechos % gestos.length]]
  return (
    <>
      <div className="relative aspect-square w-full max-w-xs overflow-hidden rounded-[2.5rem] border-8 border-crema bg-noche">
        {modo === 'sensor' && <video ref={video} playsInline muted className="h-full w-full -scale-x-100 object-cover" />}
        <span className="absolute inset-x-0 bottom-2 text-center text-8xl drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)]">{gesto.emoji}</span>
      </div>
      <p className="font-titulo text-3xl text-oro">{p.cerrado ? tr('¡Tiempo!') : p.abierto ? gesto.nombre : tr('Espera…')}</p>
      <p className="text-xl opacity-80">{tr('Gestos hechos: {n}', { n: hechos })}</p>
      {modo === 'sensor' && sinCara && <p className="text-lg font-semibold text-oro">{tr('No veo tu cara: acércate y busca luz')}</p>}
      {modo === 'sensor' && atascado && p.abierto && !p.cerrado && (
        <button onClick={() => lograr(60)} className="w-full max-w-xs rounded-2xl border-2 border-crema/70 py-3 text-lg font-semibold">
          {tr('¿No te reconoce? Toca aquí')}
        </button>
      )}
      {modo === 'boton' && (
        <button disabled={!vivo.current || descansa} onClick={() => {
            lograr(60)
            setDescansa(true)
            setTimeout(() => setDescansa(false), PAUSA_BOTON)
          }} className="w-full max-w-xs rounded-2xl border-4 border-crema bg-acento py-4 font-titulo text-2xl disabled:opacity-50">
          {tr('Sin cámara: toca cuando lo hagas')}
        </button>
      )}
    </>
  )
}
