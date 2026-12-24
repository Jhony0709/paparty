import { Howl, Howler } from 'howler'
import { FR } from './edicion'

const VOLUMEN = { musica: 0.35, sfx: 0.8, voz: 1 }
const BAJO_VOZ = 0.3

const efectos = new Map<string, Howl>()
const voces = new Map<string, Howl>()
let musica: { nombre: string; pista: Howl } | null = null
let hablando: Howl | null = null
let analizador: AnalyserNode | null = null
let muestras = new Uint8Array(0)

export type CanalAudio = 'musica' | 'sfx' | 'voz'
const CLAVE = 'audio'
const activo: Record<CanalAudio, boolean> = { musica: true, sfx: true, voz: true }
try {
  if (typeof localStorage !== 'undefined') Object.assign(activo, JSON.parse(localStorage.getItem(CLAVE) ?? '{}'))
} catch {}

export const ajustesAudio = () => ({ ...activo })

/** Silencia o devuelve la música, los efectos o las voces; se recuerda en este navegador */
export function activarAudio(canal: CanalAudio, si: boolean) {
  activo[canal] = si
  try {
    localStorage.setItem(CLAVE, JSON.stringify(activo))
  } catch {}
  if (canal === 'musica') musica?.pista.mute(!si)
  if (canal === 'voz') hablando?.mute(!si)
  if (canal === 'sfx' && !si) efectos.forEach((e) => e.stop())
}

// La voz pasa por un analizador para que la boca del presentador siga el volumen.
// El analizador sale a un volumen cero: Safari no procesa nodos que no acaban en los altavoces
function escuchar(h: Howl) {
  const nodo = (h as unknown as { _sounds?: { _node?: AudioNode }[] })._sounds?.[0]?._node
  const ctx = Howler.ctx
  if (!ctx || typeof nodo?.connect !== 'function') return
  if (!analizador) {
    analizador = ctx.createAnalyser()
    analizador.fftSize = 1024
    muestras = new Uint8Array(analizador.fftSize)
    const mudo = ctx.createGain()
    mudo.gain.value = 0
    analizador.connect(mudo).connect(ctx.destination)
  }
  nodo.connect(analizador)
}

/** Volumen de lo que dice el presentador ahora mismo, de 0 a 1; -1 si habla pero no se puede medir */
export function nivelVoz() {
  if (!hablando?.playing()) return 0
  if (!analizador) return -1
  analizador.getByteTimeDomainData(muestras)
  let suma = 0
  for (const m of muestras) suma += (m - 128) ** 2
  return Math.sqrt(suma / muestras.length) / 128
}

const efecto = (nombre: string) => {
  let h = efectos.get(nombre)
  if (!h) {
    h = new Howl({ src: [`/audio/sfx/${nombre}.mp3`], volume: VOLUMEN.sfx })
    efectos.set(nombre, h)
  }
  return h
}

const frase = (nombre: string) => {
  let h = voces.get(nombre)
  if (!h) {
    const restaurar = () => musica?.pista.fade(musica.pista.volume(), VOLUMEN.musica, 400)
    const nueva: Howl = new Howl({
      src: [`/audio/voz/${FR ? 'fr/' : ''}${nombre}.mp3`],
      volume: VOLUMEN.voz,
      onplay: () => {
        escuchar(nueva)
        musica?.pista.fade(musica.pista.volume(), VOLUMEN.musica * BAJO_VOZ, 200)
      },
      onend: restaurar,
      onstop: restaurar,
    })
    voces.set(nombre, nueva)
    h = nueva
  }
  return h
}

/** Descarga de antemano lo que va a sonar pronto, para que no llegue tarde */
export function precargar({ sfx = [], voz = [] }: { sfx?: string[]; voz?: string[] }) {
  sfx.forEach(efecto)
  voz.forEach(frase)
}

export function sfx(nombre: string) {
  if (activo.sfx) efecto(nombre).play()
}

export function ponerMusica(nombre: string | null) {
  if (musica?.nombre === nombre) return
  const anterior = musica?.pista
  if (anterior) {
    anterior.fade(anterior.volume(), 0, 700)
    setTimeout(() => anterior.unload(), 800)
  }
  musica = null
  if (!nombre) return
  // html5: empieza a sonar mientras se descarga, en vez de esperar el archivo entero
  const pista = new Howl({ src: [`/audio/musica/${nombre}.mp3`], loop: true, volume: 0, html5: true })
  pista.mute(!activo.musica)
  pista.play()
  pista.fade(0, VOLUMEN.musica, 900)
  musica = { nombre, pista }
}

export function voz(nombre: string) {
  hablando?.stop()
  hablando = frase(nombre)
  // Silenciada suena igual por dentro: los tiempos del juego no cambian
  hablando.mute(!activo.voz)
  hablando.play()
}
