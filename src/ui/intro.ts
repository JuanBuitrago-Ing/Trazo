/** Lo mínimo para que el libro se abra y las aves alcancen a salir. */
const SHOW_MS = 1450

/** Cierra la entrada de index.html cuando la app ya está lista. Un toque la salta. */
export function endIntro() {
  const el = document.getElementById('intro')
  if (!el) return
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return el.remove()
  const go = () => {
    clearTimeout(t)
    if (el.classList.contains('listo')) return
    el.classList.add('listo')
    setTimeout(() => el.remove(), 460)
  }
  // Cuenta desde que la animación se empezó a ver, no desde que cargó el código.
  const seen = Number(el.querySelector('.mesa')?.getAnimations?.()[0]?.currentTime ?? 0)
  const t = setTimeout(go, Math.max(0, SHOW_MS - seen))
  el.addEventListener('pointerdown', go)
}
