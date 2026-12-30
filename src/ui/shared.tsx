import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { Icon } from './icons'

export function Btn(p: { icon?: string; label: string; text?: boolean; on?: boolean; disabled?: boolean; class?: string; fill?: boolean; onClick(e: MouseEvent): void }) {
  return (
    <button
      type="button" class={`btn ${p.class ?? ''} ${p.on ? 'on' : ''} ${p.text ? 'with-text' : ''}`}
      disabled={p.disabled} aria-label={p.label} title={p.text ? undefined : p.label} onClick={p.onClick}
    >
      {p.icon && <Icon n={p.icon} fill={p.fill} />}
      {p.text && <span>{p.label}</span>}
    </button>
  )
}

/** Ventana centrada; en pantallas pequeñas sube desde abajo. */
export function Sheet({ title, onClose, children, wide }: { title: string; onClose(): void; children: ComponentChildren; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    push(null)
    const before = document.activeElement as HTMLElement | null
    box.current?.focus()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('keydown', esc)
      before?.focus?.()
    }
  }, [])
  return (
    <div class="veil" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class={`sheet ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        <header>
          <h2>{title}</h2>
          <Btn icon="cerrar" label="Cerrar" onClick={onClose} />
        </header>
        {children}
      </div>
    </div>
  )
}

/** Lo que queda más abajo en una ventana se pinta después de abrirla o cuando se va a ver, para que abra sin trabarse. */
export function Later({ children, h }: { children: ComponentChildren; h: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    const show = () => setOn(true)
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && show(), { rootMargin: '0px 0px 40% 0px' })
    // Primero termina de abrirse la ventana.
    const t = setTimeout(() => box.current && io.observe(box.current), 480)
    const end = setTimeout(show, 2500)
    return () => {
      clearTimeout(t)
      clearTimeout(end)
      io.disconnect()
    }
  }, [])
  return on ? <>{children}</> : <div ref={box} style={{ height: `${h}px` }} />
}

export interface MenuItem { icon: string; label: string; danger?: boolean; run(): void }

export function Menu({ items, onClose, class: cls }: { items: MenuItem[]; onClose(): void; class?: string }) {
  return (
    <>
      <div class="menu-veil" onClick={onClose} />
      <div class={`menu ${cls ?? ''}`} role="menu">
        {items.map((i) => (
          <button type="button" role="menuitem" class={i.danger ? 'danger' : ''} key={i.label} onClick={() => { onClose(); i.run() }}>
            <Icon n={i.icon} />{i.label}
          </button>
        ))}
      </div>
    </>
  )
}

interface ToastData { text: string; action?: string; run?(): void; key: number }
let push: (t: ToastData | null) => void = () => undefined

export const toast = (text: string, action?: string, run?: () => void) => push({ text, action, run, key: Date.now() })

export function Toasts() {
  const [t, set] = useState<ToastData | null>(null)
  push = set
  useEffect(() => {
    if (!t) return
    const id = setTimeout(() => set(null), t.action ? 6500 : 3800)
    // Un consejo ya leído no debe tapar lo que se va a tocar.
    const touched = () => Date.now() - t.key > 700 && set(null)
    if (!t.action) window.addEventListener('pointerdown', touched, true)
    return () => {
      clearTimeout(id)
      window.removeEventListener('pointerdown', touched, true)
    }
  }, [t])
  return (
    <div class="toasts" role="status">
      {t && (
        <div class={`toast ${t.action ? '' : 'plain'}`} key={t.key}>
          {t.text}
          {t.action && <button type="button" onClick={() => { t.run?.(); set(null) }}>{t.action}</button>}
        </div>
      )}
    </div>
  )
}

export function pickFile(accept: string, done: (f: File) => void) {
  const i = document.createElement('input')
  i.type = 'file'
  i.accept = accept
  i.onchange = () => i.files?.[0] && done(i.files[0])
  i.click()
}

export function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem('trazo:' + key)
    return v ? { ...fallback, ...JSON.parse(v) } : fallback
  } catch {
    return fallback
  }
}
export function save(key: string, v: unknown) {
  try {
    localStorage.setItem('trazo:' + key, JSON.stringify(v))
  } catch { /* sin espacio o sin permiso: solo se pierde la preferencia */ }
}
