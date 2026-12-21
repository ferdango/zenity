/**
 * Arrastre con mouse para TODOS los carruseles y listas horizontales.
 *
 * Con el dedo o el trackpad el desplazamiento horizontal es nativo, pero con un
 * mouse no hay forma de mover un carrusel (la barra está oculta). Este listener
 * global detecta el contenedor con desplazamiento horizontal bajo el cursor y lo
 * mueve al arrastrar, sin que cada pantalla tenga que hacer nada.
 *
 * - Solo mouse y botón principal; el toque sigue siendo nativo.
 * - No se activa sobre campos de texto, ni sobre elementos con touch-action: none,
 *   ni dentro de `[data-no-drag-scroll]` (gestos propios, como las tarjetas que
 *   se deslizan en Por revisar o el menú lateral).
 * - Tras un arrastre real se anula el clic, para no abrir lo que estaba debajo.
 */

const UMBRAL = 5
const IGNORAR = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], [data-no-drag-scroll]'

function scrollerHorizontal(desde: Element | null): HTMLElement | null {
  let el = desde
  while (el && el !== document.body && el !== document.documentElement) {
    if (el instanceof HTMLElement) {
      const s = getComputedStyle(el)
      // Un elemento que maneja todo el gesto por su cuenta manda sobre el carrusel.
      if (s.touchAction === 'none') return null
      if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1) return el
    }
    el = el.parentElement
  }
  return null
}

let instalado = false

export function installMouseDragScroll() {
  if (instalado || typeof document === 'undefined') return
  instalado = true

  let scroller: HTMLElement | null = null
  let inicioX = 0
  let inicioY = 0
  let inicioLeft = 0
  let arrastrando = false
  let anularClic = false

  const terminar = () => {
    if (scroller && arrastrando) {
      const el = scroller
      delete el.dataset.dragging
      // Al volver el imán, que la tarjeta más cercana quede alineada.
      requestAnimationFrame(() => el.scrollBy({ left: 0, behavior: 'smooth' }))
    }
    scroller = null
    arrastrando = false
  }

  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      const t = e.target as Element | null
      if (!t || t.closest(IGNORAR)) return
      const el = scrollerHorizontal(t)
      if (!el) return
      scroller = el
      inicioX = e.clientX
      inicioY = e.clientY
      inicioLeft = el.scrollLeft
      arrastrando = false
      anularClic = false
    },
    true,
  )

  document.addEventListener(
    'pointermove',
    (e) => {
      if (!scroller) return
      if (!(e.buttons & 1)) return terminar()
      const dx = e.clientX - inicioX
      if (!arrastrando) {
        if (Math.abs(dx) < UMBRAL || Math.abs(dx) < Math.abs(e.clientY - inicioY)) return
        arrastrando = true
        anularClic = true
        scroller.dataset.dragging = 'true'
        window.getSelection()?.removeAllRanges()
      }
      e.preventDefault()
      scroller.scrollLeft = inicioLeft - dx
    },
    { capture: true, passive: false },
  )

  document.addEventListener('pointerup', terminar, true)
  document.addEventListener('pointercancel', terminar, true)

  // Evita el "fantasma" de arrastrar imágenes o enlaces dentro del carrusel.
  document.addEventListener(
    'dragstart',
    (e) => {
      if (scroller) e.preventDefault()
    },
    true,
  )

  document.addEventListener(
    'click',
    (e) => {
      if (!anularClic) return
      anularClic = false
      e.preventDefault()
      e.stopPropagation()
    },
    true,
  )
}
