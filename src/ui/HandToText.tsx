import { useState } from 'preact/hooks'
import type { Stroke } from '../types'
import { FAIL_TEXT, getKeys, RecognitionError, recognizeText, setKeys } from '../lib/recognize'
import { Sheet } from './shared'

/** Una raya vertical basta para saber si MyScript acepta la clave. */
const SAMPLE: Stroke = {
  t: 'trazo', id: 'prueba', tool: 'pluma', c: '#000000', w: 3,
  p: Array.from({ length: 12 }, (_, i) => [40, 20 + i * 5, 0.5]).flat(),
}

/** El visor de claude.ai bloquea las conexiones a otros servicios. */
const PREVIEW = import.meta.env.MODE === 'preview'

export function HandToText({ onClose, onReady }: { onClose(): void; onReady(): void }) {
  const saved = getKeys()
  const [app, setApp] = useState(saved?.app ?? '')
  const [hmac, setHmac] = useState(saved?.hmac ?? '')
  const [state, setState] = useState<'' | 'probando' | string>('')

  const submit = async (e: Event) => {
    e.preventDefault()
    const keys = { app: app.trim(), hmac: hmac.trim() }
    if (!keys.app || !keys.hmac) return setState('Pega las dos claves.')
    setState('probando')
    try {
      await recognizeText([SAMPLE], keys)
      setKeys(keys)
      onReady()
    } catch (err) {
      const kind = err instanceof RecognitionError ? err.kind : 'servicio'
      setState(kind === 'conexion' ? 'No hay conexión con MyScript. Revisa tu internet.' : FAIL_TEXT[kind])
    }
  }

  return (
    <Sheet title="Letra a texto" onClose={onClose}>
      <form class="keys" onSubmit={submit}>
        <p>Escribe con la pluma, el bolígrafo o el lápiz. Cuando haces una pausa, tu letra cambia a texto.</p>
        <p>La lectura la hace MyScript. Los trazos que conviertes se envían a ese servicio por internet; el resto del cuaderno no.</p>
        <p>Crea una cuenta en <a href="https://developer.myscript.com" target="_blank" rel="noreferrer">developer.myscript.com</a> y pega aquí tus dos claves. Se guardan solo en este dispositivo.</p>
        <label class="field"><span class="field-name">Application key</span>
          <input id="ms-app" type="text" autocomplete="off" spellcheck={false} value={app} onInput={(e) => setApp(e.currentTarget.value)} /></label>
        <label class="field"><span class="field-name">HMAC key</span>
          <input id="ms-hmac" type="password" autocomplete="off" value={hmac} onInput={(e) => setHmac(e.currentTarget.value)} /></label>
        {PREVIEW && <p class="error">En esta vista previa no se puede conectar con MyScript. Funciona en la versión instalable.</p>}
        {state && state !== 'probando' && <p class="error" role="alert">{state}</p>}
        <footer class={saved ? 'two' : ''}>
          {saved && <button type="button" class="secondary" onClick={() => { setKeys(null); onClose() }}>Quitar claves</button>}
          <button type="submit" class="primary" disabled={PREVIEW || state === 'probando'}>{state === 'probando' ? 'Comprobando…' : 'Guardar y activar'}</button>
        </footer>
      </form>
    </Sheet>
  )
}
