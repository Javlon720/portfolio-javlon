'use client'

import { Suspense, lazy, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RigidBody, type RapierRigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import type { SiteConfig } from '@/types/portfolio'
import { rt } from '@/game/state/runtime'
import { stage } from '@/game/state/stage'
import { useGame } from '@/game/state/store'
import { Footballer } from './Footballer'

// .glb avatar faqat sozlamada berilgandagina yuklanadi (GLTF yuklovchi alohida chunk)
const ModelAvatar = lazy(() => import('./ModelAvatar'))

/* O'yinchi: kinematik fizika jismi (joylashuvni playerSystem belgilaydi, wrapper kadrlar
   orasida interpolyatsiya qiladi) + avatar. Avatar tizimi almashtiriladigan:
   protsedura futbolchi (yuz rasmi bilan) yoki tayyor .glb model. */
export function Player({ site }: { site: SiteConfig }) {
  const body = useRef<RapierRigidBody>(null)
  const inner = useRef<THREE.Group>(null)
  const world = useMemo(() => new THREE.Vector3(), [])
  const anim = rt.anim

  useEffect(() => {
    rt.bodies.player = body.current
    return () => {
      rt.bodies.player = null
    }
  }, [])

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const phase = useGame.getState().phase
    const idle = phase === 'portfolio'

    // Animatsiya simulyatsiya holatidan o'qiydi (fizika animatsiyaga bog'liq emas)
    if (phase !== 'replay') {
      anim.speed = rt.player.speed
      anim.phase = rt.player.stride
    }
    anim.trap = THREE.MathUtils.damp(anim.trap, idle ? 1 : 0, 8, dt)
    if (idle) {
      // Portfolio pozasi: o'ng oyoq to'p ustida (IK), bosh kursorga qaraydi
      anim.footTarget.x = 0.1
      anim.footTarget.y = 0.3
      anim.footTarget.z = 0.24
      anim.footWeight = anim.trap
      anim.lookX = stage.pointer.x
      anim.lookY = stage.pointer.y
    } else {
      // Ko'zi to'pda
      const dx = rt.view.ball.x - rt.view.player.x
      const dz = rt.view.ball.z - rt.view.player.z
      const side = dx * Math.cos(rt.player.heading) - dz * Math.sin(rt.player.heading)
      anim.lookX = THREE.MathUtils.clamp(side * 0.5, -1, 1) * (1 - anim.celebrate)
      anim.lookY = rt.player.hasBall ? -0.6 : 0
    }

    if (inner.current) {
      inner.current.rotation.y = idle ? Math.sin(clock.elapsedTime * 0.35) * 0.07 + stage.pointer.x * 0.12 : 0
      inner.current.getWorldPosition(world)
      rt.view.player.x = world.x
      rt.view.player.y = world.y
      rt.view.player.z = world.z
    }
  })

  return (
    <RigidBody ref={body} type="kinematicPosition" colliders={false}>
      <group ref={inner}>
        {site.avatar.modelUrl ? (
          <Suspense fallback={null}>
            <ModelAvatar url={site.avatar.modelUrl} clips={site.avatar.modelClips} anim={anim} />
          </Suspense>
        ) : (
          <Footballer site={site} anim={anim} reveal captain />
        )}
      </group>
    </RigidBody>
  )
}
