import type { GameConfig, Phase, ShotButton, ShotType } from '@/types/game'
import { KICK_STRIKE } from '@/game/animations/pose'
import { applyBallForces } from '@/game/physics/ballistics'
import { clamp, saturate } from '@/game/physics/math'
import { insideGoal } from '@/game/physics/world'
import { HIP_OFFSET } from '@/game/player/ik'
import { rt } from '@/game/state/runtime'
import { hasPossession, needsCorrection, touchVelocity, trapDamping } from './dribble'
import { resolveShotType, solveShot } from './shots'

/* To'p tizimi: nazorat (possession), dribling tegishlari, zarba kuchini to'plash va
   zarbani amalga oshirish, hamda havo/yer kuchlari. Har bir fizika qadamida chaqiriladi. */

export type BallEvent = { kind: 'kick'; type: ShotType; power: number } | { kind: 'touch' } | null

const zero = { x: 0, y: 0, z: 0 }
const tmp = { x: 0, y: 0, z: 0 }
let lastStrideCycle = 0

const pressed = (): ShotButton | null => (rt.input.shoot ? 'shoot' : rt.input.chip ? 'chip' : rt.input.lob ? 'lob' : null)

/** To'pni berilgan nuqtaga tinch holatda qo'yadi */
export function placeBall(x: number, z: number, cfg: GameConfig) {
  const b = rt.bodies.ball
  rt.ball.held = false
  rt.ball.inSensor = false
  rt.ball.p.x = x
  rt.ball.p.y = cfg.ball.radius
  rt.ball.p.z = z
  rt.ball.v.x = rt.ball.v.y = rt.ball.v.z = 0
  if (!b) return
  b.setTranslation({ x, y: cfg.ball.radius, z }, true)
  b.setLinvel(zero, true)
  b.setAngvel(zero, true)
  b.setGravityScale(1, true)
}

export function stepBallControl(dt: number, phase: Phase, cfg: GameConfig, rng: () => number): BallEvent {
  const body = rt.bodies.ball
  const p = rt.player
  const ball = rt.ball
  const shot = rt.shot
  const anim = rt.anim
  let event: BallEvent = null
  if (!body) return null

  const hx = Math.sin(p.heading)
  const hz = Math.cos(p.heading)
  const relX = ball.p.x - p.x
  const relZ = ball.p.z - p.z
  const dist = Math.hypot(relX, relZ)
  const ahead = relX * hx + relZ * hz
  const relSpeed = Math.hypot(ball.v.x - hx * p.speed, ball.v.z - hz * p.speed)
  const active = phase === 'play' || phase === 'walk'

  // --- Nazorat: to'p yaqin, past va o'yinchiga nisbatan sekin bo'lsa
  p.hasBall = active && !ball.held && p.kickLock <= 0 && hasPossession(dist, ball.p.y, relSpeed, p.hasBall, cfg)

  // --- Zarba animatsiyasi progressi (oyoq to'pga KICK_STRIKE nuqtasida tegadi)
  if (anim.kick > 0) {
    const windup = shot.pending ? shot.pending.launch.windup : 0.12
    anim.kick += dt * (anim.kick < KICK_STRIKE ? KICK_STRIKE / Math.max(0.06, windup) : (1 - KICK_STRIKE) / 0.42)
    if (anim.kick >= 1) anim.kick = 0
  }

  if (!active) {
    shot.button = null
    shot.charge = 0
    shot.type = null
    // Portfolio pozasida oyoq IK'sini Player komponenti boshqaradi
    if (phase !== 'portfolio' && phase !== 'replay') anim.footWeight = Math.max(0, anim.footWeight - dt * 6)
    return null
  }

  // --- Oyoq orqaga tortilgan: vaqt tugagach to'p uchiriladi
  if (shot.pending) {
    const pend = shot.pending
    pend.timer -= dt
    // To'p oyoq yetadigan joyda qolishi uchun o'yinchi bilan birga siljiydi
    if (!ball.held && dist < cfg.player.kickReach + 0.3) {
      tmp.x = hx * p.speed
      tmp.y = Math.min(0, ball.v.y)
      tmp.z = hz * p.speed
      body.setLinvel(tmp, true)
    }
    // IK: zarba beruvchi oyoq to'pga cho'ziladi
    setFootTarget(relX, relZ, hx, hz, ball.p.y + 0.04)
    anim.footWeight = saturate(1 - pend.timer / Math.max(0.05, pend.launch.windup)) * 0.9

    if (pend.timer <= 0) {
      shot.pending = null
      if (!ball.held && dist < cfg.player.kickReach + 0.45 && ball.p.y < 0.9) {
        body.setLinvel(pend.launch.velocity, true)
        body.setAngvel(pend.launch.spin, true)
        ball.lastKickAt = rt.time
        p.kickLock = 0.55
        p.hasBall = false
        rt.fx.shake = Math.max(rt.fx.shake, pend.launch.type === 'power' ? 0.22 : 0.07)
        event = { kind: 'kick', type: pend.launch.type, power: pend.launch.power }
      }
    }
    return event
  }
  anim.footWeight = Math.max(0, anim.footWeight - dt * 5)

  // --- Kuch to'plash: tugma bosib turilganda; qo'yib yuborilganda zarba
  if (phase === 'play') {
    const button = pressed()
    if (shot.button === null && button) {
      shot.button = button
      shot.charge = 0
    }
    if (shot.button) {
      const stillHeld = button === shot.button
      if (stillHeld) {
        shot.charge = Math.min(1, shot.charge + dt / cfg.shots.chargeTime)
        shot.type = resolveShotType(shot.button, shot.charge, cfg.shots)
      } else {
        // Tugma qo'yib yuborildi: zarba navbatga qo'yiladi va to'p oyoq yetadigan joyga kelishi bilan beriladi
        shot.queued = { button: shot.button, charge: shot.charge, ttl: 0.65 }
        shot.button = null
        shot.charge = 0
        shot.type = null
      }
    }

    if (shot.queued) {
      const q = shot.queued
      q.ttl -= dt
      const reachable = !ball.held && dist < cfg.player.kickReach && ball.p.y < 0.8 && ahead > -0.25
      if (reachable) {
        // A/D bosilgan bo'lsa to'pga yon aylanish (kurl) beriladi
        const launch = solveShot({ button: q.button, charge: q.charge, aimYaw: p.heading, curl: clamp(rt.input.moveX, -1, 1), rng }, cfg.shots)
        anim.kickType = launch.type
        anim.kick = 0.001
        shot.pending = { launch, timer: launch.windup }
        shot.queued = null
        return null
      }
      if (q.ttl <= 0 || !p.hasBall) {
        // To'pga yetolmadi — bo'sh zarba (animatsiya bor, to'p joyida)
        if (q.ttl <= 0.6) {
          anim.kickType = resolveShotType(q.button, q.charge, cfg.shots)
          anim.kick = 0.001
        }
        shot.queued = null
      }
    }
  }

  // --- Dribling
  if (p.hasBall && p.kickLock <= 0) {
    const inp = {
      px: p.x,
      pz: p.z,
      speed: p.speed,
      headingX: hx,
      headingZ: hz,
      wantX: p.wantX,
      wantZ: p.wantZ,
      bx: ball.p.x,
      bz: ball.p.z,
      opponentDistance: Math.hypot(rt.keeper.x - p.x, rt.keeper.z - p.z),
    }
    if (p.speed > 0.9) {
      // Har bir qadam siklida (o'ng oyoq yerga tekkanda) bitta tegish; burilishda yoki to'p
      // ortda qolganda — navbatdan tashqari tuzatuvchi tegish
      const cycle = Math.floor(p.stride / (Math.PI * 2))
      const onStride = cycle !== lastStrideCycle
      const urgent = p.touchCooldown <= 0 && needsCorrection(inp, ball.v.x, ball.v.z)
      // Oddiy tegish — oyoq yetadigan joyda; tuzatuvchi tegishda o'yinchi oyog'ini cho'zadi
      if ((onStride && dist < cfg.player.kickReach) || (urgent && dist < cfg.player.controlRadius * 1.9)) {
        lastStrideCycle = cycle
        const v = touchVelocity(inp, cfg)
        tmp.x = v.vx
        tmp.y = 0
        tmp.z = v.vz
        body.setLinvel(tmp, true)
        // Dumalash aylanishi: ω = (vz, 0, −vx) / r
        tmp.x = v.vz / cfg.ball.radius
        tmp.y = 0
        tmp.z = -v.vx / cfg.ball.radius
        body.setAngvel(tmp, true)
        p.touchCooldown = cfg.dribble.touchInterval
        setFootTarget(relX, relZ, hx, hz, 0.14)
        anim.footWeight = 0.55
        event = { kind: 'touch' }
      }
    } else {
      // O'yinchi to'xtadi — to'p oyoq ostida tinchlanadi
      const k = trapDamping(p.speed, dt)
      const restX = p.x + hx * 0.42 + hz * 0.1
      const restZ = p.z + hz * 0.42 - hx * 0.1
      tmp.x = ball.v.x * k + (restX - ball.p.x) * 5 * dt
      tmp.y = ball.v.y
      tmp.z = ball.v.z * k + (restZ - ball.p.z) * 5 * dt
      body.setLinvel(tmp, true)
    }
  }
  return event
}

/** Oyoq (to'piq) uchun IK nishoni — o'yinchining lokal koordinatalarida (x: o'ng, z: oldinga) */
function setFootTarget(relX: number, relZ: number, hx: number, hz: number, height: number) {
  // Dunyo → lokal: o'ng o'q = (hz, 0, −hx), oldinga = (hx, 0, hz)
  const right = relX * hz - relZ * hx
  const forward = relX * hx + relZ * hz
  const t = rt.anim.footTarget
  t.x = clamp(right, HIP_OFFSET - 0.25, HIP_OFFSET + 0.3)
  t.y = Math.max(0.09, height)
  t.z = clamp(forward - 0.1, -0.2, 0.75)
}

/** Havo qarshiligi, Magnus, dumalash va to'r kuchlari; darvozabon qo'lidagi to'pni mahkamlash */
export function stepBallForces(dt: number, cfg: GameConfig, heldAt: { x: number; y: number; z: number } | null) {
  const body = rt.bodies.ball
  if (!body) return
  if (rt.ball.held && heldAt) {
    body.setTranslation(heldAt, true)
    body.setLinvel(zero, true)
    body.setAngvel(zero, true)
    return
  }
  const p = body.translation()
  applyBallForces(body, cfg.ball, dt, insideGoal(cfg, p.x, p.y, p.z))
}

/** Fizika qadamidan keyin: to'pning haqiqiy holatini runtime'ga ko'chiradi */
export function readBall() {
  const body = rt.bodies.ball
  if (!body) return
  const p = body.translation()
  const v = body.linvel()
  const w = body.angvel()
  rt.ball.p.x = p.x
  rt.ball.p.y = p.y
  rt.ball.p.z = p.z
  rt.ball.v.x = v.x
  rt.ball.v.y = v.y
  rt.ball.v.z = v.z
  rt.ball.w.x = w.x
  rt.ball.w.y = w.y
  rt.ball.w.z = w.z
}
