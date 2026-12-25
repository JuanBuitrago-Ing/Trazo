import { useEffect, useRef, useState } from 'preact/hooks'
import type { Card, Kind, Notebook } from '../types'
import { destroyNotebook, getCards, listNotebooks, persistent, putCards, putNotebook } from '../lib/db'
import { backupName, deliver } from '../lib/export'
import { importPdf, PdfError } from '../lib/pdf'
import { createNotebook, duplicateNotebook, exportBackup, importBackup, kindOf, notebookFromPages, pageCount } from '../lib/library'
import { android, onNews, waiting } from '../lib/native'
import { isDue } from '../lib/study'
import { COVER_COLORS } from './covers'
import { PLACES } from './lugares'
import { LaminaSheet } from './DrawSheet'
import type { Start } from './Editor'
import { Act, Hero } from './Hero'
import { Icon } from './icons'
import { CastSheet, NameSheet, PieceView } from './Casting'
import { newCast } from '../lib/reel'
import { NotebookCover } from './NotebookCover'
import { NotebookForm, type Draft } from './NotebookForm'
import { Btn, load, Menu, pickFile, save, Sheet, toast, type MenuItem } from './shared'
import { Study } from './Study'

/** Notas y dibujos viven aparte: cada sección tiene sus botones y su estantería. */
type Section = 'notas' | 'dibujo'
const sectionOf = (n: Notebook): Section => (kindOf(n) === 'notas' ? 'notas' : 'dibujo')

type View = 'todos' | 'personajes' | 'favoritos' | 'papelera'
const VIEWS: Record<View, string> = { todos: 'Todos', personajes: 'Personajes', favoritos: 'Favoritos', papelera: 'Papelera' }

const keys = (o: object) => Object.keys(o)
const pick = (l: string[]) => l[(Math.random() * l.length) | 0]
const surprise = (): Draft => ({
  title: '', pattern: pick(keys(PLACES)), color: pick(keys(COVER_COLORS)),
  template: 'puntos', paper: 'blanco', size: 'vertical',
})

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

function when(t: number) {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5)
  if (days <= 0) return 'hoy'
  if (days === 1) return 'ayer'
  return new Date(t).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })
}

export const pdfFail = (e: unknown) =>
  e instanceof PdfError && e.kind === 'clave' ? 'Ese PDF tiene contraseña. Quítasela y vuelve a abrirlo.' : 'No se pudo abrir ese PDF'

/** Al salir de un personaje se vuelve a verlos todos. */
let comeBack: View = 'todos'

export function Library({ onOpen, onHelp }: { onOpen(n: Notebook, start?: Start): void; onHelp(topic?: string): void }) {
  const [list, setList] = useState<Notebook[] | null>(null)
  const [section, setSectionState] = useState<Section>(() => load('seccion', { en: 'notas' as Section }).en)
  const setSection = (en: Section) => {
    setSectionState(en)
    setView('todos')
    setQ('')
    save('seccion', { en })
  }
  const art = section === 'dibujo'
  const [view, setView] = useState<View>(comeBack)
  useEffect(() => { comeBack = 'todos' }, [])
  const [naming, setNaming] = useState<Notebook | null>(null)
  const [q, setQ] = useState('')
  const [form, setForm] = useState<{ draft: Draft; edit?: Notebook } | null>(null)
  const [menu, setMenu] = useState<string | null>(null)
  const [busy, setBusy] = useState('')
  const [draw, setDraw] = useState<'laminas' | 'animar' | null>(null)
  const [erase, setErase] = useState<Notebook | null>(null)

  /** Tarjetas de cada cuaderno que no está en la papelera. */
  const [decks, setDecks] = useState(new Map<string, Card[]>())
  const [study, setStudy] = useState<{ title: string; cards: Card[] } | null>(null)

  /** Versión nueva de la app de Android. */
  const [news, setNews] = useState(waiting)
  const looking = useRef(false)
  useEffect(() => onNews((what, name) => {
    setNews(waiting)
    if (!looking.current) return
    looking.current = false
    if (what === 'al dia') toast(`Ya tienes la última versión: ${name}`)
    if (what === 'sin internet') toast('No se pudo buscar. Revisa tu conexión a internet.')
  }), [])
  const seek = () => {
    looking.current = true
    toast('Buscando una versión nueva…')
    android!.look!()
  }

  const refresh = async () => {
    const all = (await listNotebooks()).sort((a, b) => b.updated - a.updated)
    const found = await Promise.all(all.filter((n) => !n.trashed).map(async (n) => [n.id, await getCards(n.id)] as const))
    setDecks(new Map(found.filter(([, c]) => c.length)))
    setList(all)
  }
  const regrade = async (c: Card) => {
    for (const [id, l] of decks) {
      if (!l.some((x) => x.id === c.id)) continue
      const next = l.map((x) => (x.id === c.id ? c : x))
      decks.set(id, next)
      await putCards(id, next)
    }
  }
  useEffect(() => void refresh(), [])

  const update = async (n: Notebook) => {
    await putNotebook(n)
    await refresh()
  }

  const quick = async () => {
    const title = 'Nota del ' + new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })
    onOpen(await createNotebook({ ...surprise(), title }))
  }

  const drawing = async (start?: Start, kind: Kind = 'dibujo') => {
    const film = kind === 'animacion'
    const title = (film ? 'Animación del ' : 'Dibujo del ') + new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })
    onOpen(await createNotebook({ ...surprise(), title, kind, template: 'blanco', size: film || innerWidth > innerHeight ? 'panoramica' : 'vertical' }), start)
  }

  const openCast = (n: Notebook) => {
    comeBack = 'personajes'
    onOpen(n)
  }
  const createCast = async () => {
    const used = new Set((list ?? []).filter((n) => n.cast).map((n) => n.title))
    let i = 1
    while (used.has(`Personaje ${i}`)) i++
    openCast(await newCast(`Personaje ${i}`, { ...surprise(), size: 'panoramica' }))
  }

  const openPdf = () => pickFile('application/pdf,.pdf', async (f) => {
    setBusy('Abriendo el PDF…')
    try {
      const pages = await importPdf(f, (i, n) => setBusy(`Página ${i} de ${n}`))
      const title = f.name.replace(/\.pdf$/i, '').slice(0, 60) || 'PDF'
      onOpen(await notebookFromPages(title, { ...surprise(), template: 'rayado' }, pages))
    } catch (e) {
      setBusy('')
      toast(pdfFail(e))
    }
  })

  const backup = async (ns: Notebook[], one?: Notebook) => {
    try {
      const r = await deliver(await exportBackup(ns), backupName(one), false)
      if (r !== 'cancelado') toast('Copia guardada en tus descargas')
    } catch {
      toast('No se pudo guardar la copia')
    }
  }

  const restore = () => pickFile('.json,application/json', async (f) => {
    try {
      const n = await importBackup(f)
      await refresh()
      setView('todos')
      toast(n === 1 ? 'Se agregó 1 cuaderno' : `Se agregaron ${n} cuadernos`)
    } catch {
      toast('Ese archivo no es una copia de Trazo')
    }
  })

  const actions = (n: Notebook): MenuItem[] => n.trashed
    ? [
      { icon: 'restaurar', label: 'Restaurar', run: () => update({ ...n, trashed: undefined }) },
      { icon: 'basura', label: 'Borrar para siempre', danger: true, run: () => setErase(n) },
    ]
    : [
      ...(decks.has(n.id) ? [{ icon: 'tarjetas', label: 'Estudiar', run: () => setStudy({ title: n.title, cards: decks.get(n.id)! }) }] : []),
      ...(n.cast ? [
        { icon: 'pelicula', label: 'Usar en una animación', run: () => (n.piece ? void drawing({ traer: n }, 'animacion') : toast('Primero dibújalo')) },
        { icon: 'editar', label: 'Cambiar nombre', run: () => setNaming(n) },
      ] : [{ icon: 'editar', label: 'Personalizar', run: () => setForm({ draft: n, edit: n }) }]),
      { icon: 'estrella', label: n.fav ? 'Quitar de favoritos' : 'Marcar como favorito', run: () => update({ ...n, fav: !n.fav }) },
      ...(kindOf(n) === 'animacion' ? [] : [{
        icon: 'mover', label: art ? 'Pasar a Notas' : 'Pasar a Dibujo',
        run: async () => {
          await update({ ...n, kind: art ? 'notas' : 'dibujo' })
          toast(art ? 'Ahora está en Notas' : 'Ahora está en Dibujo', 'Deshacer', () => update(n))
        },
      }]),
      { icon: 'duplicar', label: 'Duplicar', run: async () => { await duplicateNotebook(n); await refresh() } },
      { icon: 'abrir', label: 'Guardar copia', run: () => backup([n], n) },
      {
        icon: 'basura', label: 'Mover a la papelera', danger: true,
        run: async () => {
          await update({ ...n, trashed: Date.now() })
          toast(n.cast ? 'Personaje en la papelera' : art ? 'Dibujo en la papelera' : 'Cuaderno en la papelera', 'Deshacer', () => update(n))
        },
      },
    ]

  const mine = (list ?? []).filter((n) => sectionOf(n) === section)
  const shown = mine.filter((n) =>
    (view === 'papelera' ? n.trashed : !n.trashed && (view === 'favoritos' ? n.fav : !!n.cast === (view === 'personajes'))) && plain(n.title).includes(plain(q)))
  const deckCards = [...decks.values()].flat()
  const due = deckCards.filter((c) => isDue(c))
  const live = (list ?? []).filter((n) => !n.trashed)
  const some = mine.some((n) => !n.trashed && !n.cast)

  return (
    <main class="library">
      <Hero menu={menu === 'main'}>
        <Btn icon="ayuda" label="Cómo se usa" class="hero-help" onClick={() => onHelp()} />
        <div class="anchor hero-menu">
          <Btn icon="puntos" label="Más opciones" onClick={() => setMenu('main')} />
          {menu === 'main' && (
            <Menu class="right" onClose={() => setMenu(null)} items={[
              { icon: 'ayuda', label: 'Cómo se usa Trazo', run: () => onHelp() },
              { icon: 'abrir', label: 'Guardar copia de todo', run: () => live.length ? backup(live) : toast('Aún no tienes cuadernos') },
              { icon: 'restaurar', label: 'Abrir una copia', run: restore },
              ...(android?.look && !android.store?.() ? [{ icon: 'restaurar', label: `Buscar versión nueva (tienes la ${android.version!()})`, run: seek }] : []),
              { icon: 'candado', label: 'Política de privacidad', run: () => { location.href = android ? 'https://juanbuitrago-ing.github.io/Trazo/privacidad.html' : 'privacidad.html' } },
              ...(android ? [] : [{ icon: 'abrir', label: 'Descargar para Android', run: () => { location.href = 'Trazo.apk' } }]),
            ]} />
          )}
        </div>
      </Hero>
      <div class="sections" role="tablist" aria-label="Secciones">
        <button type="button" role="tab" aria-selected={!art} onClick={() => setSection('notas')}><Icon n="editar" />Notas</button>
        <button type="button" role="tab" aria-selected={art} onClick={() => setSection('dibujo')}><Icon n="paleta" />Dibujo</button>
      </div>
      {!art && <div class="lib-actions three" key="notas">
        <Act label="Nota rápida" hint="Abre y escribe" ave="colibri" tone="sol" onClick={quick}>
          <path d="M120 27C112 44 126 52 116 62S92 60 84 74S60 92 34 88" fill="none" stroke="#1a2238" stroke-width="4.500" stroke-linecap="round" />
        </Act>
        <Act label="Nuevo cuaderno" hint="Escoge la portada" ave="tucan" tone="azul" onClick={() => setForm({ draft: surprise() })}>
          <path d="M34 76H104V96Q104 100 100 100H34Z" fill="#ffc531" /><path d="M34 76H46V100H34Z" fill="#e0483e" /><path d="M52 94H102" stroke="#fff" stroke-width="5" />
        </Act>
        <Act label="Abrir PDF" hint="Subraya y anota" ave="condor" tone="verde" onClick={openPdf}>
          <path d="M62 58H86L98 70V102H62Z" fill="#fff" /><path d="M86 58V70H98Z" fill="#c9d6ee" /><path d="M69 78H91M69 86H91M69 94H83" stroke="#e0483e" stroke-width="3" stroke-linecap="round" />
        </Act>
      </div>}
      {art && <div class="lib-actions five" key="dibujo">
        <Act label="Hoja en blanco" hint="Todos los pinceles" ave="guacamaya" tone="rojo" onClick={() => void drawing()}>
          <path d="M44 92C60 78 74 100 92 86S112 78 118 84" fill="none" stroke="#ffd447" stroke-width="6" stroke-linecap="round" />
        </Act>
        <Act label="Colorear" hint="Tocas y se pinta" ave="colibri" tone="sol" onClick={() => setDraw('laminas')}>
          <g stroke="#1a2238" stroke-width="3"><circle cx="66" cy="90" r="9" fill="#e0483e" /><circle cx="88" cy="90" r="9" fill="#2f55d4" /><circle cx="110" cy="90" r="9" fill="#fff" /></g>
        </Act>
        <Act label="Animar" hint="Tus dibujos se mueven" ave="gallito" tone="azul" onClick={() => setDraw('animar')}>
          <path d="M8 90h.01M30 78h.01M54 88h.01M80 82h.01" stroke="#ffd447" stroke-width="9" stroke-linecap="round" /><path d="M98 74V100L120 87Z" fill="#fff" />
        </Act>
        <Act label="Calcar" hint="Dibuja sobre una foto" ave="tucan" tone="verde" onClick={() => pickFile('image/*', (photo) => void drawing({ calcar: photo }))}>
          <path d="M62 76H116V104H62Z" fill="#cfe8fb" /><path d="M62 104L80 86L92 96L102 88L116 104Z" fill="#8fd1ab" /><path d="M62 104L80 86L92 96L102 88L116 104" fill="none" stroke="#1a2238" stroke-width="3" stroke-linejoin="round" />
        </Act>
        <Act label="Mandala" hint="El resto sale solo" ave="corocora" tone="morado" onClick={() => void drawing({ simetria: true })}>
          <g fill="#ffd447" transform="translate(100 88)">{[0, 60, 120, 180, 240, 300].map((a) => <ellipse key={a} cy="-10" rx="4.500" ry="9" transform={`rotate(${a})`} />)}<circle r="4" fill="#fff" /></g>
        </Act>
      </div>}
      {news && (
        <div class="news" role="status">
          <Icon n="rayo" />
          <p><b>Trazo {news.name} está {news.what === 'lista' ? 'lista' : 'disponible'}</b>{news.what === 'lista' ? 'Tus cuadernos quedan igual.' : 'Esta vez hay que instalarla. Tus cuadernos quedan igual.'}</p>
          <button type="button" class="primary" onClick={() => (news.what === 'lista' ? android!.renew!() : (location.href = 'https://juanbuitrago-ing.github.io/Trazo/Trazo.apk'))}>{news.what === 'lista' ? 'Actualizar' : 'Descargar'}</button>
        </div>
      )}
      {list && !persistent && <p class="warn">Este navegador no permite guardar aquí. Lo que hagas se perderá al cerrar la página.</p>}
      <nav class="lib-bar">
        <div class="tabs" role="tablist">
          {(keys(VIEWS) as View[]).filter((v) => art || v !== 'personajes').map((v) => (
            <button type="button" role="tab" aria-selected={view === v} key={v} onClick={() => setView(v)}>{VIEWS[v]}</button>
          ))}
        </div>
        {!art && !!due.length && <Btn icon="tarjetas" label={due.length === 1 ? 'Repasar 1 tarjeta' : `Repasar ${due.length} tarjetas`} text class="soft due" onClick={() => setStudy({ title: 'Todos los cuadernos', cards: deckCards })} />}
        <label class="search">
          <Icon n="buscar" />
          <input id="buscar" type="search" placeholder={art ? 'Buscar dibujo' : 'Buscar cuaderno'} aria-label={art ? 'Buscar dibujo' : 'Buscar cuaderno'} value={q} onInput={(e) => setQ(e.currentTarget.value)} />
        </label>
      </nav>
      {list && (
        <ul class="shelf">
          {view === 'todos' && !q && (
            <li>
              <button type="button" class="new-book" onClick={() => (art ? void drawing() : setForm({ draft: surprise() }))}>
                <Icon n="mas" /><span>{art ? (some ? 'Nuevo dibujo' : 'Haz tu primer dibujo') : some ? 'Nuevo cuaderno' : 'Crea tu primer cuaderno'}</span>
              </button>
            </li>
          )}
          {view === 'personajes' && !q && (
            <li>
              <button type="button" class="new-book" onClick={() => void createCast()}><Icon n="mas" /><span>Crear personaje</span></button>
            </li>
          )}
          {shown.map((n) => (
            <li key={n.id}>
              <button type="button" class={`book ${n.cast ? 'actor' : ''}`} data-book={n.id} aria-label={`Abrir ${n.title}`} onClick={() => n.trashed ? setMenu(n.id) : n.cast ? openCast(n) : onOpen(n)}>
                {n.cast ? <>{n.piece ? <PieceView piece={n.piece} /> : <Icon n="personaje" />}<b>{n.title}</b></> : <NotebookCover n={n} />}
              </button>
              <div class="book-foot">
                <p>{n.fav && <Icon n="estrella" fill />}{pageCount(n)} {n.kind === 'animacion' ? (pageCount(n) === 1 ? 'cuadro' : 'cuadros') : pageCount(n) === 1 ? 'página' : 'páginas'}, {when(n.updated)}</p>
                <div class="anchor">
                  <Btn icon="puntos" label={`Opciones de ${n.title}`} onClick={() => setMenu(n.id)} />
                  {menu === n.id && <Menu class="right up" items={actions(n)} onClose={() => setMenu(null)} />}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {list && !shown.length && (q || (view !== 'todos' && view !== 'personajes')) && (
        <p class="empty">{q ? `Ningún ${art ? 'dibujo' : 'cuaderno'} se llama “${q}”.` : view === 'favoritos' ? `Marca un ${art ? 'dibujo' : 'cuaderno'} como favorito desde su menú y aparecerá aquí.` : 'La papelera está vacía.'}</p>
      )}
      {form && (
        <NotebookForm
          initial={form.draft} editing={form.edit} onClose={() => setForm(null)}
          onSave={async (d) => {
            setForm(null)
            if (form.edit) await update({ ...form.edit, title: d.title, pattern: d.pattern, color: d.color })
            else onOpen(await createNotebook(d))
          }}
        />
      )}
      {draw === 'animar' && (
        <CastSheet onHelp={() => onHelp('animar')} title="¿Qué quieres animar?" blank onPick={(k) => void drawing(k ? { personaje: k } : undefined, 'animacion')} onMine={(n) => void drawing({ traer: n }, 'animacion')} onNew={() => void createCast()} onEdit={openCast} onClose={() => setDraw(null)} />
      )}
      {naming && <NameSheet title="Nombre del personaje" name={naming.title} piece={naming.piece} button="Guardar" onSave={(title) => { setNaming(null); void update({ ...naming, title }) }} onClose={() => setNaming(null)} />}
      {draw === 'laminas' && <LaminaSheet onPick={(lamina) => void drawing({ lamina })} onPhoto={(foto) => void drawing({ foto })} onClose={() => setDraw(null)} />}
      {study && <Study title={study.title} cards={study.cards} mode="repaso" onGrade={(c) => void regrade(c)} onClose={() => { setStudy(null); void refresh() }} />}
      {busy && <div class="busy" role="status">{busy}</div>}
      {erase && (
        <Sheet title="Borrar para siempre" onClose={() => setErase(null)}>
          <p>“{erase.title}” y sus {erase.pages.length} páginas se borrarán de este dispositivo. No se puede deshacer.</p>
          <footer class="two">
            <button type="button" class="secondary" onClick={() => setErase(null)}>Conservar</button>
            <button type="button" class="primary danger" onClick={async () => { await destroyNotebook(erase); setErase(null); await refresh() }}>Borrar cuaderno</button>
          </footer>
        </Sheet>
      )}
    </main>
  )
}
