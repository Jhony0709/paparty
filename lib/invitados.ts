import co from '@/data/invitados.json'
import fr from '@/data/invitados.fr.json'
import { elige } from './edicion'

const lista = elige<unknown>(co, fr)

/** `avatar`: el personaje que ya tiene asignado; sin él, lo elige en el celular */
/** `regalo`: lo que lee en su celular al abrir su regalo al final; sin él sale un mensaje común */
/** `regaloImagen`: la foto del regalo (en /public), que sale al abrirlo */
export type Invitado = { nombre: string; codigo: string; avatar?: number; regalo?: string; regaloImagen?: string }

const invitados = (lista as Invitado[]).filter((i) => i.codigo)

export const listarInvitados = () => invitados

export function buscarInvitado(codigo: string) {
  const limpio = codigo.trim().toUpperCase()
  return invitados.find((i) => i.codigo === limpio)
}
