import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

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

// `--fr` prueba y guarda las voces de la edición francesa
const FR = process.argv.includes('--fr')
const S = FR ? '.fr' : ''

const CLAVE = process.env.ELEVENLABS_API_KEY ?? entorno.ELEVENLABS_API_KEY
const MODELO = process.env.ELEVENLABS_MODEL ?? entorno.ELEVENLABS_MODEL ?? 'eleven_v3'
const ESTABILIDAD = Number(process.env.ELEVENLABS_STABILITY ?? entorno.ELEVENLABS_STABILITY ?? 0)
const API = 'https://api.elevenlabs.io/v1'
const SALIDA = new URL('pruebas-voz/', raiz)

const args = process.argv.slice(2)
const ids = args.filter((a) => !a.startsWith('--'))
const guardar = args.includes('--guardar')
const seco = args.includes('--lista')
const genero = args.includes('--todas') ? null : args.includes('--mujer') ? 'female' : 'male'
const limpio = (texto) => texto.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase()

if (!CLAVE && !seco) {
  console.error('Falta ELEVENLABS_API_KEY en .env.local')
  process.exit(1)
}
mkdirSync(SALIDA, { recursive: true })

async function buscar(filtro) {
  const consulta = new URLSearchParams({ page_size: '30', sort: 'usage_character_count_1y', ...filtro })
  if (genero) consulta.set('gender', genero)
  const r = await fetch(`${API}/shared-voices?${consulta}`, { headers: { 'xi-api-key': CLAVE } })
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`)
  return (await r.json()).voices ?? []
}

async function listar() {
  const encontradas = [
    ...(FR ? await buscar({ language: 'fr' }) : await buscar({ language: 'es', accent: 'colombian' })),
    ...(FR ? [] : await buscar({ language: 'es', search: 'colombia' })),
  ]
  const voces = [...new Map(encontradas.map((v) => [v.voice_id, v])).values()]
  if (!voces.length) return console.log('La biblioteca no devolvió voces colombianas con ese filtro.')

  for (const [i, v] of voces.entries()) {
    const archivo = `${String(i + 1).padStart(2, '0')}-${limpio(v.name)}-${v.voice_id}.mp3`
    console.log(`${String(i + 1).padStart(2)}. ${v.name}  [${v.voice_id}]`)
    console.log(`    ${[v.gender, v.age, v.accent, v.descriptive, v.use_case].filter(Boolean).join(' · ')}`)
    if (v.description) console.log(`    ${v.description.slice(0, 110)}`)
    if (!v.preview_url) continue
    const audio = await fetch(v.preview_url)
    if (audio.ok) writeFileSync(new URL(archivo, SALIDA), Buffer.from(await audio.arrayBuffer()))
  }
  console.log(`\n${voces.length} voces. Muestras en pruebas-voz/. Para oír una con las frases del juego: pnpm voces <id>`)
}

// Frases de prueba de cada papel, con las mismas etiquetas de tono que usa el juego
function frasesDe(papel) {
  const tono = leer(`data/voces-tono${S}.json`)
  const ronda = (tipo, texto = '') => [].concat(tono.ronda[tipo])[0].replace('{texto}', texto)
  return {
    principal: {
      intro: tono['intro-01'],
      bienvenida: tono.bienvenida,
      llegada: tono.llegada[0].replace('{nombre}', FR ? 'Céline' : 'Jhonny'),
      aguinaldos: tono['mis-aguinaldos'],
    },
    el: { dados: tono['dados-1'], rodadero: tono.rodadero, 'villano-atras': tono['villano-atras'], 'villano-adelante': tono['villano-adelante'] },
    ella: {
      quiz: ronda('trivia', FR ? 'Quel dessert termine traditionnellement le repas de Noël en France ?' : '¿Qué día empieza la Novena de Aguinaldos?'),
      duelo: ronda('ppt'),
      apura: tono.apura,
      'nadie-puntuo': tono['trivia-nadie'],
    },
  }[papel]
}

async function probar(id, papel) {
  for (const [nombre, text] of Object.entries(frasesDe(papel))) {
    const archivo = `pruebas-voz/${FR ? 'fr-' : ''}${papel}-${nombre}-${id}.mp3`
    if (seco) {
      console.log(`${archivo}\n    ${text}`)
      continue
    }
    const r = await fetch(`${API}/text-to-speech/${id}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': CLAVE, 'content-type': 'application/json' },
      body: JSON.stringify({ text, model_id: MODELO, voice_settings: { stability: ESTABILIDAD } }),
    })
    if (!r.ok) {
      console.error(`${papel} ${nombre}: ${r.status} ${await r.text()}`)
      console.error('Si dice que la voz no existe, añádela primero a «My Voices» desde la biblioteca de ElevenLabs.')
      return false
    }
    writeFileSync(new URL(archivo, raiz), Buffer.from(await r.arrayBuffer()))
    console.log(archivo)
  }
  return true
}

// Tres IDs, en este orden: presentador principal, presentador joven, presentadora joven.
// Con uno solo se prueba como presentador principal
const PAPELES = ['principal', 'el', 'ella']
if (ids.length > 3) {
  console.error('Como mucho tres IDs: <principal> <presentador> <presentadora>')
  process.exit(1)
}
if (!ids.length) await listar()
else {
  let bien = true
  for (const [i, id] of ids.entries()) bien = (await probar(id, PAPELES[i])) && bien
  if (guardar && !seco) {
    if (ids.length < 3 || !bien) console.log('\nNo guardo nada: hacen falta los tres IDs y que las tres pruebas salgan bien.')
    else {
      writeFileSync(new URL(`data/voces-id${S}.json`, raiz), JSON.stringify(Object.fromEntries(PAPELES.map((p, i) => [p, ids[i]])), null, 2) + '\n')
      console.log(`\nGuardado en data/voces-id${S}.json. Para generar todas las voces del juego: pnpm audio --voces${FR ? ' --fr' : ''}`)
    }
  } else if (ids.length === 3 && !seco) console.log('\nSi te gustan, repite con --guardar (o genera ya todo con: pnpm audio --voces, tras guardar).')
}
