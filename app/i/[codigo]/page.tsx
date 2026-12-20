import { notFound } from 'next/navigation'
import { CuentaAtras } from '@/components/cuenta-atras'
import { APERTURA, estaAbierto } from '@/lib/apertura'
import { buscarInvitado } from '@/lib/invitados'
import { ElegirAvatar } from './elegir-avatar'

export const dynamic = 'force-dynamic'

export default async function Mando({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params
  const invitado = buscarInvitado(codigo)
  if (!invitado) notFound()

  if (!(await estaAbierto())) {
    return <CuentaAtras apertura={APERTURA.getTime()} saludo={`${invitado.nombre}, todavía no.`} />
  }

  return <ElegirAvatar nombre={invitado.nombre} />
}
