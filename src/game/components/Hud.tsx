'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronsRight, SkipForward } from 'lucide-react'
import { gameConfig } from '@/config/game.config'
import { AudioControls } from '@/components/ui/AudioControls'
import { TouchControls } from '@/game/controls/TouchControls'
import { rt } from '@/game/state/runtime'
import { finishIntro } from '@/game/state/stage'
import { useGame } from '@/game/state/store'
import { useSite } from '@/lib/store'

/* O'yin interfeysi:
   - kirish: kino kadri (qora hoshiyalar), titr va "Skip intro";
   - o'yin: vazifa, hisob, zarba kuchi o'lchagichi, boshqaruv yo'riqnomasi yoki sensorli tugmalar;
   - har doim: ovoz sozlamalari va "Skip to portfolio" (o'ynashni istamaganlar uchun). */

const SHOT_LABELS = { ground: 'Ground shot', power: 'Power shot', chip: 'Chip', lob: 'Lob' } as const

function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-7 min-w-7 items-center justify-center rounded-md border border-white/25 bg-white/10 px-1.5 font-mono text-[0.65rem] text-chalk">
      {children}
    </kbd>
  )
}

/** Zarba kuchi o'lchagichi — React state'siz, har kadrda to'g'ridan-to'g'ri DOM'ga yoziladi */
function ShotMeter() {
  const bar = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let raf = 0
    let shown = ''
    const loop = () => {
      if (bar.current) bar.current.style.transform = `scaleX(${rt.shot.charge})`
      const text = rt.shot.type ? SHOT_LABELS[rt.shot.type] : 'Shot power'
      if (label.current && text !== shown) {
        label.current.textContent = shown = text
        label.current.style.color = rt.shot.type ? 'var(--color-uz)' : ''
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div className="absolute bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-1/2 w-52 -translate-x-1/2 md:bottom-9 md:w-72">
      <p className="label mb-2 text-center text-[0.58rem] text-mute">
        <span ref={label}>Shot power</span>
      </p>
      <div className="relative h-2 rounded-full bg-white/10">
        <div className="h-full overflow-hidden rounded-full">
          <div ref={bar} className="h-full origin-left scale-x-0 bg-gradient-to-r from-uz via-grass to-flare" />
        </div>
        {/* Shu belgidan keyin Space — kuchli zarba */}
        <span className="absolute -top-1 h-4 w-px bg-white/60" style={{ left: `${gameConfig.shots.powerThreshold * 100}%` }} />
      </div>
    </div>
  )
}

export function Hud() {
  const { site } = useSite()
  const phase = useGame((s) => s.phase)
  const toast = useGame((s) => s.toast)
  const goals = useGame((s) => s.goals)
  const attempts = useGame((s) => s.attempts)
  const setPhase = useGame((s) => s.setPhase)
  const [touch, setTouch] = useState(false)

  useEffect(() => setTouch(window.matchMedia('(pointer: coarse)').matches), [])

  const intro = phase === 'intro' || phase === 'walk'
  const playing = phase === 'play'
  const inMatch = intro || playing || phase === 'goal' || phase === 'replay' || phase === 'transition'

  const skipIntro = () => {
    finishIntro()
    setPhase('play')
  }
  const skipAll = () => {
    finishIntro()
    setPhase('portfolio')
  }

  return (
    <AnimatePresence>
      {inMatch && (
        <motion.div
          key="hud"
          className="pointer-events-none absolute inset-0 z-20 select-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
        >
          {/* Kino kadri: kirish paytida qora hoshiyalar */}
          {['top-0 origin-top', 'bottom-0 origin-bottom'].map((pos) => (
            <motion.div
              key={pos}
              className={`absolute inset-x-0 h-[11svh] bg-ink ${pos}`}
              initial={false}
              animate={{ scaleY: intro ? 1 : 0 }}
              transition={{ duration: 0.8, ease: [0.76, 0, 0.24, 1] }}
            />
          ))}

          {/* Kirish titri */}
          <AnimatePresence>
            {intro && (
              <motion.div
                key="title"
                className="absolute bottom-[15svh] left-5 md:left-10"
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0, transition: { duration: 0.9, delay: 0.6 } }}
                exit={{ opacity: 0, x: -30, transition: { duration: 0.35 } }}
              >
                <p className="label text-uz">Matchday · {site.player.location}</p>
                <p className="display mt-2 text-[clamp(3rem,9vw,7rem)] text-chalk">
                  <span className="text-outline">#</span>
                  {site.player.number} {site.player.jerseyName}
                </p>
                <p className="label mt-2 text-chalk/80">{site.player.position}</p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Yuqori qator */}
          <div className="relative flex items-start justify-between gap-3 p-4 md:p-8">
            <AnimatePresence>
              {playing && (
                <motion.div
                  key="objective"
                  className="glass rounded-2xl px-4 py-3"
                  initial={{ opacity: 0, y: -16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                >
                  <p className="label flex flex-wrap items-center gap-x-3 text-[0.6rem] text-uz">
                    <span className="max-md:hidden">
                      #{site.player.number} · {site.player.jerseyName}
                    </span>
                    <span className="whitespace-nowrap text-mute">
                      Goals {goals} · Shots {attempts}
                    </span>
                  </p>
                  <p className="display mt-1 whitespace-nowrap text-2xl md:text-3xl">Score a goal</p>
                  <p className="mt-1 max-w-[17rem] text-xs text-mute max-md:hidden">
                    Pick a corner, chip the keeper when he rushes out, or round him. A goal opens the portfolio.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
            <span />
            <div className="flex shrink-0 gap-2" data-ui>
              <AudioControls />
              {intro && (
                <button
                  onClick={skipIntro}
                  className="label glass pointer-events-auto flex h-11 items-center gap-2 rounded-full px-4 text-chalk hover:border-uz hover:text-uz md:px-5"
                >
                  Skip intro <SkipForward size={13} />
                </button>
              )}
              <button
                onClick={skipAll}
                className="label glass pointer-events-auto flex h-11 items-center gap-2 rounded-full px-4 text-chalk hover:border-uz hover:text-uz md:px-5"
              >
                <span className="max-md:hidden">Skip to</span> portfolio <ChevronsRight size={14} />
              </button>
            </div>
          </div>

          {/* Xabar: "Saved!" / "Wide!" */}
          <AnimatePresence>
            {toast && playing && (
              <motion.p
                key={toast}
                role="status"
                className="display absolute inset-x-0 top-[28%] text-center text-5xl text-chalk drop-shadow-[0_0_30px_rgb(0_0_0/0.8)] md:text-7xl"
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, y: -20 }}
              >
                {toast}
              </motion.p>
            )}
          </AnimatePresence>

          {playing && (
            <>
              <ShotMeter />
              {touch ? (
                <TouchControls />
              ) : (
                <ul className="glass absolute bottom-8 left-8 space-y-2 rounded-2xl px-4 py-3 text-xs text-mute">
                  <li className="flex items-center gap-2">
                    <span className="flex gap-1">
                      <Key>W</Key>
                      <Key>A</Key>
                      <Key>S</Key>
                      <Key>D</Key>
                    </span>
                    Move
                    <Key>Shift</Key> Sprint
                  </li>
                  <li className="flex items-center gap-2">
                    <Key>Space</Key> Shoot — hold to charge, past the mark = power shot
                  </li>
                  <li className="flex items-center gap-2">
                    <Key>E</Key> Chip
                    <Key>Q</Key> Lob
                    <span className="text-mute/70">· hold A / D while shooting to curl</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Key>Drag</Key> Camera
                  </li>
                </ul>
              )}
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
