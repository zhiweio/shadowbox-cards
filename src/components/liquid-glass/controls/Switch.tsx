'use client'

// Behaviour (role, keyboard, the hidden input a form reads) comes from UI SDK's switch.
// Needs @ui-sdk/core and @ui-sdk/react.

import { Switch as SwitchControl } from '@ui-sdk/react/switch'
import { useId, useRef, useState, type PointerEvent, type ReactNode } from 'react'

import { drawTrack, scaleOptics } from './glass/draw'
import { PRESS, pressedLens, saturate, sliderOptics, stepSpring, type Spring } from './glass/physics'
import { glassTokens } from './glass/tokens'
import { useGlassCanvas } from './glass/useGlassCanvas'
import { focusRing, type Theme } from './shared'

export type SwitchProps = {
  checked?: boolean
  onChange?: (checked: boolean) => void
  label?: ReactNode
  className?: string
  description?: string
  theme?: Theme
  /** Colour of the track while on: a hex, rgb() or named colour, not a CSS variable. Defaults to the kit's blue. */
  color?: string
  size?: 'sm' | 'md' | 'lg'
  labelSide?: 'left' | 'right'
  disabled?: boolean
  /** Submits with the form around it under this name while on. */
  name?: string
  /** Pressed lens size relative to the resting knob. */
  lensScale?: number
  refraction?: number
  knobBounce?: number
}

// Design units: a 60-unit-tall track with a 51-unit frosted knob (iOS proportions).
const TRACK = { w: 137, h: 60 }
const KNOB = { w: 81, h: 51 }
const PAD = (TRACK.h - KNOB.h) / 2
const MARGIN = { x: 60, top: 50, bottom: 130 }
const heights = { sm: 22, md: 28, lg: 36 }
/** A flick: let go while the knob still moves at least `speed` px per ms (over the last `window` ms), and it goes the way it was flicked. */
const FLICK = { speed: 0.11, window: 80 }

export function Switch({
  checked,
  onChange,
  label = 'Notifications',
  className,
  description,
  theme,
  color,
  size = 'md',
  labelSide = 'right',
  disabled = false,
  name,
  lensScale = 1.55,
  refraction = 26,
  knobBounce = 0.3,
}: SwitchProps) {
  const id = useId()
  const [local, setLocal] = useState(false)
  const on = checked ?? local
  const setOn = (next: boolean) => {
    if (disabled || next === on) return
    if (checked === undefined) setLocal(next)
    onChange?.(next)
  }
  const unit = heights[size] / TRACK.h
  const w = TRACK.w * unit
  const h = TRACK.h * unit
  const travel = TRACK.w - KNOB.w - PAD * 2

  const sim = useRef({
    pos: { x: on ? 1 : 0, v: 0 } as Spring,
    press: { x: 0, v: 0 } as Spring,
    pressed: false,
    dragPos: null as number | null,
  })
  const drag = useRef<{
    id: number
    startX: number
    startY: number
    startPos: number
    threshold: number
    axis: 'x' | 'y' | null
    trail: { x: number; t: number }[]
  } | null>(null)
  const suppressClick = useRef(false)

  const { canvasRef, failed, invalidate } = useGlassCanvas({
    width: (TRACK.w + MARGIN.x * 2) * unit,
    height: (TRACK.h + MARGIN.top + MARGIN.bottom) * unit,
    unit,
    cursorLight: true,
    step(dt, reduced) {
      const s = sim.current
      const target = s.dragPos ?? (on ? 1 : 0)
      if (reduced) {
        const press = s.pressed ? 1 : 0
        if (s.pos.x === target && s.press.x === press && !s.pos.v && !s.press.v) return false
        s.pos = { x: target, v: 0 }
        s.press = { x: press, v: 0 }
        return true
      }
      // The knob swells into the clear lens while it crosses the track, then settles.
      const travelling = s.dragPos === null && Math.abs(s.pos.x - target) > 0.08
      const a = s.dragPos !== null ? stepSpring(s.pos, target, 40, 1, dt) : stepSpring(s.pos, target, 15, 1 - knobBounce, dt)
      const b = stepSpring(s.press, s.pressed || travelling ? 1 : 0, PRESS.omega, PRESS.zeta, dt)
      return a || b
    },
    draw(bg, _fg, tokens, _theme, paint = (painter, values) => void painter(bg, values)) {
      const s = sim.current
      paint(drawTrack, {
        x: MARGIN.x * unit,
        y: (MARGIN.top + TRACK.h / 2) * unit,
        length: w,
        height: h,
        fillEnd: (MARGIN.x + TRACK.w) * unit,
        track: tokens.track,
        accent: color ?? tokens.accent,
        fillOpacity: saturate(s.pos.x),
      })
      const k = (KNOB.h * lensScale) / 120
      const o = { ...scaleOptics(sliderOptics, k), refraction, cornerRadius: 999 }
      const lens = pressedLens(s.press.x, KNOB, { w: KNOB.w * lensScale, h: KNOB.h * lensScale }, 1, o)
      return {
        ...lens,
        x: MARGIN.x + PAD + KNOB.w / 2 + s.pos.x * travel,
        y: MARGIN.top + TRACK.h / 2,
        stretchX: 1,
        stretchY: 1,
        shiftX: 0,
        // The resting knob stays a white pill in both themes.
        frostCenter: '#ffffff',
        frostEdge: '#e9ebef',
      }
    },
  })

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (disabled || !e.isPrimary || e.button !== 0 || drag.current) return
    suppressClick.current = false
    e.currentTarget.setPointerCapture(e.pointerId)
    sim.current.pressed = true
    drag.current = {
      id: e.pointerId, startX: e.clientX, startY: e.clientY, startPos: on ? 1 : 0,
      threshold: e.pointerType === 'touch' ? 6 : 3, axis: null, trail: [{ x: e.clientX, t: e.timeStamp }],
    }
  }
  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id || d.axis === 'y') return
    const dx = e.clientX - d.startX
    if (!d.axis) {
      const dy = e.clientY - d.startY
      if (Math.max(Math.abs(dx), Math.abs(dy)) < d.threshold) return
      d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (d.axis === 'y') {
        sim.current.pressed = false
        return
      }
    }
    d.trail.push({ x: e.clientX, t: e.timeStamp })
    while (d.trail.length > 2 && e.timeStamp - d.trail[0].t > FLICK.window) d.trail.shift()
    sim.current.dragPos = saturate(d.startPos + dx / (travel * unit))
  }
  const endPointer = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    if (e.type === 'pointerup') onPointerMove(e)
    drag.current = null
    const position = sim.current.dragPos
    sim.current.pressed = false
    sim.current.dragPos = null
    invalidate()

    // Native clicks handle taps, labels and Space. Only drags commit here.
    suppressClick.current = e.type !== 'pointerup' || d.axis !== null
    if (e.type !== 'pointerup' || d.axis !== 'x' || position === null || position === d.startPos) return
    if (Math.abs(e.clientX - d.startX) < d.threshold) return
    const first = d.trail[0]
    const span = e.timeStamp - first.t
    const speed = span > 0 && span <= FLICK.window * 2 ? (e.clientX - first.x) / span : 0
    setOn(Math.abs(speed) >= FLICK.speed ? speed > 0 : position > 0.5)
  }

  const control = (
    <SwitchControl
      id={id}
      checked={on}
      onCheckedChange={(next, details) => {
        if (suppressClick.current && details.reason === 'press' && details.event?.detail) {
          suppressClick.current = false
          return details.cancel()
        }
        setOn(next)
      }}
      disabled={disabled}
      name={name}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onLostPointerCapture={endPointer}
      className={`relative shrink-0 cursor-pointer rounded-full disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
      style={{ width: w, height: h, touchAction: 'pan-y pinch-zoom' }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute"
        style={{
          left: -MARGIN.x * unit,
          top: -MARGIN.top * unit,
          width: (TRACK.w + MARGIN.x * 2) * unit,
          height: (TRACK.h + MARGIN.top + MARGIN.bottom) * unit,
          visibility: failed ? 'hidden' : undefined,
        }}
      />
      {/* Without WebGL2: the same track and knob in plain CSS. */}
      {failed && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-full bg-[#c6c5c9] dark:bg-[#34353b]">
          <span className="absolute inset-0 motion-safe:transition-opacity motion-safe:duration-200" style={{ background: color ?? glassTokens.light.accent, opacity: on ? 1 : 0 }} />
          <span
            className="absolute rounded-full border border-black/10 bg-white motion-safe:transition-transform motion-safe:duration-200"
            style={{ left: PAD * unit, top: PAD * unit, width: KNOB.w * unit, height: KNOB.h * unit, transform: `translateX(${on ? travel * unit : 0}px)` }}
          />
        </span>
      )}
    </SwitchControl>
  )

  if (!label) return <span data-theme={theme} className="inline-flex">{control}</span>

  return (
    <div data-theme={theme} className={`relative ${className ?? 'inline-flex items-center gap-3'} ${labelSide === 'right' ? 'flex-row-reverse' : ''}`}>
      <label
        htmlFor={id}
        onPointerDown={() => { suppressClick.current = false }}
        className={`flex flex-col select-none after:absolute after:inset-0 ${disabled ? 'cursor-not-allowed' : 'cursor-pointer active:opacity-70 motion-safe:transition-opacity'}`}
      >
        {className ? label : <span className="text-[13px] font-medium text-neutral-900 dark:text-white">{label}</span>}
        {description && <span className="text-[12px] text-neutral-500">{description}</span>}
      </label>
      {control}
    </div>
  )
}

export default Switch
