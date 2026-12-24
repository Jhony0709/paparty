import { CuentaAtras } from '@/components/cuenta-atras'
import { APERTURA, enEnsayo, estaAbierto } from '@/lib/apertura'
import { listarInvitados } from '@/lib/invitados'
import { Taller } from './taller'

export const dynamic = 'force-dynamic'

/** Modo minijuegos: la tele ofrece cada juego suelto, sin tablero, para probarlos con los celulares */
export default async function Pagina() {
  if (!(await estaAbierto())) return <CuentaAtras apertura={APERTURA.getTime()} />
  return <Taller invitados={listarInvitados()} ensayo={await enEnsayo()} />
}
