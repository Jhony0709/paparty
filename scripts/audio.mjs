import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'

const raiz = new URL('../', import.meta.url)
const leer = (ruta) => JSON.parse(readFileSync(new URL(ruta, raiz), 'utf8'))
const entorno = existsSync(new URL('.env.local', raiz))
  ? Object.fromEntries(
      readFileSync(new URL('.env.local', raiz), 'utf8')
        .split('\n')
        .filter((l) => l.includes('=') && !l.startsWith('#'))
        .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
    )
  : {}

// `--fr` genera la edición francesa: lee los archivos `*.fr.json` y deja los audios en su propia carpeta
const FR = process.argv.includes('--fr')
const S = FR ? '.fr' : ''
const VOZ_DIR = `public/audio/voz/${FR ? 'fr/' : ''}`

const CLAVE = process.env.ELEVENLABS_API_KEY ?? entorno.ELEVENLABS_API_KEY
const MODELO = process.env.ELEVENLABS_MODEL ?? entorno.ELEVENLABS_MODEL ?? 'eleven_v3'
const ESTABILIDAD = Number(process.env.ELEVENLABS_STABILITY ?? entorno.ELEVENLABS_STABILITY ?? 0)
const API = 'https://api.elevenlabs.io/v1'

// Quién habla con qué voz: data/voces-id.json (o, si ahí está vacío, las variables de .env.local).
// Un anfitrión sin voz propia usa la del presentador
const ids = leer(`data/voces-id${S}.json`)
const VOZ = ids.principal || (FR ? leer('data/voces-id.json').principal : '') || process.env.ELEVENLABS_VOICE_ID || entorno.ELEVENLABS_VOICE_ID || 'W1hAcdh0RNsPYUA7fkJh'
const reparto = leer('data/reparto.json')
const sinVoz = new Set()
function quienDice(nombre) {
  for (const [host, { voz, dice }] of Object.entries(reparto)) {
    if (!dice.some((clave) => nombre === clave || nombre.startsWith(`${clave}-`))) continue
    const id = ids[host] || (FR ? '' : process.env[voz] || entorno[voz])
    if (!id) sinVoz.add(host)
    return { host, id: id || VOZ }
  }
  return { host: 'principal', id: VOZ }
}

const slug = (texto) =>
  texto
    .normalize('NFD')
    .replace(/[^\w ]/g, '')
    .trim()
    .replace(/ +/g, '-')
    .toLowerCase()

const args = process.argv.slice(2)
const soloLista = args.includes('--lista')
const rehacer = args.includes('--rehacer')
const todo = args.includes('--todo')
const pedidos = args.filter((a) => !a.startsWith('--'))

const voces = leer(`data/voces${S}.json`)
const tono = leer(`data/voces-tono${S}.json`)
const porInvitado = leer(`data/voces-invitado${S}.json`)
leer(`data/invitados${S}.json`).forEach(({ nombre }, i) => {
  const clave = `llega-${slug(nombre)}`
  voces[clave] = FR ? `${nombre} est là !` : `¡Ha llegado ${nombre}!`
  tono[clave] = tono.llegada[i % tono.llegada.length].replace('{nombre}', nombre)
  for (const [tipo, frase] of Object.entries(porInvitado)) {
    voces[`${tipo}-${slug(nombre)}`] = frase.texto.replace('{nombre}', nombre)
    tono[`${tipo}-${slug(nombre)}`] = frase.tono.replace('{nombre}', nombre)
  }
})
// Cada tipo de prueba tiene varias entradas que se van turnando; la última ronda se anuncia como tal
const veces = {}
leer(`data/preguntas${S}.json`).forEach((prueba, i, todas) => {
  const opciones = [].concat(tono.ronda[prueba.tipo])
  const n = (veces[prueba.tipo] = (veces[prueba.tipo] ?? -1) + 1)
  const frase = opciones[n % opciones.length].replace('{texto}', prueba.texto).replace('{segundos}', prueba.segundos)
  voces[`ronda-${i + 1}`] = prueba.texto
  tono[`ronda-${i + 1}`] = i === todas.length - 1 ? `${tono.ronda.ultima} ${frase}` : frase
  // Cada pregunta a Nina se dice con sus palabras
  if (prueba.sorpresa?.tipo === 'elige') {
    voces[`elige-${i + 1}`] = prueba.sorpresa.texto
    tono[`elige-${i + 1}`] = `[excited, game show host] ${FR ? 'C’est Nina qui décide !' : '¡Decide Nina!'} [warm, playful, to a child] ${prueba.sorpresa.texto}`
  }
})

// De cada voz generada se apunta con qué texto y qué voz se hizo: si cambia algo, se vuelve a generar sola
const RUTA_HECHAS = new URL(`data/voces-hechas${S}.json`, raiz)
const hechas = existsSync(RUTA_HECHAS) ? JSON.parse(readFileSync(RUTA_HECHAS, 'utf8')) : {}
const huella = (...partes) => createHash('sha1').update(partes.join('|')).digest('hex').slice(0, 12)

const tareas = [
  ...Object.entries(voces).map(([nombre, texto]) => {
    const { host, id } = quienDice(nombre)
    const text = tono[nombre] ?? texto
    return {
      nombre,
      host,
      archivo: `${VOZ_DIR}${nombre}.mp3`,
      url: `${API}/text-to-speech/${id}?output_format=mp3_44100_128`,
      cuerpo: { text, model_id: MODELO, voice_settings: { stability: ESTABILIDAD } },
      huella: huella(text, id, MODELO, ESTABILIDAD),
    }
  }),
  ...Object.entries(leer('data/efectos.json')).map(([nombre, e]) => ({
    nombre,
    archivo: `public/audio/sfx/${nombre}.mp3`,
    url: `${API}/sound-generation`,
    cuerpo: { text: e.texto, duration_seconds: e.segundos, prompt_influence: 0.5 },
  })),
]
  .filter((t) => !(args.includes('--voces') || FR) || t.archivo.includes('/voz/'))
  .filter((t) => !args.includes('--efectos') || t.archivo.includes('/sfx/'))
  .filter((t) => pedidos.length === 0 || pedidos.includes(t.nombre) || pedidos.some((p) => t.nombre.startsWith(`${p}-`)))

if (!soloLista && !CLAVE) {
  console.error('Falta ELEVENLABS_API_KEY en .env.local')
  process.exit(1)
}

const cuenta = { generado: 0, 'al día': 0, falta: 0, cambió: 0, error: 0 }
for (const t of tareas) {
  const destino = new URL(t.archivo, raiz)
  const existe = existsSync(destino)
  // Una voz está al día si existe y se hizo con este mismo texto y esta misma voz. Los efectos, con que existan
  const alDia = existe && (!t.huella || hechas[t.nombre] === t.huella)
  const estado = !existe ? 'falta' : alDia ? 'al día' : 'cambió'
  const hacer = rehacer || !alDia
  if (soloLista || !hacer) {
    cuenta[estado]++
    if (soloLista || todo) console.log(`${estado.padEnd(7)}  ${(t.host ?? 'efecto').padEnd(9)}  ${t.archivo}`)
    continue
  }
  const r = await fetch(t.url, {
    method: 'POST',
    headers: { 'xi-api-key': CLAVE, 'Content-Type': 'application/json' },
    body: JSON.stringify(t.cuerpo),
  })
  if (!r.ok) {
    cuenta.error++
    console.error(`ERROR ${r.status}  ${t.archivo}  ${(await r.text()).slice(0, 200)}`)
    continue
  }
  mkdirSync(new URL('.', destino), { recursive: true })
  writeFileSync(destino, Buffer.from(await r.arrayBuffer()))
  if (t.huella) {
    hechas[t.nombre] = t.huella
    // Se guarda tras cada una: si se corta a medias, la siguiente vez sigue donde iba
    writeFileSync(RUTA_HECHAS, JSON.stringify(hechas, null, 2) + '\n')
  }
  cuenta.generado++
  console.log(`generado  ${(t.host ?? 'efecto').padEnd(9)}  ${t.archivo}`)
}

console.log(`\n${Object.entries(cuenta).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(' · ') || 'nada que hacer'}`)
if (sinVoz.size) console.log(`Sin voz propia en data/voces-id${S}.json: ${[...sinVoz].join(', ')}. Sus frases salen con la del presentador.`)

// Archivos que el juego ya no usa (frases renombradas o invitados que ya no están)
const vigentes = new Set(Object.keys(voces))

// mp3 a 128 kbps: la duración sale del tamaño. La usa el juego para sincronizar bocadillos e intro.
const carpeta = new URL(VOZ_DIR, raiz)
if (existsSync(carpeta)) {
  const duraciones = Object.fromEntries(
    readdirSync(carpeta)
      .filter((f) => f.endsWith('.mp3'))
      .sort()
      .map((f) => [f.slice(0, -4), Math.round((statSync(new URL(f, carpeta)).size * 8) / 1280) / 100]),
  )
  writeFileSync(new URL(`data/duraciones${S}.json`, raiz), JSON.stringify(duraciones, null, 2) + '\n')
  const sobran = readdirSync(carpeta).filter((f) => f.endsWith('.mp3') && !vigentes.has(f.slice(0, -4)))
  if (sobran.length) console.log(`Sobran (el juego no los usa, puedes borrarlos): ${sobran.join(' ')}`)
}
