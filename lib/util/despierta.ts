// Evita que la pantalla se apague durante la partida. El navegador lo suelta al ocultar la pestaña: se pide de nuevo al volver
type Candado = { release: () => Promise<void> }
let candado: Candado | null = null

export async function mantenerDespierta() {
  const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Candado> } }
  if (!nav.wakeLock || candado) return
  try {
    candado = await nav.wakeLock.request('screen')
    ;(candado as unknown as EventTarget).addEventListener?.('release', () => (candado = null))
  } catch {}
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && candado === null) void mantenerDespierta()
  })
}
