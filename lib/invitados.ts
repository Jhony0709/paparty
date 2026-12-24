import co from '@/data/invitados.json'
import fr from '@/data/invitados.fr.json'
import { elige } from './edicion'

const lista = elige<unknown>(co, fr)

export type Invitado = { nombre: string; codigo: string }

const invitados = (lista as Invitado[]).filter((i) => i.codigo)

export const listarInvitados = () => invitados

export function buscarInvitado(codigo: string) {
  const limpio = codigo.trim().toUpperCase()
  return invitados.find((i) => i.codigo === limpio)
}
