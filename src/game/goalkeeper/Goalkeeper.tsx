'use client'

import { useEffect, useMemo, useRef } from 'react'
import { BallCollider, CuboidCollider, RigidBody, type RapierCollider, type RapierRigidBody } from '@react-three/rapier'
import type { SiteConfig } from '@/types/portfolio'
import { Footballer } from '@/game/player/Footballer'
import { rt } from '@/game/state/runtime'
import { KEEPER_BODY_RADIUS, KEEPER_COM, KEEPER_HAND_RADIUS } from './ai'

/* Darvozabon: kinematik fizika jismi. Jism markazi — og'irlik markazi, shuning uchun yonga
   sakraganda butun tana (va kollayderlar) shu nuqta atrofida og'adi. Qarorlarni AI (ai.ts),
   joylashuvni keeperSystem belgilaydi; bu komponent faqat jism va ko'rinishni yaratadi. */
export function Goalkeeper({ site }: { site: SiteConfig }) {
  const body = useRef<RapierRigidBody>(null)
  const hands = useRef<RapierCollider>(null)

  // Boshqa forma, rasm yo'q
  const keeperSite = useMemo<SiteConfig>(
    () => ({
      ...site,
      player: { ...site.player, jerseyName: 'KEEPER', number: 1 },
      avatar: { ...site.avatar, photo: null, modelUrl: null, skinTone: '#b98a63', hairColor: '#2a1c12', hairStyle: 'fade' },
      kit: { shirt: '#f2c230', accent: '#141a22', trim: '#141a22', detail: '#f2c230', shorts: '#141a22', socks: '#f2c230', boots: '#f4f6f9' },
    }),
    [site],
  )

  useEffect(() => {
    rt.bodies.keeper = body.current
    rt.bodies.keeperHands = hands.current
    return () => {
      rt.bodies.keeper = null
      rt.bodies.keeperHands = null
    }
  }, [])

  return (
    <RigidBody
      ref={body}
      type="kinematicPosition"
      colliders={false}
      position={[rt.keeper.x, KEEPER_COM, rt.keeper.z]}
      rotation={[0, -Math.PI / 2, 0]}
    >
      {/* Tana: lokal o'qlarda X — yon, Y — bo'y, Z — old */}
      <CuboidCollider args={[KEEPER_BODY_RADIUS + 0.1, 0.9, KEEPER_BODY_RADIUS - 0.06]} restitution={0.25} friction={0.6} />
      {/* Qo'llar: joyi keeperSystem tomonidan har qadamda yangilanadi */}
      <BallCollider ref={hands} args={[KEEPER_HAND_RADIUS]} position={[0, 0.3, 0.42]} restitution={0.2} friction={0.8} />
      <group position-y={-KEEPER_COM}>
        <Footballer site={keeperSite} anim={rt.keeperAnim} gloves="#f4f6f9" />
      </group>
    </RigidBody>
  )
}
