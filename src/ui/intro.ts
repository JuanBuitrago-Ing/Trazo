/** Lo mínimo para que el libro se abra y las aves alcancen a salir. */
const SHOW_MS = 3500

let over: () => void
/** Se cumple cuando la entrada ya no se ve. */
export const introEnd = new Promise<void>((r) => (over = r))

/** Cierra la entrada de index.html cuando la app ya está lista. Un toque la salta. */
export function endIntro() {
  const el = document.getElementById('intro')
  if (!el) return over()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.remove()
    return over()
  }
  const go = () => {
    clearTimeout(t)
    if (el.classList.contains('listo')) return
    el.classList.add('listo')
    setTimeout(() => {
      el.remove()
      over()
    }, 920)
  }
  // Cuenta desde que la animación se empezó a ver, no desde que cargó el código.
  const seen = Number(el.querySelector('.mesa')?.getAnimations?.()[0]?.currentTime ?? 0)
  const t = setTimeout(go, Math.max(0, SHOW_MS - seen))
  el.addEventListener('pointerdown', go)
}
