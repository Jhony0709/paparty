import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { FR } from '../edicion'
import { Mensaje } from './mensajes'

export type Canal = { enviar: (m: Mensaje) => void; cerrar: () => void }

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL
const CLAVE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
// Un canal por entorno: un ensayo en local no se cruza con la partida desplegada en Vercel
const SALA = `paparty-${process.env.NEXT_PUBLIC_SALA ?? process.env.NEXT_PUBLIC_VERCEL_ENV ?? 'local'}${FR ? '-fr' : ''}`

let cliente: SupabaseClient | undefined

/** `alConectar(true)` cada vez que el canal queda listo (también tras una reconexión); `false` al perderlo */
export function abrirCanal(alRecibir: (m: Mensaje) => void, alConectar?: (conectado: boolean) => void): Canal {
  const recibir = (dato: unknown) => {
    const r = Mensaje.safeParse(dato)
    if (r.success) alRecibir(r.data)
  }

  if (!URL_SUPABASE || !CLAVE) {
    const bc = new BroadcastChannel(SALA)
    bc.onmessage = (e) => recibir(e.data)
    queueMicrotask(() => alConectar?.(true))
    return { enviar: (m) => bc.postMessage(m), cerrar: () => bc.close() }
  }

  cliente ??= createClient(URL_SUPABASE, CLAVE, { auth: { persistSession: false, autoRefreshToken: false } })
  const sb = cliente
  let listo = false
  const pendientes: Mensaje[] = []
  const canal = sb.channel(SALA, { config: { broadcast: { self: false } } })
  const emitir = (m: Mensaje) => canal.send({ type: 'broadcast', event: 'm', payload: m })

  canal
    .on('broadcast', { event: 'm' }, ({ payload }) => recibir(payload))
    .subscribe((estado) => {
      const ahora = estado === 'SUBSCRIBED'
      if (ahora === listo) return
      listo = ahora
      if (listo) pendientes.splice(0).forEach(emitir)
      alConectar?.(listo)
    })

  return {
    // Sin conexión se guarda solo el último mensaje de cada tipo
    enviar: (m) => {
      if (listo) return void emitir(m)
      const i = pendientes.findIndex((p) => p.tipo === m.tipo)
      if (i >= 0) pendientes.splice(i, 1)
      pendientes.push(m)
    },
    cerrar: () => sb.removeChannel(canal),
  }
}
