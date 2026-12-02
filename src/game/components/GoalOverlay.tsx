'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useGame } from '@/game/state/store'
import { useSite } from '@/lib/store'

/* Gol qatlamlari: "GOAL!" yozuvi, takror belgisi va stadion → portfolio o'tishi.

   O'tish: to'p kameraga uchib kelib kadrni to'ldirgan lahzada ekran qoplanadi; shu paytda
   sahna portfolio holatiga o'tkaziladi; so'ng qoplama markazdan kengayuvchi doira ("iris")
   bilan ochiladi. Skip bosilganda ham xuddi shu qoplama ishlatiladi (qisqaroq). */

type Cover = 'idle' | 'closed' | 'opening'

export function GoalOverlay() {
  const { site } = useSite()
  const phase = useGame((s) => s.phase)
  const goals = useGame((s) => s.goals)
  const [cover, setCover] = useState<Cover>('idle')
  const [prev, setPrev] = useState(phase)

  // Bosqich almashganda (render paytida) qoplamani sinxron yopamiz — kamera sakrashi ko'rinmaydi
  if (phase !== prev) {
    setPrev(phase)
    if (phase === 'portfolio' && prev !== 'loading' && cover !== 'closed') setCover('closed')
  }

  useEffect(() => {
    if (phase !== 'transition') return
    // To'p obyektivga yetib kelishi bilan ekran qoplanadi
    const id = setTimeout(() => setCover('closed'), 1080)
    return () => clearTimeout(id)
  }, [phase])

  useEffect(() => {
    if (phase !== 'portfolio' || cover !== 'closed') return
    const id = setTimeout(() => setCover('opening'), 320)
    return () => clearTimeout(id)
  }, [phase, cover])

  return (
    <>
      <AnimatePresence>
        {phase === 'goal' && (
          <motion.div
            key={`goal-${goals}`}
            className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-start overflow-hidden pt-[9svh]"
            exit={{ opacity: 0 }}
          >
            {/* Oq chaqnash */}
            <motion.div className="absolute inset-0 bg-white" initial={{ opacity: 0.85 }} animate={{ opacity: 0 }} transition={{ duration: 0.9 }} />
            <motion.p
              className="display text-glow relative text-[clamp(5.5rem,21vw,17rem)] text-chalk"
              initial={{ scale: 3.2, opacity: 0, rotate: -6 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 170, damping: 13, delay: 0.15 }}
            >
              Goal!
            </motion.p>
            <motion.p
              className="label relative mt-2 rounded-full bg-ink/70 px-5 py-2 text-uz backdrop-blur"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9 }}
            >
              #{site.player.number} {site.player.jerseyName} · {site.player.position}
            </motion.p>
          </motion.div>
        )}

        {phase === 'replay' && (
          <motion.div
            key="replay"
            className="pointer-events-none absolute inset-0 z-30"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {/* Televizion takror: hoshiyalar va belgi */}
            <div className="absolute inset-x-0 top-0 h-[8svh] bg-ink" />
            <div className="absolute inset-x-0 bottom-0 h-[8svh] bg-ink" />
            <p className="label absolute left-5 top-[10svh] flex items-center gap-2 rounded-md bg-flare px-3 py-1.5 font-medium text-white md:left-10">
              <span className="h-2 w-2 animate-pulse rounded-full bg-white" /> Replay
            </p>
            <p className="display absolute bottom-[10svh] right-5 text-4xl text-chalk md:right-10 md:text-6xl">
              #{site.player.number} {site.player.jerseyName}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Qoplama + iris: markazdagi doira kattalashadi, uning ulkan soyasi ekranni yopib turadi */}
      {cover !== 'idle' && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center overflow-hidden">
          <motion.div
            className="shrink-0 rounded-full"
            style={{ boxShadow: '0 0 0 250vmax var(--color-ink)' }}
            initial={{ width: 0, height: 0, opacity: 0 }}
            animate={
              cover === 'closed'
                ? { width: 0, height: 0, opacity: 1, transition: { duration: 0.22 } }
                : { width: '160vmax', height: '160vmax', opacity: 1, transition: { duration: 1.15, ease: [0.65, 0, 0.35, 1] } }
            }
            onAnimationComplete={() => cover === 'opening' && setCover('idle')}
          />
        </div>
      )}
    </>
  )
}
