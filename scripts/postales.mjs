import { randomInt } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import QRCode from 'qrcode'

// Postales de invitación para imprimir: cuatro por hoja A4 apaisada, cada una con el nombre y el QR de su invitado.
//   URL_BASE=https://tu-dominio pnpm postales          edición colombiana
//   URL_BASE=https://dominio-frances pnpm postales --fr edición francesa
const FR = process.argv.includes('--fr')
const raiz = new URL('../', import.meta.url)
const RUTA = new URL(`data/invitados${FR ? '.fr' : ''}.json`, raiz)
const base = (process.env.URL_BASE ?? process.argv.slice(2).find((a) => a.startsWith('http')) ?? '').replace(/\/$/, '')
if (!base.startsWith('https://')) {
  console.error('Falta el dominio (con https): URL_BASE=https://tu-dominio pnpm postales')
  process.exit(1)
}

const invitados = JSON.parse(readFileSync(RUTA, 'utf8'))
if (!invitados.length) {
  console.error(`No hay invitados en ${RUTA.pathname.split('/').slice(-2).join('/')}`)
  process.exit(1)
}

// Códigos de seis caracteres sin letras ni cifras que se confundan. Los cortos o adivinables se cambian
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const usados = new Set(invitados.map((i) => i.codigo).filter(Boolean))
for (const i of invitados) {
  if (i.codigo && i.codigo.length >= 6) continue
  if (i.codigo) console.log(`${i.nombre}: el código «${i.codigo}» es demasiado fácil de adivinar; se cambia`)
  do i.codigo = Array.from({ length: 6 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('')
  while (usados.has(i.codigo))
  usados.add(i.codigo)
}
writeFileSync(RUTA, JSON.stringify(invitados, null, 2) + '\n')

const titulo = readFileSync(new URL('lib/juego.ts', raiz), 'utf8').match(/TITULO = '([^']+)'/)?.[1] ?? ''
const T = FR
  ? {
      para: 'Pour',
      entrada: 'Cette carte est ton billet d’entrée.',
      como: process.env.POSTAL_CUANDO ?? 'Le soir de Noël, scanne ce code avec ton téléphone et rejoins la partie en famille.',
      nota: 'Ouvre-le dans Safari ou Chrome. Garde ta carte : le code est personnel.',
      codigo: 'Ton code',
      lema: 'Le jeu de Noël de la famille',
    }
  : {
      para: 'Para',
      entrada: 'Esta postal es tu entrada.',
      como: process.env.POSTAL_CUANDO ?? 'El 25 de diciembre, desde las 12 de la noche, escanea este código con tu celular y entra a jugar con la familia.',
      nota: 'Ábrelo en Safari o Chrome. Guarda tu postal: el código es solo tuyo.',
      codigo: 'Tu código',
      lema: 'El juego de Navidad de la familia',
    }

const limpio = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const postales = []
for (const i of invitados) {
  const url = `${base}/i/${i.codigo}`
  // Nivel Q: aguanta arrugas y manchas; el margen blanco va en la propia postal
  const qr = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'Q', margin: 0, color: { dark: '#134b57', light: '#ffffff' } })
  postales.push(`
  <article class="postal">
    <div class="arte">
      <img src="../public/arte/tablero/pueblo-luz.webp" alt="">
      <img class="juanito" src="../public/arte/juanito/reposo.webp" alt="">
      <div class="rotulo"><h1>${limpio(titulo)}</h1><p>${T.lema}</p></div>
    </div>
    <div class="datos">
      <p class="para">${T.para}</p>
      <h2>${limpio(i.nombre)}</h2>
      <p class="entrada">${T.entrada}</p>
      <p class="como">${T.como}</p>
      <div class="qr">${qr}</div>
      <p class="codigo">${T.codigo}: <b>${i.codigo}</b></p>
      <p class="nota">${T.nota}</p>
    </div>
  </article>`)
  console.log(`${i.nombre}\t${url}`)
}

const hojas = []
for (let n = 0; n < postales.length; n += 4) hojas.push(`<section class="hoja">${postales.slice(n, n + 4).join('')}</section>`)

const html = `<!doctype html>
<html lang="${FR ? 'fr' : 'es'}">
<meta charset="utf-8">
<title>Postales ${FR ? 'FR' : 'CO'}</title>
<style>
  @font-face { font-family: Lilita; src: url(../node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2) format('woff2'); }
  @font-face { font-family: Fredoka; font-weight: 300 700; src: url(../node_modules/@fontsource-variable/fredoka/files/fredoka-latin-wght-normal.woff2) format('woff2'); }
  @page { size: A4 landscape; margin: 0; }
  * { box-sizing: border-box; margin: 0; }
  body { font-family: Fredoka, sans-serif; color: #134b57; -webkit-print-color-adjust: exact; print-color-adjust: exact; background: #777; }
  /* Una hoja A4 apaisada son cuatro A6: se corta por la mitad a lo ancho y a lo alto */
  .hoja { width: 297mm; height: 210mm; display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; background: #fff; page-break-after: always; margin: 0 auto 8mm; }
  .postal { display: grid; grid-template-columns: 56% 44%; overflow: hidden; outline: 0.2mm dashed #b9b9b9; outline-offset: -0.1mm; }
  .arte { position: relative; background: #134b57; overflow: hidden; }
  .arte > img:first-child { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 12% 12%; }
  .arte::after { content: ''; position: absolute; inset: 0; background: linear-gradient(to top, rgba(19,75,87,.92) 0%, rgba(19,75,87,0) 46%); }
  .juanito { position: absolute; right: 3mm; bottom: 15mm; height: 30mm; z-index: 1; filter: drop-shadow(0 1mm 1.5mm rgba(0,0,0,.45)); }
  .rotulo { position: absolute; left: 6mm; right: 6mm; bottom: 6mm; z-index: 2; color: #f6ead2; }
  .rotulo h1 { font: 400 11mm/1 Lilita, sans-serif; color: #fcbc49; text-shadow: 0 0.6mm 0 #b62311, 0 1.2mm 2mm rgba(0,0,0,.4); letter-spacing: .3mm; }
  .rotulo p { font-size: 3.4mm; font-weight: 600; margin-top: 1mm; }
  .datos { background: #f6ead2; padding: 7mm 7mm 5mm; display: flex; flex-direction: column; align-items: center; text-align: center; }
  .para { font-size: 3.4mm; font-weight: 600; opacity: .75; }
  h2 { font: 400 8.4mm/1.05 Lilita, sans-serif; color: #b62311; margin-top: .5mm; max-width: 100%; overflow-wrap: anywhere; }
  .entrada { font-size: 3.5mm; font-weight: 700; margin-top: 2.2mm; }
  .como { font-size: 3mm; line-height: 1.3; margin-top: 1.2mm; }
  .qr { width: 36mm; height: 36mm; padding: 2.5mm; background: #fff; border-radius: 2.5mm; margin-top: auto; box-shadow: 0 0 0 .5mm #134b57; }
  .qr svg { width: 100%; height: 100%; display: block; }
  .codigo { font-size: 3.2mm; margin-top: 2.2mm; }
  .codigo b { font: 400 4.4mm Lilita, sans-serif; letter-spacing: .6mm; }
  .nota { font-size: 2.5mm; line-height: 1.25; opacity: .8; margin-top: 1.2mm; }
  @media print { body { background: none; } .hoja { margin: 0; } }
</style>
${hojas.join('\n')}
</html>
`
mkdirSync(new URL('postales/', raiz), { recursive: true })
const salida = `postales/postales-${FR ? 'fr' : 'co'}.html`
writeFileSync(new URL(salida, raiz), html)
console.log(`\n${invitados.length} postales en ${salida} (${hojas.length} hoja${hojas.length === 1 ? '' : 's'} A4).`)
console.log('Ábrelo en Chrome e imprime: A4 horizontal, sin márgenes, escala 100 % y «Gráficos de fondo» activado. Luego corta cada hoja en cuatro.')
