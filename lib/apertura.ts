import { cookies } from 'next/headers'

export const APERTURA = new Date(process.env.APERTURA_ISO ?? '2026-12-25T00:00:00-05:00')
export const COOKIE_ENSAYO = 'ensayo'

export async function estaAbierto() {
  if (Date.now() >= APERTURA.getTime()) return true
  const clave = process.env.CLAVE_ENSAYO
  if (!clave) return false
  return (await cookies()).get(COOKIE_ENSAYO)?.value === clave
}
