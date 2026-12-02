'use client'

import { CuboidCollider, CylinderCollider, RigidBody, type IntersectionEnterHandler, type IntersectionExitHandler } from '@react-three/rapier'
import type { ColliderSpec } from './world'

/* world.ts dagi ta'riflarni Rapier kollayderlariga aylantiradi (testlardagi dunyo bilan bir xil). */

interface Props {
  specs: ColliderSpec[]
  onSensorEnter?: IntersectionEnterHandler
  onSensorExit?: IntersectionExitHandler
}

export function SpecColliders({ specs, onSensorEnter, onSensorExit }: Props) {
  return (
    <RigidBody type="fixed" colliders={false}>
      {specs.map((spec) => {
        const common = {
          position: spec.position,
          rotation: spec.rotation,
          restitution: spec.restitution,
          friction: spec.friction,
          sensor: spec.sensor,
          onIntersectionEnter: spec.sensor ? onSensorEnter : undefined,
          onIntersectionExit: spec.sensor ? onSensorExit : undefined,
        }
        return spec.shape === 'box' ? (
          <CuboidCollider key={spec.id} args={spec.size as [number, number, number]} {...common} />
        ) : (
          <CylinderCollider key={spec.id} args={spec.size as [number, number]} {...common} />
        )
      })}
    </RigidBody>
  )
}
