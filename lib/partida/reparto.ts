import reparto from '../../data/reparto.json'

/** El presentador principal y los dos anfitriones jóvenes */
export type Host = 'principal' | 'ella' | 'el'

export const carpetaDe = (host: Host) => (host === 'principal' ? '/arte/presentador' : `/arte/hosts/${host}`)

/** Quién dice una frase, por el nombre de su audio: `ronda` cubre `ronda-3` y `mejor`, `mejor-marta` */
export function quienDice(voz: string): Host {
  for (const [host, { dice }] of Object.entries(reparto)) {
    if (dice.some((clave) => voz === clave || voz.startsWith(`${clave}-`))) return host as Host
  }
  return 'principal'
}
