import type { Stroke } from '../types'

/** Claves de la cuenta de MyScript de quien usa la app. Viven solo en su dispositivo. */
export interface Keys { app: string; hmac: string }

const STORE = 'trazo:myscript'
const HOST = 'https://cloud.myscript.com/api/v4.0/iink/batch'
const LANG = 'es_CO'

export function getKeys(): Keys | null {
  try {
    const k = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Keys | null
    return k?.app && k.hmac ? k : null
  } catch {
    return null
  }
}

export function setKeys(k: Keys | null) {
  if (k) localStorage.setItem(STORE, JSON.stringify(k))
  else localStorage.removeItem(STORE)
}

export type FailKind = 'conexion' | 'clave' | 'cupo' | 'servicio'
export class RecognitionError extends Error {
  constructor(readonly kind: FailKind) {
    super(kind)
  }
}

export const FAIL_TEXT: Record<FailKind, string> = {
  conexion: 'Sin conexión: tu letra se queda como la escribiste',
  clave: 'MyScript no aceptó la clave. Revísala en Letra a texto.',
  cupo: 'MyScript no permitió más conversiones. Revisa el cupo de tu cuenta.',
  servicio: 'No se pudo convertir. Tu letra sigue intacta.',
}

async function sign(body: string, k: Keys) {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(k.app + k.hmac), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(body))
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Cuerpo de la petición: solo la forma de los trazos, sin título ni datos del cuaderno. */
export function toRequest(strokes: Stroke[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const s of strokes) {
    for (let i = 0; i < s.p.length; i += 3) {
      x0 = Math.min(x0, s.p[i])
      x1 = Math.max(x1, s.p[i])
      y0 = Math.min(y0, s.p[i + 1])
      y1 = Math.max(y1, s.p[i + 1])
    }
  }
  const m = 20
  return {
    configuration: {
      lang: LANG,
      text: { guides: { enable: false }, margin: { top: 0, left: 0, right: 0, bottom: 0 } },
      export: { jiix: { strokes: false, 'bounding-box': false, text: { chars: false, words: true } } },
    },
    xDPI: 96,
    yDPI: 96,
    contentType: 'Text',
    width: Math.ceil(x1 - x0 + m * 2),
    height: Math.ceil(y1 - y0 + m * 2),
    strokeGroups: [{
      strokes: strokes.map((s) => {
        const x: number[] = []
        const y: number[] = []
        for (let i = 0; i < s.p.length; i += 3) {
          x.push(Math.round((s.p[i] - x0 + m) * 10) / 10)
          y.push(Math.round((s.p[i + 1] - y0 + m) * 10) / 10)
        }
        return { x, y, pointerType: 'PEN' }
      }),
    }],
  }
}

export async function recognizeText(strokes: Stroke[], keys: Keys): Promise<string> {
  const body = JSON.stringify(toRequest(strokes))
  let res: Response
  try {
    res = await fetch(HOST, {
      method: 'POST',
      headers: {
        Accept: 'application/json,application/vnd.myscript.jiix',
        'Content-Type': 'application/json',
        applicationKey: keys.app,
        hmac: await sign(body, keys),
      },
      body,
      credentials: 'omit',
      signal: AbortSignal.timeout?.(15_000),
    })
  } catch {
    throw new RecognitionError('conexion')
  }
  if (res.status === 401) throw new RecognitionError('clave')
  if (res.status === 403 || res.status === 429) throw new RecognitionError('cupo')
  if (!res.ok) throw new RecognitionError('servicio')
  try {
    const out = await res.json() as { label?: string }
    return (out.label ?? '').trim()
  } catch {
    throw new RecognitionError('servicio')
  }
}
