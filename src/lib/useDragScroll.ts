import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Carrusel horizontal que también se mueve con el mouse.
 * - Con el dedo o el trackpad funciona el desplazamiento nativo.
 * - Con el mouse se puede arrastrar (y no se dispara un clic al soltar).
 * - Expone si hay más contenido a cada lado y `scrollPage` para las flechas.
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

    let startX = 0
    let startLeft = 0
    let dragging = false
    let moved = false

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      dragging = true
      moved = false
      startX = e.clientX
      startLeft = el.scrollLeft
    }
    const onMove = (e: PointerEvent) => {
      if (!dragging) return
      const dx = e.clientX - startX
      if (!moved && Math.abs(dx) < 4) return
      if (!moved) {
        moved = true
        el.setPointerCapture?.(e.pointerId)
        el.dataset.dragging = 'true'
      }
      el.scrollLeft = startLeft - dx
    }
    const onUp = (e: PointerEvent) => {
      if (!dragging) return
      dragging = false
      if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId)
      delete el.dataset.dragging
    }
    const onClick = (e: MouseEvent) => {
      if (moved) {
        e.preventDefault()
        e.stopPropagation()
        moved = false
      }
    }

    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
    el.addEventListener('click', onClick, true)
    return () => {
      el.removeEventListener('scroll', update)
      ro?.disconnect()
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('click', onClick, true)
    }
  }, [update])

  const scrollPage = useCallback((dir: 1 | -1) => {
    const el = ref.current
    if (!el) return
    el.scrollBy({ left: dir * Math.max(160, el.clientWidth * 0.8), behavior: 'smooth' })
  }, [])

  return { ref, canPrev, canNext, scrollPage }
}
