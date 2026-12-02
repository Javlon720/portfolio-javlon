'use client'

import { useEffect } from 'react'
import { gameConfig } from '@/config/game.config'
import { Ball } from '@/game/ball/Ball'
import { AimGuide } from '@/game/effects/AimGuide'
import { Celebration } from '@/game/effects/Celebration'
import { Lights } from '@/game/effects/Lights'
import { TransitionBall } from '@/game/effects/TransitionBall'
import { Goalkeeper } from '@/game/goalkeeper/Goalkeeper'
import { SpecColliders } from '@/game/physics/SpecColliders'
import { TimeScale } from '@/game/physics/TimeScale'
import { pitchColliders } from '@/game/physics/world'
import { Player } from '@/game/player/Player'
import { Goal } from '@/game/stadium/Goal'
import { READY_EVENT } from '@/game/state/stage'
import type { Quality } from '@/game/state/store'
import type { SiteConfig } from '@/types/portfolio'
import { MatchDirector } from './MatchDirector'

const PITCH = pitchColliders(gameConfig)

/* Fizika dunyosi ichidagi hamma narsa. Bu komponent faqat yig'adi: mantiq — MatchDirector
   va tizimlarda (player / ball / goalkeeper), ko'rinish — alohida komponentlarda. */
export function GameWorld({ site, quality }: { site: SiteConfig; quality: Quality }) {
  useEffect(() => {
    // Rapier (WASM) yuklanib, birinchi kadr chizilgach yuklovchi ekran yopiladi
    const id = requestAnimationFrame(() => window.dispatchEvent(new Event(READY_EVENT)))
    return () => cancelAnimationFrame(id)
  }, [])

  return (
    <>
      <TimeScale />
      <MatchDirector />
      <SpecColliders specs={PITCH} />
      <Goal side={1} solid />
      <Goal side={-1} solid={false} />
      <Ball />
      <Player site={site} />
      <Goalkeeper site={site} />
      <Lights quality={quality} />
      <AimGuide />
      <Celebration />
      <TransitionBall />
    </>
  )
}
