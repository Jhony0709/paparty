import { NextResponse } from 'next/server'
import { COOKIE_ENSAYO } from '@/lib/apertura'

export async function GET(req: Request, { params }: { params: Promise<{ clave: string }> }) {
  const { clave } = await params
  // ?ir=/i/CODIGO lleva directo al mando del invitado en vez de a la tele
  const ir = new URL(req.url).searchParams.get('ir') ?? ''
  const res = NextResponse.redirect(new URL(/^\/i\/[\w-]+$/.test(ir) ? ir : '/', req.url))
  if (process.env.CLAVE_ENSAYO && clave === process.env.CLAVE_ENSAYO) {
    res.cookies.set(COOKIE_ENSAYO, clave, { httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 7 })
  }
  return res
}
