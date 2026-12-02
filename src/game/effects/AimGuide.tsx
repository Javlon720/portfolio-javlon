'use client'

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import * as THREE from 'three'
import { gameConfig } from '@/config/game.config'
import { resolveShotType, solveShot } from '@/game/ball/shots'
import { predictBall } from '@/game/physics/ballistics'
import { rt } from '@/game/state/runtime'
import { useGame } from '@/game/state/store'

/* Nishon ko'rsatkichi:
   - yerda: to'pdan zarba yo'nalishi bo'ylab chiziq. Uzunligi Rapier raycast bilan aniqlanadi —
     nur birinchi to'siqqa (darvozabon, ustun, to'r) urilgan joyda tugaydi;
   - darvoza tekisligida: hozirgi kuch va zarba turi bilan to'p taxminan qayerdan o'tishini
     ko'rsatuvchi halqa (darvozabon harakatini hisobga olmaydi). */

const cfg = gameConfig
const exact = () => 0.5

export function AimGuide() {
  const { world, rapier } = useRapier()
  const line = useRef<THREE.Mesh>(null)
  const lineMat = useRef<THREE.MeshBasicMaterial>(null)
  const ring = useRef<THREE.Mesh>(null)
  const ringMat = useRef<THREE.MeshBasicMaterial>(null)
  const ray = useMemo(() => new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }), [rapier])
  // Chiziq geometriyasi: boshi koordinata boshida, +Z bo'ylab 1 birlik
  const lineGeo = useMemo(() => new THREE.PlaneGeometry(0.07, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), [])
  const alpha = useRef(0)

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const phase = useGame.getState().phase
    const p = rt.player
    const ball = rt.ball.p
    const reach = Math.hypot(ball.x - p.x, ball.z - p.z) < cfg.player.kickReach
    const want = phase === 'play' && reach && !rt.ball.held && !rt.shot.pending ? (rt.shot.button ? 1 : 0.35) : 0
    alpha.current = THREE.MathUtils.damp(alpha.current, want, 10, dt)
    const visible = alpha.current > 0.02
    if (line.current) line.current.visible = visible
    if (ring.current) ring.current.visible = false
    rt.aim.visible = false
    if (!visible) return

    const hx = Math.sin(p.heading)
    const hz = Math.cos(p.heading)

    // --- Raycast: yo'nalish bo'yicha birinchi to'siqgacha masofa
    ray.origin.x = ball.x + hx * 0.2
    ray.origin.y = 0.25
    ray.origin.z = ball.z + hz * 0.2
    ray.dir.x = hx
    ray.dir.y = 0
    ray.dir.z = hz
    const hit = world.castRay(ray, 30, true, undefined, undefined, undefined, rt.bodies.ball ?? undefined)
    const length = hit ? Math.max(0.5, hit.timeOfImpact) : 30
    if (line.current) {
      line.current.position.set(ball.x, 0.03, ball.z)
      line.current.rotation.y = p.heading
      line.current.scale.set(1, 1, Math.min(length, 16))
    }
    if (lineMat.current) lineMat.current.opacity = alpha.current * 0.7

    // --- Darvoza tekisligidagi taxminiy nuqta (faqat kuch to'planayotganda)
    if (rt.shot.button && hx > 0.2) {
      const launch = solveShot({ button: rt.shot.button, charge: rt.shot.charge, aimYaw: p.heading, curl: rt.input.moveX, rng: exact }, cfg.shots)
      const pred = predictBall(ball, launch.velocity, cfg.ball, cfg.physics.gravity, { toX: cfg.pitch.goalX, spin: launch.spin })
      const type = resolveShotType(rt.shot.button, rt.shot.charge, cfg.shots)
      if (pred.reached && Math.abs(pred.z) < cfg.pitch.goalHalfWidth + 3 && pred.y < cfg.pitch.goalHeight + 3) {
        const onTarget = Math.abs(pred.z) < cfg.pitch.goalHalfWidth - 0.15 && pred.y < cfg.pitch.goalHeight - 0.15
        rt.aim.visible = true
        rt.aim.x = cfg.pitch.goalX
        rt.aim.y = pred.y
        rt.aim.z = pred.z
        rt.aim.onTarget = onTarget
        if (ring.current) {
          ring.current.visible = true
          ring.current.position.set(cfg.pitch.goalX - 0.08, Math.max(0.15, pred.y), pred.z)
          const s = type === 'power' ? 1.25 : 1
          ring.current.scale.setScalar(s * (1 + 0.08 * Math.sin(performance.now() / 90)))
        }
        ringMat.current?.color.set(onTarget ? '#3fe0ff' : '#ff5a5f')
      }
    }
  })

  return (
    <>
      <mesh ref={line} geometry={lineGeo} visible={false} renderOrder={3}>
        <meshBasicMaterial ref={lineMat} color="#3fe0ff" transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={ring} rotation-y={-Math.PI / 2} visible={false} renderOrder={4}>
        <ringGeometry args={[0.2, 0.27, 40]} />
        <meshBasicMaterial ref={ringMat} transparent opacity={0.95} side={THREE.DoubleSide} depthTest={false} toneMapped={false} />
      </mesh>
    </>
  )
}
