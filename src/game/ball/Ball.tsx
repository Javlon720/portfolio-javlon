'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BallCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import { gameConfig } from '@/config/game.config'
import { rt } from '@/game/state/runtime'
import { makeBallTexture } from '@/game/textures'

/* To'p: dinamik Rapier jismi (5-o'lcham, 430 g). Og'irlik va to'qnashuvlarni Rapier,
   havo qarshiligi / Magnus / dumalashni ballSystem hisoblaydi. Bu komponent faqat chizadi. */
export function Ball() {
  const body = useRef<RapierRigidBody>(null)
  const mesh = useRef<THREE.Mesh>(null)
  const texture = useMemo(() => makeBallTexture(), [])
  const world = useMemo(() => new THREE.Vector3(), [])
  const { radius, mass, restitution, friction } = gameConfig.ball

  useEffect(() => {
    rt.bodies.ball = body.current
    return () => {
      rt.bodies.ball = null
      texture.dispose()
    }
  }, [texture])

  // Interpolyatsiyalangan (ekrandagi) joylashuv — kamera va effektlar uchun
  useFrame(() => {
    if (!mesh.current) return
    mesh.current.getWorldPosition(world)
    rt.view.ball.x = world.x
    rt.view.ball.y = world.y
    rt.view.ball.z = world.z
  })

  return (
    <RigidBody ref={body} colliders={false} position={[0.9, radius, 0]} ccd canSleep={false} linearDamping={0} angularDamping={0.05}>
      <BallCollider args={[radius]} mass={mass} restitution={restitution} friction={friction} />
      <mesh ref={mesh} castShadow>
        <sphereGeometry args={[radius, 28, 20]} />
        <meshStandardMaterial map={texture} roughness={0.42} />
      </mesh>
    </RigidBody>
  )
}
