import type { GameConfig } from '@/types/game'
import { approach, clamp, lerp, saturate, smoothstep, wrapAngle } from '@/game/physics/math'

/* O'yinchi harakati (sof mantiq, belgilangan qadamda hisoblanadi).
   - Tezlanish egri chizig'i: past tezlikda tez, yuqori tezlikda sekin.
   - Aylanish inersiyasi: qanchalik tez yugursa, shunchalik sekin buriladi.
   - Keskin burilish (orqaga): avval tormozlaydi, keyin buriladi — bir zumda teskari
     yo'nalishga o'tib bo'lmaydi.
   - To'xtash masofasi: tormozlanish cheklangan (v² / 2a). */

export interface MoveState {
  x: number
  z: number
  /** Qaragan yo'nalish (Y o'qi atrofida, 0 = +Z) */
  heading: number
  /** Oldinga tezlik (m/s) */
  speed: number
}

export interface MoveInput {
  /** Xohlangan yo'nalish (dunyo koordinatalarida), uzunligi 0..1 */
  dirX: number
  dirZ: number
  sprint: boolean
  hasBall: boolean
}

export function topSpeed(inp: MoveInput, magnitude: number, cfg: GameConfig['player']) {
  if (inp.sprint) return inp.hasBall ? cfg.sprintSpeedWithBall : cfg.sprintSpeed
  const run = inp.hasBall ? cfg.runSpeedWithBall : cfg.runSpeed
  // Analog boshqaruv: dastak yarmigacha — yurish, undan keyin — yugurish
  return lerp(cfg.walkSpeed, run, smoothstep(0.35, 0.8, magnitude))
}

export function stepMovement(s: MoveState, inp: MoveInput, cfg: GameConfig['player'], dt: number) {
  const magnitude = Math.min(1, Math.hypot(inp.dirX, inp.dirZ))
  const moving = magnitude > 0.08
  let target = 0

  if (moving) {
    target = topSpeed(inp, magnitude, cfg)
    const diff = wrapAngle(Math.atan2(inp.dirX, inp.dirZ) - s.heading)
    const turn = Math.abs(diff)
    // Keskin burilishda tezlik pasayadi (orqaga burilishda deyarli to'xtaydi)
    target *= 1 - 0.85 * smoothstep(0.7, 2.7, turn)
    const rate = lerp(cfg.turnRateSlow, cfg.turnRateFast, saturate(s.speed / cfg.sprintSpeed))
    s.heading = wrapAngle(s.heading + clamp(diff, -rate * dt, rate * dt))
  }

  if (target > s.speed) {
    const accel = cfg.acceleration * (1 - 0.7 * saturate(s.speed / cfg.sprintSpeed))
    s.speed = Math.min(target, s.speed + accel * dt)
  } else {
    s.speed = approach(s.speed, target, cfg.deceleration * dt)
  }

  s.x += Math.sin(s.heading) * s.speed * dt
  s.z += Math.cos(s.heading) * s.speed * dt
}

export interface Obstacle {
  x: number
  z: number
  r: number
}

export interface Bounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

/** To'qnashuvlar: doira shaklidagi to'siqlar (ustunlar, darvozabon) va maydon chegaralari.
    To'siqqa urilganda o'yinchi tashqariga suriladi va tezligi kamayadi. */
export function resolveCollisions(s: MoveState, radius: number, obstacles: Obstacle[], bounds: Bounds): boolean {
  let hit = false
  for (const o of obstacles) {
    const dx = s.x - o.x
    const dz = s.z - o.z
    const dist = Math.hypot(dx, dz)
    const min = radius + o.r
    if (dist < min) {
      const nx = dist > 1e-5 ? dx / dist : -Math.sin(s.heading)
      const nz = dist > 1e-5 ? dz / dist : -Math.cos(s.heading)
      s.x = o.x + nx * min
      s.z = o.z + nz * min
      // To'siqqa qarab yugurayotgan bo'lsa tezlik yo'qoladi
      const into = -(Math.sin(s.heading) * nx + Math.cos(s.heading) * nz)
      if (into > 0) s.speed *= 1 - 0.6 * into
      hit = true
    }
  }
  const cx = clamp(s.x, bounds.minX, bounds.maxX)
  const cz = clamp(s.z, bounds.minZ, bounds.maxZ)
  if (cx !== s.x || cz !== s.z) {
    s.x = cx
    s.z = cz
    hit = true
  }
  return hit
}
