/** Pequeñas respuestas del celular al tocar: un pitido corto y, donde el teléfono lo permite, una vibración */
let ctx: AudioContext | null = null

const TONOS = {
  /** Al mandar una respuesta */
  toque: { hz: [660], ms: 70, vibra: 15 },
  /** Cuenta atrás */
  tic: { hz: [520], ms: 90, vibra: 20 },
  ya: { hz: [660, 990], ms: 110, vibra: 60 },
  bien: { hz: [660, 880, 1320], ms: 90, vibra: 40 },
  mal: { hz: [330, 220], ms: 140, vibra: 90 },
}

export function pip(tipo: keyof typeof TONOS) {
  const t = TONOS[tipo]
  try {
    navigator.vibrate?.(t.vibra)
    const Clase = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Clase) return
    ctx ??= new Clase()
    if (ctx.state === 'suspended') void ctx.resume()
    t.hz.forEach((hz, i) => {
      const cuando = ctx!.currentTime + (i * t.ms) / 1000
      const osc = ctx!.createOscillator()
      const vol = ctx!.createGain()
      osc.type = 'triangle'
      osc.frequency.value = hz
      vol.gain.setValueAtTime(0.0001, cuando)
      vol.gain.exponentialRampToValueAtTime(0.18, cuando + 0.01)
      vol.gain.exponentialRampToValueAtTime(0.0001, cuando + t.ms / 1000)
      osc.connect(vol).connect(ctx!.destination)
      osc.start(cuando)
      osc.stop(cuando + t.ms / 1000 + 0.02)
    })
  } catch {
    // Sin sonido ni vibración el juego sigue igual
  }
}
