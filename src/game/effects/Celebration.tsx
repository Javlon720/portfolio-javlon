'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rt } from '@/game/state/runtime'

/* Gol nishonlanishi: tribunalar ustida mushaklar va o'yinchi atrofida konfetti.
   Faqat rt.fx.cheer > 0 bo'lganda hisoblanadi va chiziladi. */
const BURSTS = 8
const PER = 90
const CONFETTI = 260

export function Celebration() {
  const points = useRef<THREE.Points>(null)
  const confetti = useRef<THREE.InstancedMesh>(null)
  const fw = useMemo(() => {
    const n = BURSTS * PER
    return {
      pos: new Float32Array(n * 3),
      col: new Float32Array(n * 3),
      vel: new Float32Array(n * 3),
      base: new Float32Array(n * 3),
      life: new Float32Array(BURSTS).fill(99),
      next: 0,
      timer: 0,
    }
  }, [])
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(fw.pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(fw.col, 3))
    return g
  }, [fw])
  const flakes = useMemo(
    () =>
      Array.from({ length: CONFETTI }, () => ({
        p: new THREE.Vector3(),
        v: 1.2 + Math.random() * 1.6,
        r: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        w: 2 + Math.random() * 5,
        s: Math.random() * 6,
      })),
    [],
  )
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const active = useRef(false)

  useEffect(() => {
    const palette = ['#19c3e6', '#f3f6fa', '#1eb53a', '#ce1126', '#e9c46a']
    const c = new THREE.Color()
    flakes.forEach((_, i) => confetti.current?.setColorAt(i, c.set(palette[i % palette.length])))
    if (confetti.current?.instanceColor) confetti.current.instanceColor.needsUpdate = true
  }, [flakes])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const on = rt.fx.cheer > 0.5
    if (points.current) points.current.visible = rt.fx.cheer > 0.01
    if (confetti.current) confetti.current.visible = rt.fx.cheer > 0.01
    if (rt.fx.cheer <= 0.01) {
      active.current = false
      return
    }

    // Gol urilgan zahoti konfetti o'yinchi tepasiga sochiladi
    if (on && !active.current) {
      active.current = true
      for (const f of flakes) f.p.set(rt.view.player.x + (Math.random() - 0.5) * 16, 3 + Math.random() * 9, rt.view.player.z + (Math.random() - 0.5) * 16)
      fw.life.fill(99)
    }

    // --- Mushaklar
    fw.timer -= dt
    if (on && fw.timer <= 0) {
      fw.timer = 0.28 + Math.random() * 0.25
      const b = fw.next++ % BURSTS
      fw.life[b] = 0
      const a = Math.random() * Math.PI * 2
      // Tribunalar ustida, past burchakli kamera kadriga tushadigan balandlikda
      const cx = rt.view.player.x + Math.cos(a) * (36 + Math.random() * 26)
      const cy = 9 + Math.random() * 10
      const cz = rt.view.player.z + Math.sin(a) * (36 + Math.random() * 26)
      const tint = new THREE.Color().setHSL([0.52, 0.36, 0.12, 0.98, 0.6][(Math.random() * 5) | 0], 0.9, 0.6)
      for (let i = 0; i < PER; i++) {
        const k = (b * PER + i) * 3
        const u = Math.random() * 2 - 1
        const ph = Math.random() * Math.PI * 2
        const sp = 7 + Math.random() * 5
        const s = Math.sqrt(1 - u * u)
        fw.vel[k] = Math.cos(ph) * s * sp
        fw.vel[k + 1] = u * sp
        fw.vel[k + 2] = Math.sin(ph) * s * sp
        fw.pos[k] = cx
        fw.pos[k + 1] = cy
        fw.pos[k + 2] = cz
        fw.base[k] = tint.r
        fw.base[k + 1] = tint.g
        fw.base[k + 2] = tint.b
      }
    }
    for (let b = 0; b < BURSTS; b++) {
      fw.life[b] += dt
      const fade = Math.max(0, 1 - fw.life[b] / 1.9)
      for (let i = 0; i < PER; i++) {
        const k = (b * PER + i) * 3
        fw.vel[k + 1] -= 4.5 * dt
        const drag = 1 - 1.1 * dt
        fw.vel[k] *= drag
        fw.vel[k + 1] *= drag
        fw.vel[k + 2] *= drag
        fw.pos[k] += fw.vel[k] * dt
        fw.pos[k + 1] += fw.vel[k + 1] * dt
        fw.pos[k + 2] += fw.vel[k + 2] * dt
        // Additiv aralashtirishda qora = ko'rinmas
        fw.col[k] = fw.base[k] * fade * 2
        fw.col[k + 1] = fw.base[k + 1] * fade * 2
        fw.col[k + 2] = fw.base[k + 2] * fade * 2
      }
    }
    geo.attributes.position.needsUpdate = true
    geo.attributes.color.needsUpdate = true

    // --- Konfetti
    const sdt = dt * Math.max(0.35, rt.fx.timeScale)
    flakes.forEach((f, i) => {
      f.p.y -= f.v * sdt
      f.s += sdt * f.w
      f.p.x += Math.sin(f.s) * 0.6 * sdt
      if (f.p.y < 0.03) f.p.y = on ? 9 + Math.random() * 3 : -5
      dummy.position.copy(f.p)
      dummy.rotation.set(f.r.x + f.s, f.r.y + f.s * 0.7, f.r.z)
      dummy.updateMatrix()
      confetti.current?.setMatrixAt(i, dummy.matrix)
    })
    if (confetti.current) confetti.current.instanceMatrix.needsUpdate = true
  })

  return (
    <>
      <points ref={points} geometry={geo} frustumCulled={false} visible={false}>
        <pointsMaterial size={0.9} vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} fog={false} toneMapped={false} />
      </points>
      <instancedMesh ref={confetti} args={[undefined, undefined, CONFETTI]} frustumCulled={false} visible={false}>
        <planeGeometry args={[0.13, 0.075]} />
        <meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} />
      </instancedMesh>
    </>
  )
}

