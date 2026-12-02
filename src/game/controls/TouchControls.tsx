'use client'

import { useRef } from 'react'
import { rt } from '@/game/state/runtime'

/* Sensorli boshqaruv: chapda virtual joystik, o'ngda zarba tugmalari.
   Elementlar ekranning pastki burchaklarida — o'yinchi va darvoza ko'rinadigan markazni to'smaydi.
   Kamera: ekranning bo'sh joyida barmoq bilan sudrash (GameInput). */

function Joystick() {
  const base = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const id = useRef<number | null>(null)

  const set = (e: React.PointerEvent) => {
    if (!base.current) return
    const r = base.current.getBoundingClientRect()
    const max = r.width / 2
    let x = e.clientX - (r.left + max)
    let y = e.clientY - (r.top + max)
    const len = Math.hypot(x, y)
    if (len > max) {
      x = (x / len) * max
      y = (y / len) * max
    }
    // Analog: dastak qanchalik surilsa, shunchalik tez (yarmigacha — yurish)
    rt.input.moveX = x / max
    rt.input.moveY = -y / max
    if (knob.current) knob.current.style.transform = `translate(${x}px, ${y}px)`
  }
  const release = () => {
    id.current = null
    rt.input.moveX = rt.input.moveY = 0
    if (knob.current) knob.current.style.transform = 'translate(0px, 0px)'
  }

  return (
    <div
      ref={base}
      data-ui
      role="application"
      aria-label="Move joystick"
      className="glass pointer-events-auto relative h-32 w-32 touch-none rounded-full"
      onPointerDown={(e) => {
        id.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        set(e)
      }}
      onPointerMove={(e) => id.current === e.pointerId && set(e)}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <div ref={knob} className="absolute left-1/2 top-1/2 -ml-7 -mt-7 h-14 w-14 rounded-full bg-uz/80 shadow-[0_0_24px_var(--color-uz)]" />
    </div>
  )
}

type Action = 'shoot' | 'chip' | 'lob' | 'sprint'

function HoldButton({ action, label, className }: { action: Action; label: string; className: string }) {
  const set = (value: boolean) => (rt.input[action] = value)
  return (
    <button
      data-ui
      aria-label={label}
      className={`pointer-events-auto flex touch-none select-none items-center justify-center rounded-full font-display font-extrabold uppercase italic active:scale-95 ${className}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        set(true)
      }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label.split(' ')[0]}
    </button>
  )
}

export function TouchControls() {
  return (
    <div className="absolute inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] flex items-end justify-between px-5">
      <Joystick />
      {/* Yoy shaklida: katta SHOOT, atrofida CHIP / LOB / SPRINT */}
      <div className="relative h-40 w-44">
        <HoldButton action="shoot" label="Shoot (hold for power)" className="absolute bottom-0 right-0 h-24 w-24 bg-uz text-xl text-ink shadow-[0_0_40px_rgb(25_195_230/0.55)]" />
        <HoldButton action="chip" label="Chip shot" className="glass absolute bottom-[5.5rem] right-[4.6rem] h-14 w-14 text-xs text-chalk" />
        <HoldButton action="lob" label="Lob shot" className="glass absolute bottom-[6.6rem] right-1 h-14 w-14 text-xs text-chalk" />
        <HoldButton action="sprint" label="Sprint (hold)" className="glass absolute bottom-3 right-[6.6rem] h-14 w-14 text-[0.6rem] text-grass" />
      </div>
    </div>
  )
}
