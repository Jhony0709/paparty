/**
 * Cada despliegue es una edición: la colombiana (por defecto) o la francesa (`NEXT_PUBLIC_EDICION=fr`).
 * Cambian el idioma, los invitados, las preguntas, las voces y las caras de las fichas
 */
export const EDICION: 'co' | 'fr' = process.env.NEXT_PUBLIC_EDICION === 'fr' ? 'fr' : 'co'
export const FR = EDICION === 'fr'
export const elige = <T,>(co: T, fr: T): T => (FR ? fr : co)
