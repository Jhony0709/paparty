'use client'

import { animate, AnimatePresence, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { duraciones } from '@/lib/duraciones'
import { FR } from '@/lib/edicion'
import { tr } from '@/lib/textos'
import { sfx, voz } from '@/lib/audio'
import { TITULO } from '@/lib/juego'
import { useBoca } from '@/components/partida/boca'
import { Nieve } from './nieve'

function Asoma({ y }: { y: MotionValue<string> }) {
  const { abierta, cerrada, boca, hay } = useBoca('reposo')
  return (
    <motion.div className="absolute left-0 top-0 w-full" style={{ y }}>
      <img src={cerrada} alt="" className="w-full" />
      {hay && (
        <img
          src={boca}
          alt=""
          data-boca={abierta}
          style={{ opacity: abierta ? 1 : 0 }}
          className="absolute left-0 top-0 w-full transition-opacity duration-[45ms]"
        />
      )}
    </motion.div>
  )
}

const ARTE = '/arte/intro'
const POP = 8.6
const PAUSA = POP - 0.05

// Al abrirse el regalo aparece primero la familia, entre confeti; el presentador sale de la caja un momento después
const FAMILIA = 2.4
const SALE = POP + FAMILIA
// A partir de ahí el ritmo lo marcan las dos locuciones del presentador.
const duracion = duraciones
const VOZ_1 = SALE + 0.6
const TITULO_EN = VOZ_1 + (duracion['intro-01'] ?? 3) + 0.3
const ESCENARIO_EN = TITULO_EN + (duracion['intro-02'] ?? 2.5) + 0.3
const DURACION = ESCENARIO_EN + 1.8

const tramo = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)))
const suave = (x: number) => x * x * x * (x * (6 * x - 15) + 10)
const frena = (x: number) => 1 - (1 - x) ** 3
const mezcla = (a: number, b: number, x: number) => a + (b - a) * x
// Llega pasándose un poco y vuelve, como un muelle
const rebote = (x: number) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2

const COLORES = ['#d7263d', '#f4b400', '#1b998b', '#2e86de', '#f6ecd6', '#ff8fa3']
/** Una explosión de confeti desde un punto de la escena. Los papelitos salen hacia arriba en abanico y caen girando */
function Confeti({ n, x, y, fuerza = 1, retraso = 0 }: { n: number; x: number; y: number; fuerza?: number; retraso?: number }) {
  // Siempre los mismos papelitos: sin azar en el render no hay diferencias entre servidor y navegador
  const piezas = Array.from({ length: n }, (_, i) => {
    const a = (i * 0.618034) % 1
    const b = (i * 0.754877) % 1
    const angulo = (-170 + 160 * a) * (Math.PI / 180)
    const alcance = (16 + 34 * b) * fuerza
    return { i, dx: Math.cos(angulo) * alcance * 1.5, dy: Math.sin(angulo) * alcance, giro: 360 + 900 * a, dura: 2.2 + 1.6 * b, lado: 0.7 + 0.9 * ((i * 0.37) % 1), color: COLORES[i % COLORES.length], redondo: i % 5 === 0 }
  })
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {piezas.map((p) => (
        <motion.span
          key={p.i}
          className="absolute block"
          style={{ left: `${x}%`, top: `${y}%`, width: `${p.lado}cqw`, height: `${p.redondo ? p.lado : p.lado * 0.45}cqw`, background: p.color, borderRadius: p.redondo ? '50%' : '0.1cqw' }}
          initial={{ x: 0, y: 0, opacity: 0, rotate: 0 }}
          animate={{ x: `${p.dx}cqw`, y: [`0cqw`, `${p.dy}cqw`, `${p.dy + 46}cqw`], opacity: [0, 1, 1, 0], rotate: p.giro }}
          transition={{ duration: p.dura, delay: retraso + (p.i % 7) * 0.02, ease: 'easeOut', y: { duration: p.dura, delay: retraso + (p.i % 7) * 0.02, times: [0, 0.32, 1], ease: ['easeOut', 'easeIn'] }, opacity: { duration: p.dura, delay: retraso + (p.i % 7) * 0.02, times: [0, 0.05, 0.75, 1] } }}
        />
      ))}
    </div>
  )
}

// Rectángulo 16:9 de la ventana del último piso dentro de la escena exterior (centro y ancho).
const CENTRO = { x: 0.39, y: 0.256 }
const FUGA = { x: 0.373, y: 0.2186 }
const ANCHO = 0.133
const ZOOM_FINAL = 1 / ANCHO
const ORIGEN = `${FUGA.x * 100}% ${FUGA.y * 100}%`
const HOLGURA = 1.35

const avance = (v: number) => ZOOM_FINAL ** suave(tramo(v, 0.3, 5.6))
const cruce = (v: number) => 1 + 0.75 * suave(tramo(v, 5.3, 7.2))
const grua = (v: number) => 1 - suave(tramo(v, 0, 3.5))
const ventana = (v: number) => {
  const z = avance(v)
  const e = cruce(v)
  return {
    x: e * (FUGA.x + (CENTRO.x - FUGA.x) * z + 0.014 * grua(v) - 0.5) + 0.5,
    y: e * (FUGA.y + (CENTRO.y - FUGA.y) * z + 0.009 * grua(v) - 0.5) + 0.5,
    lado: ANCHO * z * e,
  }
}
const salonEscala = (v: number) => {
  const pegado = ANCHO * avance(Math.min(v, 4.8)) * HOLGURA
  return v < 4.8 ? ANCHO * avance(v) * HOLGURA : mezcla(pegado, 1, suave(tramo(v, 4.8, 7.4)))
}

export function Intro({ congelar, onComenzar }: { congelar?: number; onComenzar: () => void }) {
  const t = useMotionValue(congelar ?? 0)
  const [fin, setFin] = useState(congelar !== undefined && congelar >= DURACION)

  const [esperando, setEsperando] = useState(false)
  const [fiesta, setFiesta] = useState(false)
  const control = useRef<ReturnType<typeof animate> | null>(null)

  const avanzar = (hasta: number, alLlegar: () => void) => {
    control.current = animate(t, hasta, { duration: hasta - t.get(), ease: 'linear', onComplete: alLlegar })
  }

  useEffect(() => {
    if (congelar !== undefined) return
    avanzar(PAUSA, () => {
      setEsperando(true)
      sfx('regalo-tiembla')
    })
    return () => control.current?.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [congelar])

  const abrirRegalo = () => {
    setEsperando(false)
    setFiesta(true)
    sfx('pop')
    setTimeout(() => sfx('victoria'), 350)
    const dichas = new Set<string>()
    const decir = (nombre: string, desde: number, v: number) => {
      if (v < desde || dichas.has(nombre)) return
      dichas.add(nombre)
      voz(nombre)
    }
    const soltar = t.on('change', (v) => {
      decir('intro-01', VOZ_1, v)
      decir('intro-02', TITULO_EN, v)
    })
    avanzar(DURACION, () => {
      soltar()
      setFin(true)
    })
  }

  const plano = (k: number) => ({
    scale: useTransform(t, (v) => avance(v) ** k),
    x: useTransform(t, (v) => `${1.4 * k * grua(v)}%`),
    y: useTransform(t, (v) => `${0.9 * k * grua(v)}%`),
    transformOrigin: ORIGEN,
  })
  const cielo = plano(0.12)
  const colinas = plano(0.3)
  const edificio = plano(1)
  const copos = plano(1.45)
  const pinos = plano(2.3)

  const paso = useTransform(t, cruce)
  const coposOp = useTransform(t, (v) => 1 - suave(tramo(v, 2.6, 4.2)))
  const vaiven = useTransform(t, (v) => Math.sin(v * 1.7) * 1.2)
  const nieve = useTransform(t, (v) => 1 - suave(tramo(v, 2, 4.2)))
  const hueco = useTransform(t, (v) => suave(tramo(v, 2.6, 4.6)))
  const marco = useTransform(t, (v) => 1 - suave(tramo(v, 6.1, 7)))
  const exterior = useTransform(t, (v) => (v < 7.4 ? 1 : 0))

  const recorte = useTransform(t, (v) => {
    const { x, y, lado } = ventana(v)
    const m = (n: number) => `${Math.max(0, n) * 100}%`
    return `inset(${m(y - lado / 2)} ${m(1 - x - lado / 2)} ${m(1 - y - lado / 2)} ${m(x - lado / 2)})`
  })
  const ventanaX = useTransform(t, (v) => `${(ventana(v).x - 0.5) * 100}%`)
  const ventanaY = useTransform(t, (v) => `${(ventana(v).y - 0.5) * 100}%`)
  const marcoEscala = useTransform(t, (v) => ventana(v).lado)
  const salon = useTransform(t, salonEscala)
  const salonX = useTransform(t, (v) => `${(ventana(v).x - 0.5) * 100 - 1.2 * (1 - suave(tramo(v, 5, 9)))}%`)
  const familia = useTransform(t, (v) => 1 + 0.3 * (salonEscala(v) - 1))
  const familiaX = useTransform(t, (v) => `${-0.8 * (1 - suave(tramo(v, 5, 9)))}%`)
  const cerca = useTransform(t, (v) => 1 + 1.8 * (salonEscala(v) - 1))
  const cercaX = useTransform(t, (v) => `${-3 * (1 - suave(tramo(v, 5, 9)))}%`)
  const temblor = useTransform(t, (v) => {
    const fuerza = Math.sin(Math.PI * tramo(v, 7.1, 7.7)) ** 2 + Math.sin(Math.PI * tramo(v, 7.9, POP)) ** 2
    return Math.sin((v - 7.1) * 18) * 3.5 * fuerza
  })
  const cerrado = useTransform(t, (v) => 1 - tramo(v, POP, POP + 0.18))
  const abierto = useTransform(t, (v) => tramo(v, POP - 0.02, POP + 0.16))
  const cajaY = useTransform(t, (v) => 1 + 0.05 * Math.sin(Math.PI * tramo(v, POP, POP + 0.5)))
  const tapaY = useTransform(t, (v) => `${-520 * frena(tramo(v, POP, POP + 1.3))}%`)
  const tapaGiro = useTransform(t, (v) => 40 * frena(tramo(v, POP, POP + 1.3)))
  const tapa = useTransform(t, (v) => tramo(v, POP - 0.02, POP + 0.16) * (1 - suave(tramo(v, POP + 0.6, POP + 1.3))))
  const sale = useTransform(t, (v) => `${100 - 103 * frena(tramo(v, SALE + 0.25, SALE + 1.3))}%`)
  // La familia no está en el salón hasta que se abre el regalo: entonces salta a escena
  const llega = (v: number) => tramo(v, POP + 0.25, POP + 1.05)
  const familiaOp = useTransform(t, (v) => tramo(v, POP + 0.25, POP + 0.55))
  const familiaSalto = useTransform(t, (v) => 0.82 + 0.18 * rebote(llega(v)))
  const familiaSube = useTransform(t, (v) => `${7 * (1 - rebote(llega(v)))}%`)
  const destello = useTransform(t, (v) => 0.4 * Math.sin(Math.PI * tramo(v, POP - 0.1, POP + 0.9)) ** 2)

  const sombra = useTransform(
    t,
    (v) => 0.5 * suave(tramo(v, TITULO_EN - 0.1, TITULO_EN + 0.7)) * (1 - suave(tramo(v, ESCENARIO_EN, ESCENARIO_EN + 1.2))),
  )
  const titulo = useTransform(t, (v) => suave(tramo(v, TITULO_EN, TITULO_EN + 0.7)))
  const tituloEscala = useTransform(
    t,
    (v) =>
      (0.72 + 0.08 * frena(tramo(v, TITULO_EN, TITULO_EN + 1))) *
      (1 - 0.25 * suave(tramo(v, ESCENARIO_EN, ESCENARIO_EN + 1.2))),
  )
  const tituloTop = useTransform(t, (v) => `${19 - 5 * suave(tramo(v, ESCENARIO_EN, ESCENARIO_EN + 1.2))}%`)
  const escenario = useTransform(t, (v) => suave(tramo(v, ESCENARIO_EN, ESCENARIO_EN + 1.2)))
  const vineta = useTransform(t, (v) => 1 - suave(tramo(v, ESCENARIO_EN, ESCENARIO_EN + 1.2)))
  const boton = useTransform(t, (v) => suave(tramo(v, ESCENARIO_EN + 1, DURACION)))

  const interior = (
    <motion.div className="absolute inset-0" style={{ scale: salon, x: salonX, y: ventanaY }}>
      <img src={`${ARTE}/salon.webp`} alt="" className="capa" />
      <motion.div className="absolute inset-0 origin-bottom" style={{ scale: familia, x: familiaX }}>
        <div className="sombra-suelo" />
        {/* Cada edición tiene a su familia, que aparece al abrirse el regalo */}
        <motion.img
          src={`${ARTE}/${FR ? 'salon-familia-fr' : 'salon-familia-sola'}.webp`}
          alt=""
          className="capa origin-bottom"
          style={{ opacity: familiaOp, scale: familiaSalto, y: familiaSube }}
        />
        <motion.div
          className="absolute origin-bottom"
          style={{ left: '40.49%', top: '65.46%', width: '19.68%' }}
          animate={{ rotate: esperando ? [0, -3, 3, -2, 2, 0] : 0 }}
          transition={esperando ? { duration: 0.8, repeat: Infinity, repeatDelay: 1.4 } : { duration: 0.2 }}
        >
          <motion.img
            src={`${ARTE}/regalo-cerrado.webp`}
            alt=""
            className="w-full origin-bottom"
            style={{ rotate: temblor, opacity: cerrado }}
          />
        </motion.div>
        <motion.img
          src={`${ARTE}/regalo-caja.webp`}
          alt=""
          className="absolute origin-bottom"
          style={{ left: '40.1%', bottom: '1.2%', width: '20.5%', scaleY: cajaY, opacity: abierto }}
        />
        <motion.div
          className="absolute overflow-hidden"
          style={{
            left: '36.56%',
            width: '27.47%',
            top: '36%',
            bottom: '24%',
            clipPath: 'polygon(0 0, 100% 0, 100% 86%, 50% 100%, 0 86%)',
            opacity: abierto,
          }}
        >
          <Asoma y={sale} />
        </motion.div>
        <motion.img
          src={`${ARTE}/regalo-tapa.webp`}
          alt=""
          className="absolute"
          style={{ left: '39.6%', top: '61%', width: '21.5%', y: tapaY, rotate: tapaGiro, opacity: tapa }}
        />
      </motion.div>
      <motion.img
        src={`${ARTE}/salon-primer-plano.webp`}
        alt=""
        className="capa"
        style={{ scale: cerca, x: cercaX }}
      />
    </motion.div>
  )

  return (
    <div className="escena">
      <motion.div className="absolute inset-0" style={{ scale: paso, opacity: exterior }}>
        <motion.img src={`${ARTE}/ext-cielo.webp`} alt="" className="capa" style={cielo} />
        <motion.img src={`${ARTE}/ext-colinas.webp`} alt="" className="capa" style={colinas} />
        <motion.img src={`${ARTE}/ext-edificio.webp`} alt="" className="capa" style={edificio} />
      </motion.div>

      <motion.div className="absolute inset-0" style={{ clipPath: recorte, opacity: hueco }}>
        {interior}
        <motion.img
          src={`${ARTE}/ventana-marco.webp`}
          alt=""
          className="capa"
          style={{ scale: marcoEscala, x: ventanaX, y: ventanaY, opacity: marco }}
        />
      </motion.div>

      <motion.div className="absolute inset-0" style={{ scale: paso, opacity: exterior }}>
        <motion.img
          src={`${ARTE}/ext-copos.webp`}
          alt=""
          className="capa"
          style={{ ...copos, opacity: coposOp, rotate: vaiven }}
        />
        <motion.img src={`${ARTE}/ext-pinos.webp`} alt="" className="capa" style={pinos} />
      </motion.div>

      <motion.div className="absolute inset-0" style={{ opacity: nieve }}>
        <Nieve />
      </motion.div>

      <motion.div className="vineta" style={{ opacity: vineta }} />
      {fiesta && (
        <>
          <Confeti n={110} x={50} y={68} fuerza={1.15} />
          <Confeti n={45} x={12} y={96} fuerza={0.9} retraso={0.45} />
          <Confeti n={45} x={88} y={96} fuerza={0.9} retraso={0.6} />
          <Confeti n={70} x={50} y={62} retraso={FAMILIA + 0.3} />
        </>
      )}
      <motion.div className="absolute inset-0 bg-white" style={{ opacity: destello }} />
      <motion.div className="absolute inset-0 bg-black" style={{ opacity: sombra }} />
      <motion.img src={`${ARTE}/escenario.webp`} alt="" className="capa" style={{ opacity: escenario }} />

      <motion.h1
        className="titulo absolute left-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ top: tituloTop, opacity: titulo, scale: tituloEscala }}
      >
        {TITULO}
      </motion.h1>

      <AnimatePresence>
        {esperando && (
          <motion.button
            key="abrir"
            onClick={abrirRegalo}
            className="boton absolute bottom-[7%] right-[4%]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
            {tr('Abrir el regalo')}
          </motion.button>
        )}
      </AnimatePresence>

      <motion.button
        onClick={onComenzar}
        disabled={!fin}
        className={`boton absolute bottom-[9%] left-1/2 -translate-x-1/2 ${fin ? '' : 'pointer-events-none'}`}
        style={{ opacity: boton }}
      >
        {tr('Comenzar')}
      </motion.button>
    </div>
  )
}
