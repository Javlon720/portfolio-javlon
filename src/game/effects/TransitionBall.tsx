'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import * as THREE from 'three'
import { gameConfig } from '@/config/game.config'
import { rt } from '@/game/state/runtime'
import { useGame } from '@/game/state/store'
import { makeBallTexture } from '@/game/textures'

/* Stadion → portfolio o'tishi: to'p to'rdan chiqib, yoy bo'ylab to'g'ri kameraga uchadi va
   butun kadrni qoplaydi. Shu lahzada DOM qatlami (TransitionOverlay) ekranni yopadi va
   portfolio "iris" bilan ochiladi. Harakat GSAP bilan boshqariladi. */
export function TransitionBall() {
  const mesh = useRef<THREE.Mesh>(null)
  const { camera } = useThree()
  const texture = useMemo(() => makeBallTexture(), [])
  const state = useMemo(() => ({ k: 0, active: false, from: new THREE.Vector3(), to: new THREE.Vector3(), dir: new THREE.Vector3() }), [])
  const phase = useGame((s) => s.phase)

  useEffect(() => {
    if (phase !== 'transition') {
      state.active = false
      return
    }
    state.from.set(rt.view.ball.x, rt.view.ball.y, rt.view.ball.z)
    state.k = 0
    state.active = true
    const tween = gsap.to(state, { k: 1, duration: gameConfig.match.transitionSeconds * 0.72, delay: 0.15, ease: 'power2.in' })
    return () => {
      tween.kill()
    }
  }, [phase, state])

  useEffect(() => () => texture.dispose(), [texture])

  useFrame(() => {
    if (!mesh.current) return
    mesh.current.visible = state.active && state.k > 0
    if (!mesh.current.visible) return
    // Nishon: obyektiv oldida (kamera har kadrda biroz siljishi mumkin, shuning uchun qayta hisoblanadi)
    camera.getWorldDirection(state.dir)
    state.to.copy(camera.position).addScaledVector(state.dir, 0.42)
    mesh.current.position.lerpVectors(state.from, state.to, state.k)
    mesh.current.position.y += Math.sin(Math.PI * state.k) * 1.6
    mesh.current.scale.setScalar(1 + state.k * 1.6)
    mesh.current.rotation.x = state.k * 9
    mesh.current.rotation.z = state.k * 4
  })

  return (
    <mesh ref={mesh} visible={false} renderOrder={10}>
      <sphereGeometry args={[gameConfig.ball.radius, 32, 24]} />
      <meshStandardMaterial map={texture} roughness={0.42} emissive="#ffffff" emissiveIntensity={0.06} />
    </mesh>
  )
}
