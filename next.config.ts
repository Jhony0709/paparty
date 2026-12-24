import type { NextConfig } from 'next'

const config: NextConfig = {
  // Solo afecta a `pnpm dev`: deja que los celulares de la wifi carguen el juego desde la IP del computador.
  // Si la IP del computador cambia, añádela aquí y reinicia `pnpm dev`
  allowedDevOrigins: ['192.168.1.12', '192.168.*.*', '10.*.*.*', '*.local'],
}

export default config
