import type { GameConfig, Phase } from '@/types/game'
import { approach, clamp, damp } from '@/game/physics/math'
import { rt } from '@/game/state/runtime'
import { KEEPER_COM, keeperBody, keeperTouches, resolveSave, resumeKeeper, startHolding, stepKeeper, type KeeperState, type SaveResult } from './ai'

/* Darvozabon tizimi: AI holat mashinasini yuritadi, seyvlarni aniqlaydi, fizika jismi va
   qo'l kollayderini joylashtiradi, animatsiya parametrlarini yangilaydi. */

export type KeeperSystemEvent = { kind: 'save'; result: SaveResult } | { kind: 'release' } | { kind: 'react' } | null

const pos = { x: 0, y: 0, z: 0 }
const quat = { x: 0, y: 0, z: 0, w: 1 }
const vel = { x: 0, y: 0, z: 0 }
const SQRT_HALF = Math.SQRT1_2

/** Jism holati: og'irlik markazi + (yon og'ish ∘ darvozadan maydonga qarash) */
export function applyKeeperTransform(s: Pick<KeeperState, 'x' | 'z' | 'lift' | 'roll' | 'reach' | 'crouch'>) {
  const body = rt.bodies.keeper
  if (!body) return
  pos.x = s.x
  pos.y = KEEPER_COM + s.lift
  pos.z = s.z
  // q = roll(X o'qi) · yaw(−π/2)
  const cr = Math.cos(s.roll / 2)
  const sr = Math.sin(s.roll / 2)
  quat.x = sr * SQRT_HALF
  quat.y = -cr * SQRT_HALF
  quat.z = -sr * SQRT_HALF
  quat.w = cr * SQRT_HALF
  body.setNextKinematicTranslation(pos)
  body.setNextKinematicRotation(quat)

  // Qo'llar kollayderi: tayyor holatda oldinda, cho'zilganda bosh ustida (jismning lokal o'qlarida)
  const hands = rt.bodies.keeperHands
  if (hands) {
    const up = (0.3 - 0.75 * s.crouch) * (1 - s.reach) + 1.28 * s.reach
    pos.x = 0
    pos.y = up
    pos.z = 0.42 * (1 - s.reach)
    hands.setTranslationWrtParent(pos)
  }
}

export function stepKeeperSystem(dt: number, phase: Phase, cfg: GameConfig, rng: () => number): KeeperSystemEvent {
  const s = rt.keeper
  const ball = rt.ball
  const a = rt.keeperAnim
  let event: KeeperSystemEvent = null

  const live = phase === 'play'
  // O'yin tashqarisida to'p "hujumchida" deb hisoblanadi — darvozabon faqat pozitsiyada turadi
  const possessed = live ? rt.player.hasBall || ball.held : true
  const out = stepKeeper(s, { ball: { p: ball.p, v: ball.v }, possessed, player: rt.player }, cfg, dt, rng)
  if (out === 'react') event = { kind: 'react' }
  if (out === 'release') event = { kind: 'release' }

  // --- Seyv: to'p tanasi yoki qo'liga tegdimi
  rt.saveCooldown -= dt
  if (live && !ball.held && rt.saveCooldown <= 0 && rt.time - ball.lastKickAt < 6 && keeperTouches(s, ball.p, cfg.ball.radius)) {
    const relSpeed = Math.hypot(ball.v.x - s.vx, ball.v.y - s.vy, ball.v.z - s.vz)
    // Driblingdagi yengil tegish seyv emas — faqat zarba yoki darvozabon to'pga tashlanganda
    const struck = relSpeed > 4 || s.mode === 'smother' || s.mode === 'set'
    if (struck || !rt.player.hasBall) {
      const result = resolveSave(s, relSpeed, cfg, rng)
      rt.saveCooldown = 0.45
      if (result === 'catch') {
        ball.held = true
        startHolding(s)
      } else if (result === 'parry') {
        // Qaytarish: to'p darvozadan uzoqqa, sakrash tomoniga yo'naltiriladi
        const dir = s.decision?.dir || Math.sign(ball.p.z - s.z) || 1
        vel.x = -Math.abs(ball.v.x) * 0.3 - 2
        vel.y = Math.abs(ball.v.y) * 0.4 + 2.2
        vel.z = ball.v.z * 0.4 + dir * 4.5
        rt.bodies.ball?.setLinvel(vel, true)
      }
      event = { kind: 'save', result }
    }
  }

  applyKeeperTransform(s)

  // --- Animatsiya parametrlari
  const airborne = s.mode === 'dive' || s.mode === 'low' || s.mode === 'smother' || (s.mode === 'jump' && s.lift > 0.03)
  a.reach = s.reach
  a.crouch = s.crouch
  a.air = approach(a.air, airborne || s.mode === 'grounded' ? 1 : 0, 8 * dt)
  a.hold = approach(a.hold, s.mode === 'holding' ? 1 : 0, 7 * dt)
  a.dejected = approach(a.dejected, s.mode === 'beaten' ? 1 : 0, 2.5 * dt)
  a.armsOut = approach(a.armsOut, s.mode === 'ready' || s.mode === 'reacting' ? 0.6 : 0.2, 4 * dt)
  a.speed = damp(a.speed, s.speed * 1.4, 10, dt)
  if (s.speed > 0.2) a.phase += dt * (3 + s.speed * 1.6)
  // Ko'zi to'pda (darvozabon −X ga qaragan: uning o'ng tomoni −Z)
  a.lookX = clamp((ball.p.z - s.z) * -0.25, -1, 1)
  a.lookY = clamp((1.5 - ball.p.y) * 0.3, -1, 1)
  return event
}

/** Darvozabon qo'lidagi to'p uchun nuqta */
export function heldBallPosition() {
  return keeperBody(rt.keeper).hands
}

/** To'pni o'yinchiga qaytarib tashlaydi (seyvdan keyin o'yin davom etadi) */
export function throwBallToPlayer(cfg: GameConfig) {
  const body = rt.bodies.ball
  if (!body) return
  const hands = heldBallPosition()
  const dx = rt.player.x - hands.x
  const dz = rt.player.z - hands.z
  const d = Math.hypot(dx, dz) || 1
  const speed = clamp(5 + d * 0.5, 7, 17)
  rt.ball.held = false
  vel.x = (dx / d) * speed
  vel.y = 2.2
  vel.z = (dz / d) * speed
  body.setTranslation({ x: hands.x - 0.3, y: Math.max(hands.y, cfg.ball.radius + 0.2), z: hands.z }, true)
  body.setLinvel(vel, true)
  rt.saveCooldown = 1.2
  rt.keeper.ignoreShot = true
}

/** Darvozabonni boshlang'ich joyiga qo'yadi (faqat bosqich boshlanishida, ekran qoplangan paytda) */
export function resetKeeper(cfg: GameConfig) {
  const s = rt.keeper
  const misses = 0
  Object.assign(s, {
    mode: 'ready',
    t: 0,
    x: cfg.pitch.goalX - cfg.keeper.lineDepth,
    z: 0,
    lift: 0,
    roll: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    reaction: 0,
    delay: 0,
    ignoreShot: false,
    beaten: false,
    misses,
    decision: null,
    reach: 0,
    crouch: 0.4,
    speed: 0,
  } satisfies KeeperState)
  rt.ball.held = false
  rt.saveCooldown = 0
  resumeKeeper(s)
}
