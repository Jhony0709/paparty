import { cookies } from 'next/headers'

export const APERTURA = new Date(process.env.APERTURA_ISO ?? '2026-12-25T00:00:00-05:00')
export const COOKIE_ENSAYO = 'ensayo'

/** Modo ensayo: quien entró con la clave (o trabaja en local) puede empezar con un solo jugador y saltar al final */
export async function enEnsayo() {
  if (process.env.NODE_ENV === 'development') return true
  const clave = process.env.CLAVE_ENSAYO
  return Boolean(clave) && (await cookies()).get(COOKIE_ENSAYO)?.value === clave
}

export async function estaAbierto() {
  if (Date.now() >= APERTURA.getTime()) return true
  const clave = process.env.CLAVE_ENSAYO
  if (!clave) return false
  return (await cookies()).get(COOKIE_ENSAYO)?.value === clave
}
