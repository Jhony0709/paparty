import { CuentaAtras } from '@/components/cuenta-atras'
import { APERTURA, estaAbierto } from '@/lib/apertura'

export const dynamic = 'force-dynamic'

export default async function Tele() {
  if (!(await estaAbierto())) return <CuentaAtras apertura={APERTURA.getTime()} />

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-10 p-10 text-center">
      <h1 className="text-7xl font-bold text-oro">Don Pepo · Navidad</h1>
      <p className="text-3xl opacity-80">Aquí va la intro de 12 segundos y el botón de comenzar.</p>
    </main>
  )
}
