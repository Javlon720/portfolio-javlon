'use client'

import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { gameConfig } from '@/config/game.config'
import { rt } from '@/game/state/runtime'
import { stage } from '@/game/state/stage'
import { useGame } from '@/game/state/store'
import type { Phase } from '@/types/game'

/* Dinamik kamera. Rejimlar o'yin bosqichiga qarab almashadi:
   - intro      : stadion tashqarisidan egri chiziq bo'ylab maydonga uchib kiradi (stage.intro, GSAP)
   - walk/play  : uchinchi shaxs — sichqoncha bilan aylantiriladi (yaw) va ko'tariladi (pitch);
                  kuch to'planganda biroz yaqinlashadi, zarbadan keyin to'pni kuzatadi
   - goal       : avval darvozaga qaraydi (sekin kadr), keyin o'yinchi atrofida aylanadi
   - replay     : darvoza yonidan, to'pni kuzatuvchi televizion rakurs
   - transition : to'p kameraga uchib kelguncha qimirlamaydi
   - portfolio  : skroll bilan o'yinchi atrofida orbita (forma orqasini ko'rsatadi) */

const cam = gameConfig.camera
const ease = (t: number) => t * t * (3 - 2 * t)
const lerp = THREE.MathUtils.lerp

export function CameraRig() {
  const { camera, size } = useThree()
  const v = useMemo(
    () => ({
      pos: new THREE.Vector3(),
      look: new THREE.Vector3(),
      curLook: new THREE.Vector3(0, 6, 0),
      introLook: new THREE.Vector3(0, 6, 0),
      // Kirish yo'li: tashqarida → tom ustida → tom tirqishidan ichkariga
      path: new THREE.CatmullRomCurve3(
        [new THREE.Vector3(-150, 64, 135), new THREE.Vector3(-94, 47, 88), new THREE.Vector3(-42, 23, 44), new THREE.Vector3(-8, 4, 0)],
        false,
        'centripetal',
      ),
      point: new THREE.Vector3(),
      snap: true,
      prev: 'loading' as Phase,
      t: 0,
      orbit: 0,
      fov: cam.fov,
    }),
    [],
  )

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const phase = useGame.getState().phase
    const portrait = size.width / size.height < 0.9
    if (phase !== v.prev) {
      // Teleportatsiya bo'ladigan o'tishlarda kamera darhol joyiga sakraydi
      if (phase === 'portfolio' || v.prev === 'portfolio' || phase === 'replay' || phase === 'intro') v.snap = true
      if (phase === 'goal') v.orbit = rt.player.heading + Math.PI * 0.9
      v.prev = phase
      v.t = 0
    }
    v.t += dt
    const p = rt.view.player
    const ball = rt.view.ball
    const { goalX } = gameConfig.pitch
    let follow = 7
    let fov = cam.fov

    if (phase === 'portfolio') {
      const s = ease(THREE.MathUtils.clamp(stage.scroll, 0, 1))
      const angle = lerp(portrait ? 0.12 : 0.3, Math.PI + (portrait ? 0.1 : 0.42), s)
      const radius = portrait ? lerp(8.2, 6.8, s) : lerp(5.7, 4.5, s)
      const height = lerp(0.72, 1.55, s)
      const lookY = portrait ? lerp(1.42, 0.7, s) : lerp(1.42, 1.28, s)
      // Yon siljish: desktopda o'yinchi boshida o'ngda, oxirida chapda turadi
      const side = portrait ? 0 : lerp(-1.35, 1.25, s)
      const sx = Math.sin(angle)
      const cz = Math.cos(angle)
      v.pos.set(p.x + sx * radius + cz * side, height, p.z + cz * radius - sx * side)
      v.look.set(p.x + cz * side, lookY, p.z - sx * side)
      // Sichqoncha parallaksi
      v.pos.x += stage.pointer.x * 0.28 * cz
      v.pos.z -= stage.pointer.x * 0.28 * sx
      v.pos.y += stage.pointer.y * 0.14
      follow = 6
    } else if (phase === 'replay' || phase === 'transition') {
      // Darvoza yonidagi kamera: to'pni kuzatadi, biroz yaqinlashtirilgan
      const sideZ = rt.fx.net.z >= 0 ? -1 : 1
      v.pos.set(goalX - 10.5, 2.1, sideZ * 8.5)
      if (phase === 'replay') v.look.set(ball.x, Math.max(0.9, ball.y), ball.z)
      else v.look.set(goalX + 1, 1.1, rt.fx.net.z * 0.5)
      follow = phase === 'replay' ? 5 : 2
      fov = 30
    } else if (phase === 'goal' && v.t > 1.15) {
      // Nishonlash: o'yinchi atrofida past burchakdan aylanadi
      v.orbit += dt * 0.5
      const r = portrait ? 7.5 : 5
      v.pos.set(p.x + Math.sin(v.orbit) * r, 1.0, p.z + Math.cos(v.orbit) * r)
      v.look.set(p.x, 1.5, p.z)
      follow = 3.2
    } else {
      // Uchinchi shaxs: o'yinchi ortida. pitch 0 → past va yaqin, 1 → baland va uzoq
      const fx = Math.sin(rt.camera.yaw)
      const fz = Math.cos(rt.camera.yaw)
      const k = portrait ? 1.42 : 1
      const dist = lerp(cam.distance * 0.78, cam.distance * 1.5, rt.camera.pitch) * k
      const height = lerp(cam.height * 0.5, cam.height * 2.3, rt.camera.pitch) * k
      v.pos.set(p.x - fx * dist, height, p.z - fz * dist)
      v.look.set(p.x + fx * 5, 1.1, p.z + fz * 5)

      if (phase === 'goal') {
        // Sekin kadr: to'p to'rga kirayotgan lahza
        v.look.set(goalX + 0.5, 1.2, rt.fx.net.z * 0.6)
        follow = 4
      } else {
        // Zarbadan keyin nigoh to'pga ergashadi
        const sinceKick = rt.time - rt.ball.lastKickAt
        if (sinceKick < 2.2) {
          const w = 0.55 * (1 - sinceKick / 2.2)
          v.look.x = lerp(v.look.x, ball.x, w)
          v.look.y = lerp(v.look.y, Math.max(1, ball.y), w)
          v.look.z = lerp(v.look.z, ball.z, w)
        }
        // Kuch to'planganda kadr torayadi
        fov -= rt.shot.charge * 4
      }

      // Kirish: egri chiziq bo'ylab uchish, oxirida o'yinchi ortidagi pozitsiyaga qo'shiladi
      if (stage.intro < 1) {
        const u = stage.intro
        v.path.getPoint(Math.min(1, u * 1.06), v.point)
        const blend = ease(THREE.MathUtils.clamp((u - 0.72) / 0.28, 0, 1))
        v.pos.lerpVectors(v.point, v.pos, blend)
        v.look.lerpVectors(v.introLook, v.look, ease(THREE.MathUtils.clamp((u - 0.45) / 0.55, 0, 1)))
        follow = 12
      }
    }

    const f = v.snap ? 1 : 1 - Math.exp(-dt * follow)
    v.snap = false
    camera.position.lerp(v.pos, f)
    v.curLook.lerp(v.look, f)
    camera.lookAt(v.curLook)

    v.fov = THREE.MathUtils.damp(v.fov, fov, 5, dt)
    const persp = camera as THREE.PerspectiveCamera
    if (Math.abs(persp.fov - v.fov) > 0.01) {
      persp.fov = v.fov
      persp.updateProjectionMatrix()
    }

    if (rt.fx.shake > 0.002) {
      camera.position.x += (Math.random() - 0.5) * rt.fx.shake
      camera.position.y += (Math.random() - 0.5) * rt.fx.shake
      camera.rotation.z += (Math.random() - 0.5) * rt.fx.shake * 0.06
    }
  })

  return null
}
