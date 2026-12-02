'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { gameConfig } from '@/config/game.config'
import { rt } from '@/game/state/runtime'
import { lightsLevel, stage } from '@/game/state/stage'
import { useGame, type Quality } from '@/game/state/store'
import { makeBeamTexture } from '@/game/textures'

/* Dinamik yoritish:
   - asosiy soya chirog'i o'yinchiga ergashadi (kichik, aniq soya xaritasi);
   - o'yinchiga yo'naltirilgan kontur chirog'i;
   - darvoza maydonchasi ustidagi projektor;
   - kirish va gol nishonlanishida maydon bo'ylab suzuvchi ikkita projektor (nur konuslari bilan). */

const SWEEPS = [
  { from: new THREE.Vector3(-40, 24, -44), phase: 0 },
  { from: new THREE.Vector3(40, 24, 44), phase: 2.1 },
]

export function Lights({ quality }: { quality: Quality }) {
  const key = useRef<THREE.DirectionalLight>(null)
  const rim = useRef<THREE.SpotLight>(null)
  const goal = useRef<THREE.SpotLight>(null)
  const sweepLights = useRef<(THREE.SpotLight | null)[]>([])
  const sweepCones = useRef<(THREE.Mesh | null)[]>([])
  const targets = useMemo(() => ({ key: new THREE.Object3D(), rim: new THREE.Object3D(), goal: new THREE.Object3D(), sweep: SWEEPS.map(() => new THREE.Object3D()) }), [])
  const beam = useMemo(() => makeBeamTexture(), [])
  const scratch = useMemo(() => ({ dir: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }), [])
  const high = quality === 'high'
  const shadowSize = gameConfig.quality.shadowMap[quality]
  const { goalX } = gameConfig.pitch

  useEffect(() => {
    if (key.current) key.current.target = targets.key
    if (rim.current) rim.current.target = targets.rim
    if (goal.current) goal.current.target = targets.goal
    sweepLights.current.forEach((l, i) => l && (l.target = targets.sweep[i]))
    targets.goal.position.set(goalX - 6, 0, 0)
    targets.goal.updateMatrixWorld()
    return () => beam.dispose()
  }, [targets, beam, goalX, high])

  useFrame(({ clock }) => {
    const p = rt.view.player
    const power = lightsLevel()
    const phase = useGame.getState().phase
    const mood = rt.fx.mood
    const t = clock.elapsedTime

    if (key.current) {
      key.current.intensity = power * (1.5 - 0.3 * mood)
      key.current.position.set(p.x - 9, 18, p.z + 7)
      targets.key.position.set(p.x, 0, p.z)
      targets.key.updateMatrixWorld()
    }
    if (rim.current) {
      // O'yinchini fondan ajratuvchi sovuq kontur nuri (portfolio rejimida kuchliroq)
      rim.current.intensity = power * (140 + 160 * mood + 200 * rt.fx.cheer)
      rim.current.position.set(p.x + 7, 9, p.z - 8)
      targets.rim.position.set(p.x, 1.1, p.z)
      targets.rim.updateMatrixWorld()
    }
    if (goal.current) goal.current.intensity = power * (1 - mood) * (520 + 380 * rt.fx.cheer)

    // Suzuvchi projektorlar: kirishda maydonni "qidiradi", golda o'yinchi atrofida aylanadi
    const show = Math.max(rt.fx.cheer, phase === 'intro' || phase === 'walk' ? power * (1 - stage.reveal * 0.6) : 0)
    SWEEPS.forEach((s, i) => {
      const light = sweepLights.current[i]
      const cone = sweepCones.current[i]
      const target = targets.sweep[i]
      const a = t * 0.9 + s.phase
      const r = rt.fx.cheer > 0.2 ? 6 : 22
      target.position.set(p.x + Math.cos(a) * r, 0, p.z + Math.sin(a * 1.3) * r * 0.7)
      target.updateMatrixWorld()
      if (light) light.intensity = show * 2600
      if (cone) {
        cone.visible = show > 0.02
        if (cone.visible) {
          // Konus: uchi projektorda, asosi maydondagi nishon atrofida
          scratch.dir.subVectors(s.from, target.position)
          const len = scratch.dir.length()
          cone.position.copy(s.from).add(target.position).multiplyScalar(0.5)
          cone.quaternion.setFromUnitVectors(scratch.up, scratch.dir.normalize())
          cone.scale.set(1, len, 1)
          ;(cone.material as THREE.MeshBasicMaterial).opacity = show * 0.11
        }
      }
    })
  })

  return (
    <>
      <directionalLight
        ref={key}
        castShadow
        color="#eaf2ff"
        intensity={0}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-near={1}
        shadow-camera-far={45}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <primitive object={targets.key} />
      <spotLight ref={rim} color="#7fdcff" intensity={0} angle={0.35} penumbra={0.8} distance={30} decay={1.6} />
      <primitive object={targets.rim} />
      {high && (
        <>
          <spotLight ref={goal} position={[goalX - 2, 22, 0]} color="#fff3dc" intensity={0} angle={0.5} penumbra={0.9} distance={60} decay={1.5} />
          <primitive object={targets.goal} />
          {SWEEPS.map((s, i) => (
            <group key={i}>
              <spotLight
                ref={(el) => void (sweepLights.current[i] = el)}
                position={s.from}
                color={i ? '#8ff0ff' : '#ffffff'}
                intensity={0}
                angle={0.11}
                penumbra={0.6}
                distance={110}
                decay={1.4}
              />
              <primitive object={targets.sweep[i]} />
              <mesh ref={(el) => void (sweepCones.current[i] = el)} visible={false}>
                <coneGeometry args={[4.2, 1, 24, 1, true]} />
                <meshBasicMaterial
                  map={beam}
                  color={i ? '#8ff0ff' : '#dfeaff'}
                  transparent
                  opacity={0}
                  side={THREE.DoubleSide}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  fog={false}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))}
        </>
      )}
    </>
  )
}
