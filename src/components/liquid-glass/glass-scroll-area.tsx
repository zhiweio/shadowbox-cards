'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from 'react'

export type GlassScrollAreaProps = {
  children?: ReactNode
  /** Classes on the outer positioning wrapper (e.g. `min-h-0 flex-1`). */
  className?: string
  /** Classes on the native scrollable viewport (e.g. `print-results`, `palette-scroll`). */
  viewportClassName?: string
  /** HTML & ARIA attributes forwarded to the scrollable viewport (`id`, `role`, `aria-label`, etc.). */
  viewportProps?: Omit<HTMLAttributes<HTMLDivElement>, 'className' | 'children'>
  /** Optional ref to the native scrollable viewport element. */
  viewportRef?: Ref<HTMLDivElement>
  /** Distance from the right edge of the wrapper to the floating glass rail, in px. Default `2`. */
  insetRight?: number
  /** Vertical inset from top and bottom of the wrapper to the rail, in px. Default `6`. */
  insetBlock?: number
}

const MIN_THUMB_PX = 32
const IDLE_DELAY_MS = 900

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (!ref) return
  if (typeof ref === 'function') ref(value)
  else (ref as { current: T | null }).current = value
}

/**
 * Native-scrolling container paired with a floating Apple Liquid Glass capsule scrollbar.
 * Keeps native momentum, touch inertia, keyboard scrolling, and `scrollIntoView` untouched
 * while replacing opaque browser scrollbar tracks with a translucent refractive pill overlay.
 */
export function GlassScrollArea({
  children,
  className = '',
  viewportClassName = '',
  viewportProps,
  viewportRef,
  insetRight = 2,
  insetBlock = 6,
}: GlassScrollAreaProps) {
  const internalViewportRef = useRef<HTMLDivElement>(null)
  const railRef = useRef<HTMLDivElement>(null)
  const thumbRef = useRef<HTMLDivElement>(null)
  const idleTimerRef = useRef<number>(0)
  const rafRef = useRef<number>(0)
  const dragRef = useRef<{
    pointerId: number
    startY: number
    startScrollTop: number
    maxScroll: number
    maxTravel: number
  } | null>(null)

  const setViewportNode = useCallback(
    (node: HTMLDivElement | null) => {
      internalViewportRef.current = node
      assignRef(viewportRef, node)
    },
    [viewportRef],
  )

  const sync = useCallback(() => {
    const viewport = internalViewportRef.current
    const rail = railRef.current
    const thumb = thumbRef.current
    if (!viewport || !rail || !thumb) return

    const clientHeight = viewport.clientHeight
    const scrollHeight = viewport.scrollHeight
    const overflow = scrollHeight > clientHeight + 1

    rail.dataset.overflow = overflow ? 'true' : 'false'
    if (!overflow) return

    const railHeight = rail.clientHeight || Math.max(0, clientHeight - insetBlock * 2)
    if (railHeight <= 0) return

    const maxScroll = Math.max(1, scrollHeight - clientHeight)
    const rawScrollTop = viewport.scrollTop
    const baseHeight = Math.max(MIN_THUMB_PX, Math.min(railHeight, (clientHeight / scrollHeight) * railHeight))

    // Rubber-band compression during iOS/macOS overscroll.
    const overscroll = rawScrollTop < 0 ? -rawScrollTop : rawScrollTop > maxScroll ? rawScrollTop - maxScroll : 0
    const compressedHeight =
      overscroll > 0 ? Math.max(MIN_THUMB_PX * 0.65, baseHeight - overscroll * 0.45) : baseHeight

    const maxTravel = Math.max(0, railHeight - compressedHeight)
    const clampedScroll = Math.max(0, Math.min(maxScroll, rawScrollTop))
    const thumbY =
      rawScrollTop < 0 ? 0 : rawScrollTop > maxScroll ? maxTravel : (clampedScroll / maxScroll) * maxTravel

    thumb.style.height = `${compressedHeight.toFixed(1)}px`
    thumb.style.transform = `translate3d(0, ${thumbY.toFixed(1)}px, 0)`
  }, [insetBlock])

  const scheduleSync = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(sync)
  }, [sync])

  useLayoutEffect(() => {
    sync()
  }, [sync, children])

  useEffect(() => {
    const viewport = internalViewportRef.current
    const rail = railRef.current
    if (!viewport || !rail) return

    const onScroll = () => {
      sync()
      rail.dataset.scrolling = 'true'
      window.clearTimeout(idleTimerRef.current)
      idleTimerRef.current = window.setTimeout(() => {
        if (railRef.current) railRef.current.dataset.scrolling = 'false'
      }, IDLE_DELAY_MS)
    }

    const ro = new ResizeObserver(scheduleSync)
    ro.observe(viewport)
    ro.observe(rail)

    const mo = new MutationObserver(scheduleSync)
    mo.observe(viewport, { childList: true, subtree: true, attributes: false })

    viewport.addEventListener('scroll', onScroll, { passive: true })
    // Catch lazy image loads or font layout shifts inside lists.
    const lateRaf = requestAnimationFrame(sync)

    return () => {
      cancelAnimationFrame(lateRaf)
      cancelAnimationFrame(rafRef.current)
      window.clearTimeout(idleTimerRef.current)
      ro.disconnect()
      mo.disconnect()
      viewport.removeEventListener('scroll', onScroll)
    }
  }, [sync, scheduleSync])

  const onThumbPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return
    const viewport = internalViewportRef.current
    const rail = railRef.current
    const thumb = thumbRef.current
    if (!viewport || !rail || !thumb) return

    event.preventDefault()
    event.stopPropagation()

    const maxScroll = Math.max(1, viewport.scrollHeight - viewport.clientHeight)
    const maxTravel = Math.max(1, rail.clientHeight - thumb.offsetHeight)

    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startScrollTop: viewport.scrollTop,
      maxScroll,
      maxTravel,
    }
    rail.dataset.dragging = 'true'
    thumb.setPointerCapture(event.pointerId)
  }

  const onThumbPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    const viewport = internalViewportRef.current
    if (!drag || !viewport || event.pointerId !== drag.pointerId) return
    const deltaY = event.clientY - drag.startY
    viewport.scrollTop = drag.startScrollTop + (deltaY / drag.maxTravel) * drag.maxScroll
  }

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || event.pointerId !== drag.pointerId) return
    dragRef.current = null
    if (railRef.current) railRef.current.dataset.dragging = 'false'
    if (thumbRef.current?.hasPointerCapture(event.pointerId)) {
      thumbRef.current.releasePointerCapture(event.pointerId)
    }
  }

  const onRailPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return
    const viewport = internalViewportRef.current
    const rail = railRef.current
    const thumb = thumbRef.current
    if (!viewport || !rail || !thumb || event.target === thumb) return

    event.preventDefault()
    const rect = rail.getBoundingClientRect()
    const thumbHeight = thumb.offsetHeight
    const maxTravel = Math.max(1, rect.height - thumbHeight)
    const targetY = Math.max(0, Math.min(maxTravel, event.clientY - rect.top - thumbHeight / 2))
    const maxScroll = Math.max(0, viewport.scrollHeight - viewport.clientHeight)
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

    viewport.scrollTo({
      top: (targetY / maxTravel) * maxScroll,
      behavior: reduced ? 'auto' : 'smooth',
    })
  }

  return (
    <div className={`glass-scroll-area relative flex min-h-0 flex-col ${className}`}>
      <div
        ref={setViewportNode}
        {...viewportProps}
        className={`glass-scroll-viewport no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain ${viewportClassName}`}
      >
        {children}
      </div>
      <div
        ref={railRef}
        aria-hidden="true"
        data-overflow="false"
        data-scrolling="false"
        data-dragging="false"
        onPointerDown={onRailPointerDown}
        style={{ right: insetRight, top: insetBlock, bottom: insetBlock }}
        className="glass-scroll-rail"
      >
        <div
          ref={thumbRef}
          onPointerDown={onThumbPointerDown}
          onPointerMove={onThumbPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="glass-scroll-thumb"
        />
      </div>
    </div>
  )
}

export default GlassScrollArea
