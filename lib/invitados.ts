import lista from '@/data/invitados.json'

export type Invitado = { nombre: string; codigo: string }

const invitados = lista as Invitado[]

export function buscarInvitado(codigo: string) {
  const limpio = codigo.trim().toUpperCase()
  if (!limpio) return undefined
  return invitados.find((i) => i.codigo === limpio)
}
