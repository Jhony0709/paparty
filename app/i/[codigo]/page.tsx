import { notFound } from 'next/navigation'
import { CuentaAtras } from '@/components/cuenta-atras'
import { APERTURA, estaAbierto } from '@/lib/apertura'
import { buscarInvitado } from '@/lib/invitados'
import { tr } from '@/lib/textos'
import { ElegirAvatar } from './elegir-avatar'

export const dynamic = 'force-dynamic'

export default async function Mando({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params
  const invitado = buscarInvitado(codigo)
  if (!invitado) notFound()

  if (!(await estaAbierto())) {
    return <CuentaAtras apertura={APERTURA.getTime()} saludo={tr('{nombre}, todavía no.', { nombre: invitado.nombre })} />
  }

  return <ElegirAvatar codigo={invitado.codigo} nombre={invitado.nombre} regalo={invitado.regalo} regaloImagen={invitado.regaloImagen} />
}
