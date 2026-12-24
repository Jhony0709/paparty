# Paparty

Party game familiar para la tele, con el celular como mando.

## Arrancar

```bash
pnpm install
cp .env.example .env.local
pnpm dev            # http://localhost:3100
pnpm test           # reglas de puntuación y guion del presentador
```

- `/` es la tele. Solo una pantalla dirige la partida; si se abre otra, queda de espejo (y puede tomar el control).
- `/i/<codigo>` es el mando de cada invitado (lo abre el QR de su postal).
- Antes de la apertura todo muestra la cuenta atrás. Para ensayar en un dispositivo: `/abrir/<CLAVE_ENSAYO>`; en un celular, `/abrir/<CLAVE_ENSAYO>?ir=/i/<codigo>` lo lleva directo a su mando.
- `/?t=99` salta la animación de la intro (para probar).

## Contenido

- `data/preguntas.json`: el programa de la noche, en orden. Tipos: `voto`, `trivia` (con `opciones` y `correcta`, contando desde 0), `duelo`, `reto` (con `segundos`).
- `data/voces.json`, `data/voces-invitado.json` y `data/voces-tono.json`: lo que dice el presentador.
- `pnpm audio --voces` deja todas las voces al día: genera las que faltan y rehace solas las que cambiaron de texto, de tono o de voz (lo apunta en `data/voces-hechas.json`). `pnpm audio --lista` enseña qué haría sin gastar nada; `pnpm audio ronda-3 --rehacer` fuerza una. Al terminar actualiza `data/duraciones.json`, que la tele usa para sincronizar.
- `data/voces-id.json`: el ID de ElevenLabs de cada voz (`principal`, `ella`, `el`). `data/reparto.json` dice qué frases dice cada anfitrión.

## Invitados y QR

1. Escribe los nombres en `data/invitados.json` con `"codigo": ""`.
2. `URL_BASE=https://tu-dominio pnpm invitados` rellena los códigos y deja un SVG por invitado en `qr/`.
3. `pnpm audio --voces` genera sus frases (llegada, primero, último, líder, ganador…).

Los códigos ya generados no cambian al volver a ejecutar. El dominio queda impreso en las postales: decídelo antes.

## Desplegar en Vercel

Variables del proyecto: `CLAVE_ENSAYO` (larga, no `1234`), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y, si quieres otra hora, `APERTURA_ISO`. La clave de ElevenLabs no hace falta allí.

Haz commit de `pnpm-lock.yaml`: las versiones están fijadas para que el build de Vercel no cambie solo.

## Antes de la noche

- El 24, entra al panel de Supabase y comprueba que el proyecto no esté pausado: en el plan gratuito se pausa tras una semana con poca actividad de base de datos, y el juego solo usa mensajes en tiempo real, que pueden no contar como actividad. Si está pausado, «Resume project».
- Ensaya con los celulares de verdad en la red de la casa, con la tele dirigiendo desde el equipo que usarás.
- Si la tele se recarga a mitad de partida, «Volver a la partida» retoma sin repetir la intro.

## Edición francesa

El mismo código sirve dos ediciones. Cuál es cada despliegue lo decide `NEXT_PUBLIC_EDICION` (`fr` para la francesa; sin ella, la colombiana), así que son **dos proyectos en Vercel**, cada uno con su dominio, su `APERTURA_ISO` y su `CLAVE_ENSAYO`. No comparten sala.

- En local: `pnpm dev:fr` (puerto 3101).
- Textos de pantalla: `lib/textos.ts`. Lo que no tenga traducción ahí sale en español.
- Contenido propio: `data/invitados.fr.json`, `data/preguntas.fr.json`, `data/voces.fr.json`, `data/voces-invitado.fr.json`, `data/voces-tono.fr.json`.
- Voces: `pnpm voces <host> <presentador> <presentadora> --fr --guardar` y después `pnpm audio --voces --fr`. Los audios van a `public/audio/voz/fr/`.
- Invitados y QR: `URL_BASE=https://dominio-frances pnpm invitados --fr`.
- Caras de las fichas: `public/arte/fichas/fr/` (nueve). Las escenas con la familia (salón de la intro, fiesta y cierre) son de la edición colombiana y en la francesa no salen.
