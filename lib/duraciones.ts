import co from '../data/duraciones.json'
import fr from '../data/duraciones.fr.json'
import { elige } from './edicion'

/** Segundos que dura cada frase grabada, en el idioma de esta edición */
export const duraciones: Record<string, number> = elige<Record<string, number>>(co, fr)
