import { CuentaAtras } from '@/components/cuenta-atras'
import { APERTURA, enEnsayo, estaAbierto } from '@/lib/apertura'
import { listarInvitados } from '@/lib/invitados'
import { Tele } from './tele'

export const dynamic = 'force-dynamic'

export default async function Pagina({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  if (!(await estaAbierto())) return <CuentaAtras apertura={APERTURA.getTime()} />

  const { t } = await searchParams
  return <Tele congelar={t === undefined ? undefined : Number(t)} invitados={listarInvitados()} ensayo={await enEnsayo()} />
}
