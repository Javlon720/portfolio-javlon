import type { GameConfig, Phase } from '@/types/game'
import { dampAngle } from '@/game/physics/math'
import { rt } from '@/game/state/runtime'
import { strideRate } from '@/game/ball/dribble'
import { resolveCollisions, stepMovement, type Obstacle } from './movement'

/* O'yinchi tizimi: kiritish → harakat modeli → to'qnashuvlar. Har bir fizika qadamida
   chaqiriladi (render'dan mustaqil). Natija rt.player ga yoziladi. */

const obstacles: Obstacle[] = [
  { x: 0, z: 0, r: 0 },
  { x: 0, z: 0, r: 0 },
  { x: 0, z: 0, r: 0 },
]

/** `auto` — foydalanuvchi boshqarmaydigan bosqichlarda (gol nishonlanishi) avtomatik yo'nalish */
export function stepPlayer(dt: number, phase: Phase, cfg: GameConfig, auto?: { x: number; z: number }) {
  const p = rt.player
  const cam = rt.camera
  let moveX = 0
  let moveY = 0
  let sprint = false

  if (phase === 'play') {
    moveX = rt.input.moveX
    moveY = rt.input.moveY
    sprint = rt.input.sprint
    // A/D kamerani ham asta buradi — sichqonchasiz ham to'liq boshqarish mumkin.
    // Kichik og'ishlar (joystikda to'g'ri yurishga urinish) kamerani burmaydi.
    if (Math.abs(moveX) > 0.22) cam.yaw -= moveX * dt * 1.15
  } else if (phase === 'walk') {
    // Kirish: o'yinchi to'p bilan o'zi darvoza tomon yura boshlaydi
    moveY = 0.5
    cam.yaw = dampAngle(cam.yaw, Math.PI / 2, 4, dt)
  }

  // Kameraga nisbatan yo'nalish → dunyo koordinatalari
  const fx = Math.sin(cam.yaw)
  const fz = Math.cos(cam.yaw)
  let dirX = fx * moveY - fz * moveX
  let dirZ = fz * moveY + fx * moveX
  if (auto) {
    dirX = auto.x
    dirZ = auto.z
  }
  // Zarba navbatda (tugma qo'yib yuborilgan, to'p biroz oldinda): o'yinchi o'zi to'pga yetib boradi
  if (rt.shot.queued) {
    const bx = rt.ball.p.x - p.x
    const bz = rt.ball.p.z - p.z
    const d = Math.hypot(bx, bz)
    if (d > 0.3 && Math.hypot(dirX, dirZ) < 0.5) {
      dirX = (bx / d) * 0.9
      dirZ = (bz / d) * 0.9
    }
  }
  const mag = Math.hypot(dirX, dirZ)
  if (mag > 1) {
    dirX /= mag
    dirZ /= mag
  }
  if (mag > 0.08) {
    p.wantX = dirX / Math.min(1, mag)
    p.wantZ = dirZ / Math.min(1, mag)
  } else {
    p.wantX = Math.sin(p.heading)
    p.wantZ = Math.cos(p.heading)
  }

  // Zarba uchun oyoq orqaga tortilganda tayanch oyoq yerga qo'yiladi — tezlik pasayadi
  if (rt.shot.pending) {
    dirX *= 0.35
    dirZ *= 0.35
    sprint = false
  }
  p.sprinting = sprint && mag > 0.5

  stepMovement(p, { dirX, dirZ, sprint, hasBall: p.hasBall }, cfg.player, dt)

  // To'siqlar: ikki ustun va darvozabon
  const { goalX, goalHalfWidth, postRadius, width } = cfg.pitch
  obstacles[0].x = obstacles[1].x = goalX
  obstacles[0].z = -goalHalfWidth
  obstacles[1].z = goalHalfWidth
  obstacles[0].r = obstacles[1].r = postRadius
  obstacles[2].x = rt.keeper.x
  obstacles[2].z = rt.keeper.z
  obstacles[2].r = 0.38
  resolveCollisions(p, cfg.player.radius, obstacles, {
    minX: -goalX + 1,
    maxX: goalX - 0.25,
    minZ: -width / 2 - 1,
    maxZ: width / 2 + 1,
  })

  if (p.speed > 0.2) p.stride += dt * strideRate(p.speed)
  p.touchCooldown -= dt
  p.kickLock -= dt
}

/** O'yinchini berilgan nuqtaga qo'yadi (bosqich boshlanishida) */
export function placePlayer(x: number, z: number, heading: number) {
  const p = rt.player
  p.x = x
  p.z = z
  p.heading = heading
  p.speed = 0
  p.stride = 0
  p.hasBall = false
  p.touchCooldown = 0
  p.kickLock = 0
  p.wantX = Math.sin(heading)
  p.wantZ = Math.cos(heading)
}

const pos = { x: 0, y: 0, z: 0 }
const quat = { x: 0, y: 0, z: 0, w: 1 }

/** Simulyatsiya holatini kinematik fizika jismiga uzatadi (render interpolyatsiyasi shundan olinadi).
    `snap` — teleportatsiya (bosqich boshida): oraliq kadrlarsiz darhol ko'chiradi. */
export function applyPlayerTransform(snap = false) {
  const body = rt.bodies.player
  if (!body) return
  const p = rt.player
  pos.x = p.x
  pos.z = p.z
  quat.y = Math.sin(p.heading / 2)
  quat.w = Math.cos(p.heading / 2)
  if (snap) {
    body.setTranslation(pos, true)
    body.setRotation(quat, true)
  }
  body.setNextKinematicTranslation(pos)
  body.setNextKinematicRotation(quat)
}
