'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rt } from '@/game/state/runtime'
import { lightsLevel } from '@/game/state/stage'
import { BOWL, bowlPoint } from './layout'

/* Tomoshabinlar: bitta InstancedMesh (bitta draw call). Har bir tomoshabin — bitta to'rtburchak,
   bosh/tana/qo'llar fragment shaderda chiziladi. Animatsiya butunlay vertex shaderda:
   - tinch holatda yengil tebranish;
   - hayajon (rt.fx.crowd) oshgani sari ko'proq odam sakraydi va qo'l ko'taradi;
   - gol paytida hamma sakraydi. CPU'da har kadrda faqat uchta uniform yangilanadi. */

const VERTEX = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uExcite;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vArms;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vColor = instanceColor;
    float speed = 5.0 + fract(aSeed * 7.3) * 4.0;
    // Hayajon qanchalik baland bo'lsa, shunchalik ko'p tomoshabin qo'shiladi
    float eager = smoothstep(1.0 - uExcite * 1.2, 1.05 - uExcite * 1.2, fract(aSeed * 3.7));
    float jump = max(0.0, sin(uTime * speed + aSeed * 40.0)) * eager;
    float idle = sin(uTime * (0.6 + fract(aSeed * 5.1)) + aSeed * 20.0) * 0.03;
    vec3 p = position;
    p.y += jump * 0.36 + idle;
    p.x += idle * 0.6;
    vArms = eager * smoothstep(0.15, 0.6, jump + uExcite * 0.4);
    vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`
const FRAGMENT = /* glsl */ `
  uniform float uLight;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vArms;
  #include <fog_pars_fragment>
  void main() {
    // Metrdagi koordinatalar (to'rtburchak 0.62 × 1.0 m)
    float dx = (vUv.x - 0.5) * 0.62;
    float y = vUv.y;
    float head = step(length(vec2(dx, (y - 0.86) * 1.0)) , 0.105);
    float body = step(abs(dx), 0.2 - 0.05 * smoothstep(0.55, 0.74, y)) * step(y, 0.74);
    float arms = vArms * step(0.19, abs(dx)) * step(abs(dx), 0.27) * step(0.5, y) * step(y, 0.99);
    if (head + body + arms < 0.5) discard;
    vec3 skin = vec3(0.78, 0.58, 0.44);
    vec3 color = mix(vColor, skin, max(head, arms * step(0.9, y)));
    color *= (0.72 + 0.28 * y) * uLight;
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`

const PALETTE = ['#f3f6fa', '#0099b5', '#1eb53a', '#dfe6ee', '#19c3e6', '#ce1126', '#8fa2b8', '#f3f6fa', '#0b7f97', '#27303c']

export function Crowd({ count }: { count: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const material = useRef<THREE.ShaderMaterial>(null)
  const uniforms = useMemo(
    () => THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uExcite: { value: 0.2 }, uLight: { value: 0 } }]),
    [],
  )
  // Oyoq nuqtasi koordinata boshida; aSeed — har bir tomoshabinning o'z ritmi
  const geometry = useMemo(() => new THREE.PlaneGeometry(0.62, 1).translate(0, 0.5, 0), [])

  // Joylashtirish: qatorlar bo'ylab, yo'laklar va yaruslar orasidagi bo'shliq qoldiriladi
  useEffect(() => {
    const m = mesh.current
    if (!m) return
    const rows = 26
    // Qatorlar uzunligi yig'indisidan o'rindiqlar orasidagi masofani topamiz
    const rowT: number[] = []
    let total = 0
    for (let r = 0; r < rows; r++) {
      const t = 0.045 + (r / (rows - 1)) * 0.92
      if (t > 0.44 && t < 0.53) continue
      rowT.push(t)
      const f = 1 + (BOWL.flare - 1) * t
      total += Math.PI * (BOWL.x + BOWL.z) * f
    }
    const spacing = total / count
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    const seeds = new Float32Array(count)
    let i = 0
    for (const t of rowT) {
      const f = 1 + (BOWL.flare - 1) * t
      const n = Math.floor((Math.PI * (BOWL.x + BOWL.z) * f) / spacing)
      for (let s = 0; s < n && i < count; s++) {
        const a = ((s + (rowT.indexOf(t) % 2) * 0.5) / n) * Math.PI * 2
        // Zinapoya yo'laklari va bo'sh o'rindiqlar
        if (Math.abs(((a * 16) / (Math.PI * 2)) % 1) < 0.035 || Math.random() < 0.08) continue
        const p = bowlPoint(a, t)
        dummy.position.set(p.x * 0.994, p.y + 0.12, p.z * 0.994)
        dummy.rotation.set(0, Math.atan2(-p.x, -p.z), 0)
        dummy.scale.setScalar(0.92 + Math.random() * 0.2)
        dummy.updateMatrix()
        m.setMatrixAt(i, dummy.matrix)
        m.setColorAt(i, color.set(PALETTE[(Math.random() * PALETTE.length) | 0]))
        seeds[i] = Math.random()
        i++
      }
    }
    m.count = i
    geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1))
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [count, geometry])

  useEffect(() => () => geometry.dispose(), [geometry])

  useFrame((_, dt) => {
    // Uniform'lar materialning o'zidan o'qiladi (R3F ularni nusxalab olgan bo'lishi mumkin)
    const u = material.current?.uniforms
    if (!u) return
    u.uTime.value += Math.min(dt, 0.05) * (0.6 + 0.4 * rt.fx.timeScale)
    u.uExcite.value = rt.fx.crowd
    u.uLight.value = (0.06 + lightsLevel() * 0.62) * (1 - 0.35 * rt.fx.mood) + rt.fx.cheer * 0.25
  })

  return (
    <instancedMesh ref={mesh} args={[geometry, undefined, count]} frustumCulled={false}>
      <shaderMaterial ref={material} vertexShader={VERTEX} fragmentShader={FRAGMENT} uniforms={uniforms} fog />
    </instancedMesh>
  )
}
