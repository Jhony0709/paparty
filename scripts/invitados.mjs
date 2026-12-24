import { randomInt } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import QRCode from 'qrcode'

const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
// `--fr`: los invitados de la edición francesa, con sus QR hacia su propio dominio
const FR = process.argv.includes('--fr')
const RUTA = new URL(`../data/invitados${FR ? '.fr' : ''}.json`, import.meta.url)
const base = (process.env.URL_BASE ?? process.argv.slice(2).find((a) => a.startsWith('http')) ?? '').replace(/\/$/, '')

if (!base.startsWith('http')) {
  console.error('Falta el dominio: URL_BASE=https://tu-dominio pnpm invitados')
  process.exit(1)
}

const invitados = JSON.parse(readFileSync(RUTA, 'utf8'))
const usados = new Set(invitados.map((i) => i.codigo).filter(Boolean))

for (const i of invitados) {
  while (!i.codigo) {
    const c = Array.from({ length: 6 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('')
    if (!usados.has(c)) {
      i.codigo = c
      usados.add(c)
    }
  }
}

writeFileSync(RUTA, JSON.stringify(invitados, null, 2) + '\n')
mkdirSync(new URL('../qr/', import.meta.url), { recursive: true })

for (const i of invitados) {
  const url = `${base}/i/${i.codigo}`
  const archivo = `${i.nombre.normalize('NFD').replace(/[^\w ]/g, '').replace(/ +/g, '-').toLowerCase()}-${i.codigo}.svg`
  const svg = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'Q', margin: 2 })
  writeFileSync(new URL(`../qr/${archivo}`, import.meta.url), svg)
  console.log(`${i.nombre}\t${url}`)
}
