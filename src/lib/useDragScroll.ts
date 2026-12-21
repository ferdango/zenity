import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Estado de un carrusel horizontal para mostrar flechas: si hay más contenido
 * a cada lado y `scrollPage` para moverlo. El arrastre con mouse lo da
 * `installMouseDragScroll` para todos los carruseles.
 */
export function useDragScroll<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  const update = useCallback(() => {
    const el = ref.current
    if (!el) return
    setCanPrev(el.scrollLeft > 2)
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 2)
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    ro?.observe(el)

    return () => {
      el.removeEventListener('scroll', update)
      ro?.disconnect()
    }
  }, [update])

  const scrollPage = useCallback((dir: 1 | -1) => {
    const el = ref.current
    if (!el) return
    el.scrollBy({ left: dir * Math.max(160, el.clientWidth * 0.8), behavior: 'smooth' })
  }, [])

  return { ref, canPrev, canNext, scrollPage }
}
