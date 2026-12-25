import { z } from 'zod'

const avatar = z.number().int().min(1).max(9)

export const Jugador = z.object({
  codigo: z.string(),
  nombre: z.string(),
  avatar: avatar.nullable(),
  puntos: z.number(),
})
export type Jugador = z.infer<typeof Jugador>

const Movimiento = z.object({
  codigo: z.string(),
  de: z.number(),
  a: z.number(),
  por: z.enum(['dado', 'escalera', 'rodadero', 'villano', 'aguinaldo']),
})

export const Estado = z.object({
  /** reglas = explicación inicial · listos = tras la práctica, esperando a que todos confirmen · pregunta = minijuego en curso · revelacion = su resultado · dados · camino = fichas moviéndose · sorpresa */
  fase: z.enum(['sala', 'reglas', 'pregunta', 'listos', 'revelacion', 'dados', 'camino', 'sorpresa', 'batalla', 'fin']),
  jugadores: z.array(Jugador),
  /** Ronda en curso: índice del programa */
  pregunta: z.number().int(),
  votos: z.record(z.string(), z.string()),
  ganados: z.record(z.string(), z.number()),
  limite: z.number().nullable(),
  /** Desde cuándo se puede responder (antes hay cuenta atrás, secuencia de memoria o suspenso) */
  inicio: z.number().nullable().default(null),
  /** Fracción del tiempo que quedaba cuando respondió cada uno */
  prisa: z.record(z.string(), z.number()).default({}),
  /** Jugadores cuyo celular lleva un rato sin dar señales */
  ausentes: z.array(z.string()).default([]),
  posiciones: z.record(z.string(), z.number()).default({}),
  /** Casillas extra para el dado, ganadas en el minijuego */
  bonos: z.record(z.string(), z.number()).default({}),
  /** Casillas de más para quienes van más atrás */
  empuje: z.record(z.string(), z.number()).default({}),
  dados: z.record(z.string(), z.number()).default({}),
  /** Quienes no tiran el dado en la próxima ronda */
  pausa: z.array(z.string()).default([]),
  movimientos: z.array(Movimiento).default([]),
  /** Qué viene cuando las fichas terminan de moverse */
  tras: z.enum(['sorpresa', 'ronda', 'fin']).default('ronda'),
  secuencia: z.array(z.number()).default([]),
  rejilla: z.array(z.string()).default([]),
  objetivo: z.number().default(-1),
  subronda: z.number().default(0),
  /** Piedra, papel o tijera: lo que sacó cada uno en la subronda anterior */
  manos: z.record(z.string(), z.string()).default({}),
  /** Pulso: cuántas veces ha tocado cada uno */
  toques: z.record(z.string(), z.number()).default({}),
  /** El minijuego en curso es de práctica: no puntúa */
  ensayo: z.boolean().default(false),
  /** Tipos de minijuego que ya se practicaron en esta partida */
  ensayados: z.array(z.string()).default([]),
  /** Qué regla se está explicando */
  paso: z.number().default(0),
  /** Quiénes sacaron la mejor marca en cada tipo de minijuego: con esto se reparten los premios del final */
  mejores: z.record(z.string(), z.array(z.string())).default({}),
  /** Modo minijuegos: se elige un juego suelto desde la tele y al acabar se vuelve al menú, sin tablero */
  taller: z.boolean().default(false),
  /** Quiz: en qué orden salen las opciones en pantalla (índices de la pregunta), barajado en cada partida */
  orden: z.array(z.number()).default([]),
  /** Batalla final contra Juanito: pregunta en curso, vida que le queda y con cuánta empezó */
  asalto: z.number().default(0),
  vida: z.number().default(0),
  vidaMax: z.number().default(0),
  /** Batalla: quiénes acertaron la pregunta que se acaba de cerrar, en orden de golpe; `null` mientras se responde */
  golpes: z.array(z.string()).nullable().default(null),
  /** El final ya llegó a la clasificación: los celulares pueden abrir su regalo */
  podio: z.boolean().default(false),
})
export type Estado = z.infer<typeof Estado>

export const Mensaje = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('llegada'), codigo: z.string() }),
  z.object({ tipo: z.literal('avatar'), codigo: z.string(), avatar }),
  z.object({ tipo: z.literal('voto'), codigo: z.string(), a: z.string() }),
  z.object({ tipo: z.literal('tirar'), codigo: z.string() }),
  // Pulso: el celular va contando sus toques y manda el total cada poco
  z.object({ tipo: z.literal('toques'), codigo: z.string(), n: z.number().int().min(0).max(999) }),
  // `ahora`: reloj de la tele al enviar, para que el celular corrija el desfase del suyo
  // `tele`: qué pantalla dirige la partida; solo puede haber una
  z.object({ tipo: z.literal('estado'), estado: Estado, ahora: z.number().optional(), tele: z.string().optional() }),
  z.object({ tipo: z.literal('tele'), id: z.string() }),
  // Latido del celular («sigo aquí») y despedida al cerrar la página
  z.object({ tipo: z.literal('aqui'), codigo: z.string() }),
  z.object({ tipo: z.literal('salida'), codigo: z.string() }),
  // Al final, quien gana manda una foto de su cara (JPEG pequeño en base64) para la escena del regalo
  z.object({ tipo: z.literal('foto'), codigo: z.string(), imagen: z.string().startsWith('data:image/jpeg;base64,').max(160000) }),
])
export type Mensaje = z.infer<typeof Mensaje>
