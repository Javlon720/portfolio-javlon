'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { IntersectionEnterHandler, IntersectionExitHandler } from '@react-three/rapier'
import * as THREE from 'three'
import { gameConfig } from '@/config/game.config'
import { SpecColliders } from '@/game/physics/SpecColliders'
import { goalColliders } from '@/game/physics/world'
import { rt } from '@/game/state/runtime'
import { lightsLevel } from '@/game/state/stage'

/* Darvoza: ustunlar, to'sin, animatsiyali to'r va (solid bo'lsa) fizika kollayderlari.
   To'r shader bilan chiziladi: to'p urilgan joyda bo'rtib, so'nuvchi tebranish bilan qaytadi. */

const NET_VERTEX = /* glsl */ `
  uniform vec3 uImpact;
  uniform float uAmp;
  uniform float uSide;
  uniform float uBulge;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    float d = distance(world.yz, uImpact.yz);
    // Chetlari ramkaga mahkamlangan
    float pin = sqrt(max(0.0, sin(3.14159 * uv.x) * sin(3.14159 * uv.y)));
    world.x += uSide * uAmp * uBulge * exp(-d * d / 1.3) * pin;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`
const NET_FRAGMENT = /* glsl */ `
  uniform vec2 uGrid;
  uniform float uLight;
  varying vec2 vUv;
  void main() {
    vec2 cell = abs(fract(vUv * uGrid) - 0.5);
    float line = smoothstep(0.42, 0.48, max(cell.x, cell.y));
    if (line < 0.05) discard;
    gl_FragColor = vec4(vec3(0.92, 0.95, 1.0) * uLight, line * 0.55);
  }
`

function NetPanel({
  size,
  grid,
  bulge,
  side,
  ...props
}: { size: [number, number]; grid: [number, number]; bulge: number; side: number } & React.ComponentProps<'mesh'>) {
  const uniforms = useMemo(
    () => ({
      uImpact: { value: new THREE.Vector3(0, 1, 0) },
      uAmp: { value: 0 },
      uSide: { value: side },
      uBulge: { value: bulge },
      uGrid: { value: new THREE.Vector2(...grid) },
      uLight: { value: 0.2 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const material = useRef<THREE.ShaderMaterial>(null)

  useFrame(() => {
    const u = material.current?.uniforms
    if (!u) return
    const net = rt.fx.net
    // So'nuvchi tebranish (simulyatsiya vaqtida — sekin kadrda to'r ham sekin tebranadi)
    const age = rt.time - net.at
    u.uAmp.value = side > 0 && age >= 0 && age < 3 ? net.power * Math.exp(-3 * age) * Math.cos(8.5 * age) : 0
    u.uImpact.value.set(0, net.y, net.z)
    u.uLight.value = 0.12 + lightsLevel() * 0.85
  })

  return (
    <mesh {...props}>
      <planeGeometry args={[size[0], size[1], Math.ceil(size[0] * 4), Math.ceil(size[1] * 4)]} />
      <shaderMaterial ref={material} vertexShader={NET_VERTEX} fragmentShader={NET_FRAGMENT} uniforms={uniforms} transparent side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  )
}

export function Goal({ side, solid }: { side: 1 | -1; solid: boolean }) {
  const { goalX, goalHalfWidth: half, goalHeight: h, goalDepth: depth, postRadius: r } = gameConfig.pitch
  const post = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f4f6f9', roughness: 0.35, metalness: 0.1 }), [])
  const specs = useMemo(() => goalColliders(gameConfig, side), [side])
  useEffect(() => () => post.dispose(), [post])

  // Sensor faqat to'p bilan kesishganda hisobga olinadi
  const isBall = (handle: number | undefined) => handle !== undefined && handle === rt.bodies.ball?.handle
  const onEnter: IntersectionEnterHandler = (e) => {
    if (isBall(e.other.rigidBody?.handle)) rt.ball.inSensor = true
  }
  const onExit: IntersectionExitHandler = (e) => {
    if (isBall(e.other.rigidBody?.handle)) rt.ball.inSensor = false
  }

  return (
    <>
      <group position={[side * goalX, 0, 0]}>
        {[-half, half].map((z) => (
          <mesh key={z} position={[0, h / 2, z]} material={post} castShadow>
            <cylinderGeometry args={[r, r, h, 14]} />
          </mesh>
        ))}
        <mesh position={[0, h, 0]} rotation-x={Math.PI / 2} material={post} castShadow>
          <cylinderGeometry args={[r, r, half * 2 + r * 2, 14]} />
        </mesh>
        {/* Orqa ustunchalar */}
        {[-half, half].map((z) => (
          <mesh key={z} position={[side * depth, h / 2, z]} material={post}>
            <cylinderGeometry args={[0.025, 0.025, h, 8]} />
          </mesh>
        ))}
        <NetPanel side={side} bulge={1} size={[half * 2, h]} grid={[52, 17]} position={[side * depth, h / 2, 0]} rotation-y={Math.PI / 2} />
        <NetPanel side={side} bulge={0.25} size={[depth, half * 2]} grid={[16, 52]} position={[(side * depth) / 2, h, 0]} rotation-x={Math.PI / 2} />
        {[-half, half].map((z) => (
          <NetPanel key={z} side={side} bulge={0.15} size={[depth, h]} grid={[16, 17]} position={[(side * depth) / 2, h / 2, z]} />
        ))}
      </group>
      {solid && <SpecColliders specs={specs} onSensorEnter={onEnter} onSensorExit={onExit} />}
    </>
  )
}
