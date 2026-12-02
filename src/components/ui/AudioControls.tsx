'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Volume2, VolumeX } from 'lucide-react'
import { audio } from '@/game/audio/AudioManager'
import { useAudioSettings } from '@/game/audio/settings'

/* Ovoz boshqaruvi: yoqish/o'chirish va uchta balandlik (umumiy, musiqa, stadion).
   Sozlamalar brauzerda saqlanadi. */

const SLIDERS = [
  { key: 'master', label: 'Master' },
  { key: 'music', label: 'Music' },
  { key: 'stadium', label: 'Stadium' },
] as const

export function AudioControls({ align = 'right' }: { align?: 'left' | 'right' }) {
  const settings = useAudioSettings()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  // Tashqariga bosilganda yoki Escape'da yopiladi
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [open])

  return (
    <div ref={root} className="pointer-events-auto relative" data-ui>
      <button
        onClick={() => {
          audio.unlock()
          setOpen((v) => !v)
        }}
        aria-label="Sound settings"
        aria-expanded={open}
        className="glass flex h-11 w-11 items-center justify-center rounded-full text-chalk transition-colors hover:border-uz hover:text-uz"
      >
        {settings.enabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Sound settings"
            className={`absolute top-14 z-50 w-60 rounded-2xl border border-line bg-night/95 p-4 shadow-2xl backdrop-blur-xl ${align === 'right' ? 'right-0' : 'left-0'}`}
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.18 }}
          >
            <label className="flex cursor-pointer items-center justify-between">
              <span className="label text-[0.62rem] text-chalk">Sound</span>
              <input
                type="checkbox"
                className="peer sr-only"
                checked={settings.enabled}
                onChange={(e) => settings.set({ enabled: e.target.checked })}
              />
              <span className="relative h-6 w-11 rounded-full bg-white/15 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-chalk after:transition-transform peer-checked:bg-uz peer-checked:after:translate-x-5 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-uz" />
            </label>

            <div className={`mt-4 space-y-3 transition-opacity ${settings.enabled ? '' : 'opacity-40'}`}>
              {SLIDERS.map(({ key, label }) => (
                <label key={key} className="block">
                  <span className="label flex justify-between text-[0.56rem] text-mute">
                    {label}
                    <span className="tabular-nums">{Math.round(settings[key] * 100)}</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={settings[key]}
                    disabled={!settings.enabled}
                    onChange={(e) => settings.set({ [key]: Number(e.target.value) })}
                    className="mt-1 w-full accent-[var(--color-uz)]"
                    aria-label={`${label} volume`}
                  />
                </label>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
