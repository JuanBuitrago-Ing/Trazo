import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Band, Bird, type Ave } from './Hero'
import { Icon } from './icons'
import { Scene, type SceneId } from './scenes'
import { Btn, load, save } from './shared'

type Try = 'dos toques' | 'deslizar' | 'separar'
interface Step { id: SceneId; title: string; text: string; practice?: Try }
interface Topic { id: string; name: string; hint: string; ave: Ave; tone: string; steps: Step[] }

const TOPICS: Topic[] = [
  {
    id: 'basico', name: 'Lo básico', hint: 'Los gestos que más vas a usar', ave: 'colibri', tone: 'sol', steps: [
      { id: 'secciones', title: 'Notas y Dibujo van aparte', text: 'Cada sección tiene sus botones y sus cuadernos. Cambia de una a otra con las pestañas del inicio.' },
      { id: 'escribe', title: 'Escribe con el lápiz o con el dedo', text: 'Apenas usas el lápiz, el dedo deja de rayar y pasa a mover la hoja. Así apoyas la mano tranquilo.' },
      { id: 'deshacer', title: 'Dos dedos: deshacer', text: 'Toca la hoja con dos dedos a la vez y se quita lo último que hiciste. Con tres dedos, vuelve.', practice: 'dos toques' },
      { id: 'pasar', title: 'Desliza dos dedos: pasar la hoja', text: 'Hacia la izquierda avanzas y hacia la derecha vuelves. También puedes tocar la flechita de la esquina.', practice: 'deslizar' },
      { id: 'acercar', title: 'Separa dos dedos: acercar', text: 'Sepáralos para ver de cerca y júntalos para alejar.', practice: 'separar' },
      { id: 'candado', title: 'El candado deja la hoja quieta', text: 'Tócalo arriba, al lado de deshacer. La hoja no se mueve ni cambia de tamaño aunque apoyes la mano. Otro toque y la sueltas.' },
      { id: 'figuras', title: 'Figuras perfectas', text: 'Dibuja un círculo, un cuadro, un triángulo o una línea y espera un momento sin levantar el lápiz. La figura se arregla sola.' },
      { id: 'solo', title: 'Solo la hoja', text: 'La flechita hacia abajo de la barra de lápices esconde todo. La pestañita de abajo lo trae de vuelta.' },
    ],
  },
  {
    id: 'notas', name: 'Tomar notas', hint: 'Lápices, lazo, audio y PDF', ave: 'condor', tone: 'verde', steps: [
      { id: 'ajusta', title: 'Escoge y ajusta tu herramienta', text: 'Toca una para usarla. Tócala otra vez y salen su grosor y todos sus colores.' },
      { id: 'lazo', title: 'El lazo mueve lo que ya hiciste', text: 'Encierra algo y podrás moverlo, girarlo, agrandarlo, copiarlo o cambiarle el color.' },
      { id: 'enderezar', title: 'Endereza tu letra', text: 'Encierra lo escrito con el lazo y toca Enderezar letra. Sigue siendo tu letra, pero derechita.' },
      { id: 'texto', title: 'Tu letra se vuelve texto', text: 'Enciende Letra a texto en la barra de arriba. La primera vez te pide las claves de MyScript, y necesita internet.' },
      { id: 'audio', title: 'Graba la clase mientras escribes', text: 'Toca el micrófono. Al escuchar la grabación ves qué anotabas en cada momento.' },
      { id: 'pdf', title: 'Abre un PDF y escribe encima', text: 'Desde Abrir PDF en el inicio. Para sumarlo a un cuaderno, usa los tres puntos y Agregar un PDF.' },
      { id: 'fotos', title: 'Fotos y stickers', text: 'Las fotos se agregan con el botón de imagen. Los stickers están en los tres puntos.' },
    ],
  },
  {
    id: 'dibujo', name: 'Dibujar', hint: 'Colorear, calcar, mandalas y más', ave: 'guacamaya', tone: 'rojo', steps: [
      { id: 'colorear', title: 'Colorea dibujos de Colombia', text: 'En Dibujo, toca Colorear. Hay láminas sencillas y con detalle, o usa una foto tuya, y toca para pintar. Los espacios chiquitos se pintan juntos; si te acercas, uno por uno.' },
      { id: 'corregir', title: 'Corrige lo que dibujas', text: 'Prende el botón del círculo con estrellitas. Tus círculos quedan redondos, las estrellas parejas y las líneas sin temblor. Si no te gusta un arreglo, deshaz una vez.' },
      { id: 'colores', title: 'Todos los colores', text: 'Toca el círculo arcoíris para ver más de 150 tonos, con pieles y neón. El más te deja crear el tuyo, y los que usas quedan guardados.' },
      { id: 'balde', title: 'El balde y el gotero', text: 'El balde llena un espacio cerrado con un toque. El gotero copia cualquier color de tu dibujo.' },
      { id: 'calcar', title: 'Calca una foto', text: 'En Dibujo, toca Calcar y escoge la foto. Queda clarita debajo para repasarla, y al final se quita.' },
      { id: 'mandala', title: 'Mandalas y espejo', text: 'En Dibujo, toca Mandala. Dibujas un lado y el resto sale solo. Puedes escoger cuántas puntas quieres.' },
      { id: 'regla', title: 'Regla y perspectiva', text: 'Están en Ideas para dibujar, el botón de la paleta. Apoya el lápiz en la regla y la línea sale recta. La perspectiva te guía para hacer calles y cajas.' },
      { id: 'capas', title: 'Dibuja por capas', text: 'Como hojas transparentes, una sobre otra. Borras o pintas en una sin dañar las demás.' },
      { id: 'video', title: 'Mira tu dibujo hacerse solo', text: 'En Ideas para dibujar, escoge Video de tu dibujo. Lo ves trazo por trazo y lo puedes compartir.' },
    ],
  },
  {
    id: 'animar', name: 'Animar', hint: 'Dale vida a tus dibujos', ave: 'corocora', tone: 'cielo', steps: [
      { id: 'animar', title: 'Empieza una animación', text: 'En Dibujo, toca Animar. Escoge un personaje listo, como la chiva o el colibrí, o empieza con tu propio dibujo.' },
      { id: 'vida', title: 'Dale vida', text: 'Dibuja o pega una imagen y toca Dar vida. Escoge si salta, gira, palpita o flota, y decide si queda en un solo cuadro o en varios. Con el lazo mueves solo una parte.' },
      { id: 'lineas', title: 'Líneas que se mueven', text: 'En Dar vida, prueba Líneas vivas, Ondear o Zigzag. El dibujo se queda en su puesto, pero sus líneas no paran. Se suman a cualquier otro movimiento.' },
      { id: 'camino', title: 'Dibújale el camino', text: 'En Dar vida, escoge Seguir un camino y traza por dónde va a pasar.' },
      { id: 'cuadros', title: 'Anima cuadro por cuadro', text: 'Dibuja, toca el más y haz el dibujo un poquito más adelante. El cuadro anterior se ve clarito para guiarte.' },
      { id: 'tiempo', title: 'Cuánto dura cada cuadro', text: 'Toca otra vez el cuadro que estás viendo, o el reloj, y escoge los segundos. Puedes cambiar solo ese o todos a la vez.' },
      { id: 'comprimir', title: 'Muchos cuadros en uno solo', text: 'En los tres puntos, toca Comprimir cuadros. Tus 15 cuadros se vuelven uno que se sigue moviendo solo.' },
      { id: 'personajes', title: 'Tus propios personajes', text: 'Guárdalos en Mis personajes y úsalos en cualquier animación, las veces que quieras. Con el lápiz los corriges después.' },
      { id: 'fondo', title: 'Un fondo para todos los cuadros', text: 'Toca Fondo, al comienzo de la tira, y dibuja ahí el paisaje. Si pones un personaje, se mueve durante toda la animación.' },
      { id: 'pelicula', title: 'Mírala y guárdala en video', text: 'Con el botón rojo la ves moverse. En Hacer video escoges si va lenta, normal o rápida, y la descargas o la compartes.' },
    ],
  },
  {
    id: 'estudio', name: 'Estudiar', hint: 'Tarjetas, repaso y quiz', ave: 'gallito', tone: 'morado', steps: [
      { id: 'tarjeta', title: 'Haz tarjetas con tus apuntes', text: 'Encierra una pregunta con el lazo y toca Hacer tarjeta. Luego encierra la respuesta.' },
      { id: 'repaso', title: 'Repasa y ponte a prueba', text: 'En Estudio, el repaso te trae cada tarjeta cuando conviene recordarla. Con tres respuestas distintas ya puedes hacer el quiz.' },
    ],
  },
  {
    id: 'orden', name: 'Organizar', hint: 'Portadas, páginas y copias', ave: 'tucan', tone: 'azul', steps: [
      { id: 'portada', title: 'Cada cuaderno con su portada', text: 'En Notas escoges un lugar de Colombia y el color del lomo. Lo cambias cuando quieras en los tres puntos del cuaderno, en Personalizar.' },
      { id: 'paginas', title: 'Ordena tus páginas', text: 'Toca la flechita de la esquina y después el número. Ahí las mueves, las duplicas o las borras.' },
      { id: 'compartir', title: 'Comparte lo que haces', text: 'Con el botón de exportar mandas una página como imagen o el cuaderno entero en PDF.' },
      { id: 'copia', title: 'Guarda una copia', text: 'Tus cuadernos viven solo en este dispositivo. En el inicio, toca los tres puntos y Guardar copia de todo.' },
    ],
  },
]
const TOTAL = TOPICS.reduce((n, t) => n + t.steps.length, 0)
const ASK: Record<Try, string> = { 'dos toques': 'Pruébalo aquí: toca con dos dedos', deslizar: 'Pruébalo aquí: desliza dos dedos', separar: 'Pruébalo aquí: separa dos dedos' }
const TOUCH = navigator.maxTouchPoints > 1

/** El dibujo animado. En los gestos, también es el sitio para practicarlos. */
function Demo({ step }: { step: Step }) {
  const [done, setDone] = useState(false)
  const [dots, setDots] = useState<{ x: number; y: number }[]>([])
  const g = useRef({ on: new Map<number, { x: number; y: number; x0: number; y0: number }>(), n: 0, t: 0 }).current
  const want = TOUCH ? step.practice : undefined
  const move = (e: PointerEvent) => {
    const f = g.on.get(e.pointerId)
    if (!f) return
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    f.x = e.clientX - r.left
    f.y = e.clientY - r.top
    setDots([...g.on.values()].map(({ x, y }) => ({ x, y })))
    const [a, b] = [...g.on.values()]
    if (!b) return
    const [ax, bx] = [a.x - a.x0, b.x - b.x0]
    const gap = Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(a.x0 - b.x0, a.y0 - b.y0)
    if (want === 'separar' && Math.abs(gap) > 45) setDone(true)
    if (want === 'deslizar' && Math.abs(gap) < 45 && ax * bx > 0 && Math.min(Math.abs(ax), Math.abs(bx)) > 50) setDone(true)
  }
  const down = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    const r = el.getBoundingClientRect()
    const [x, y] = [e.clientX - r.left, e.clientY - r.top]
    if (!g.on.size) Object.assign(g, { n: 0, t: e.timeStamp })
    g.on.set(e.pointerId, { x, y, x0: x, y0: y })
    g.n = Math.max(g.n, g.on.size)
    setDots([...g.on.values()].map((f) => ({ x: f.x, y: f.y })))
  }
  const up = (e: PointerEvent) => {
    const still = [...g.on.values()].every((f) => Math.hypot(f.x - f.x0, f.y - f.y0) < 16)
    if (!g.on.delete(e.pointerId)) return
    if (want === 'dos toques' && e.type === 'pointerup' && !g.on.size && g.n === 2 && still && e.timeStamp - g.t < 450) setDone(true)
    setDots([...g.on.values()].map(({ x, y }) => ({ x, y })))
  }
  return (
    <div class={`demo ${want ? 'try' : ''}`} {...(want ? { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up } : {})}>
      <Scene id={step.id} />
      {dots.map((d, i) => <i class="touch" key={i} style={{ transform: `translate(${d.x}px, ${d.y}px)` }} />)}
      {want && <p class={`ask ${done ? 'done' : ''}`} role="status">{done ? <><Icon n="listo" />¡Eso es!</> : ASK[want]}</p>}
    </div>
  )
}

/** Con `topic` se abre directo en ese tema, y al terminarlo se cierra. */
export function Guide({ first, topic, onClose }: { first: boolean; topic?: string; onClose(): void }) {
  const [run, setRun] = useState<{ topics: Topic[]; i: number } | null>(() => (topic ? { topics: TOPICS.filter((t) => t.id === topic), i: 0 } : null))
  const [seen, setSeen] = useState(() => load<Record<string, boolean>>('guia-temas', {}))
  const box = useRef<HTMLDivElement>(null)
  const steps = run?.topics.flatMap((t) => t.steps.map((s) => ({ s, t }))) ?? []
  const now = run && steps[run.i]

  const go = (d: number) => {
    if (!run || !now) return
    const next = steps[run.i + d]
    if (d > 0 && next?.t !== now.t) {
      const s = { ...seen, [now.t.id]: true }
      setSeen(s)
      save('guia-temas', s)
    }
    if (next) setRun({ ...run, i: run.i + d })
    else if (d > 0 && (topic || run.topics.length > 1)) onClose()
    else setRun(null)
  }
  const keys = useRef(go)
  keys.current = go
  useLayoutEffect(() => {
    const before = document.activeElement as HTMLElement | null
    box.current?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') keys.current(1)
      else if (e.key === 'ArrowLeft') keys.current(-1)
      else return
      e.stopPropagation()
    }
    // En captura, para que el editor de abajo no reciba las teclas.
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('keydown', key, true)
      before?.focus?.()
    }
  }, [])

  return (
    <div class="guide" role="dialog" aria-modal="true" aria-label="Cómo se usa Trazo" tabIndex={-1} ref={box}>
      <Band />
      {now ? (
        <>
          <header>
            <Btn icon="atras" label="Ver los temas" onClick={() => setRun(null)} />
            <b>{now.t.name}</b>
            <button type="button" class="skip" onClick={onClose}>Salir</button>
          </header>
          <div class="guide-bar" role="progressbar" aria-label="Avance" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={run.i + 1}>
            {steps.map(({ s }, i) => <i key={s.id} class={i <= run.i ? 'on' : ''} />)}
          </div>
          <section class={`guide-step ${now.t.tone}`} key={now.s.id}>
            <Demo step={now.s} />
            <div class="guide-text" aria-live="polite"><h2>{now.s.title}</h2><p>{now.s.text}</p></div>
          </section>
          <footer>
            <button type="button" class="secondary" onClick={() => go(-1)}>{run.i ? 'Anterior' : 'Temas'}</button>
            <button type="button" class="primary" onClick={() => go(1)}>{run.i < steps.length - 1 ? 'Siguiente' : '¡Listo!'}</button>
          </footer>
        </>
      ) : (
        <section class="guide-home">
          <h2>{first ? '¿Te muestro cómo se usa Trazo?' : 'Cómo se usa Trazo'}</h2>
          <p>{first ? 'Mira todo de una vez o escoge solo lo que te interesa.' : 'Escoge un tema o míralo todo.'}</p>
          <button type="button" class="primary" onClick={() => setRun({ topics: TOPICS, i: 0 })}>Ver todo, {TOTAL} tarjetas cortas</button>
          <ul>
            {TOPICS.map((t) => (
              <li key={t.id}>
                <button type="button" class={`topic ${t.tone}`} onClick={() => setRun({ topics: [t], i: 0 })}>
                  <Bird n={t.ave} /><span><b>{t.name}</b><small>{t.hint}</small></span>{seen[t.id] && <span class="seen" role="img" aria-label="Ya lo viste"><Icon n="listo" /></span>}{!first && !seen[t.id] && t.id === 'animar' && <em class="new">Nuevo</em>}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" class="skip" onClick={onClose}>{first ? 'Ahora no' : 'Cerrar'}</button>
          {first && <p class="later">La encuentras cuando quieras en el botón <Icon n="ayuda" /> del inicio.</p>}
        </section>
      )}
    </div>
  )
}
