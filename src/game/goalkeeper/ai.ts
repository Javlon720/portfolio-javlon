import type { GameConfig, Vec3 } from '@/types/game'
import { predictBall } from '@/game/physics/ballistics'
import { approach, clamp, lerp, smoothstep } from '@/game/physics/math'

/* Darvozabon sun'iy intellekti (sof mantiq, holat mashinasi).

   Muhim qoida: darvozabon kelajakni bilmaydi. U faqat hozir ko'rib turgan narsasidan —
   to'pning joyi va tezligidan (kichik xato bilan) — foydalanadi, reaksiya vaqtidan keyingina
   qaror qiladi va faqat jismonan mumkin bo'lgan tezlikda harakatlanadi (teleportatsiya yo'q).

   Rejimlar:
   ready     — pozitsiya tanlaydi: to'p va darvoza markazi orasidagi chiziqda, birga-bir
               vaziyatda oldinga chiqadi (burchakni toraytiradi)
   reacting  — zarbani ko'rdi, reaksiya vaqti o'tmoqda
   set       — o'ziga kelayotgan to'pni ushlashga tayyorlanadi
   jump      — tepaga sakraydi (baland to'p)
   dive/low  — yonga sakraydi (o'rta-baland / pastki to'p)
   backpedal — to'p ustidan oshirilganda (chip) orqaga chekinib, sakraydi
   smother   — hujumchi oyog'idagi to'pga tashlanadi
   grounded  — yerda yotibdi → getup — turadi
   holding   — to'pni ushlab turibdi
   beaten    — gol o'tkazib yubordi */

export type KeeperMode =
  | 'ready'
  | 'reacting'
  | 'set'
  | 'jump'
  | 'dive'
  | 'low'
  | 'backpedal'
  | 'smother'
  | 'grounded'
  | 'getup'
  | 'holding'
  | 'beaten'

export type KeeperAction = 'set' | 'jump' | 'dive' | 'low' | 'backpedal' | 'leave'
export type KeeperEvent = 'react' | 'commit' | 'landed' | 'release' | null

export interface KeeperDecision {
  action: KeeperAction
  dir: -1 | 0 | 1
  /** To'p darvozabon tekisligini kesib o'tishi kutilayotgan nuqta va vaqt */
  targetZ: number
  targetY: number
  eta: number
}

export interface KeeperState {
  mode: KeeperMode
  /** Joriy rejimda o'tgan vaqt (s) */
  t: number
  /** Oyoq nuqtasi (yerda) */
  x: number
  z: number
  /** Og'irlik markazining tik turgan holatga nisbatan balandligi: sakrashda +, yotganda − */
  lift: number
  /** Yonga og'ish (rad): + bo'lsa bosh +Z tomonga */
  roll: number
  vx: number
  vy: number
  vz: number
  /** Qolgan reaksiya vaqti */
  reaction: number
  /** Sakrashni kechiktirish (to'p yetib kelish paytiga moslash) */
  delay: number
  /** Shu zarbaga endi javob bermaydi (darvozadan tashqariga ketmoqda deb baholagan) */
  ignoreShot: boolean
  beaten: boolean
  /** Ketma-ket o'tkazib yuborilmagan urinishlar soni — reaksiyani sekinlashtiradi (yordam) */
  misses: number
  decision: KeeperDecision | null
  /** Animatsiya uchun: qo'llar (0 oldinda → 1 cho'zilgan), cho'kkalash, yugurish tezligi */
  reach: number
  crouch: number
  speed: number
}

export interface KeeperObservation {
  ball: { p: Vec3; v: Vec3 }
  /** To'p hujumchi nazoratida (oyog'ida) */
  possessed: boolean
  player: { x: number; z: number }
}

/** Tik turganda og'irlik markazi balandligi */
export const KEEPER_COM = 0.95
const LYING_COM = 0.3
const DIVE_ROLL = 1.38

export const keeperHomeX = (cfg: GameConfig) => cfg.pitch.goalX - cfg.keeper.lineDepth

export function createKeeper(cfg: GameConfig): KeeperState {
  return {
    mode: 'ready',
    t: 0,
    x: keeperHomeX(cfg),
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
    misses: 0,
    decision: null,
    reach: 0,
    crouch: 0.4,
    speed: 0,
  }
}

/** Berilgan og'ishda tana yerga tegadigan balandlik (lift) */
export const groundLift = (roll: number) => KEEPER_COM * Math.abs(Math.cos(roll)) + LYING_COM * Math.abs(Math.sin(roll)) - KEEPER_COM

/** Og'irlik markazi va qo'llarning dunyo koordinatalari (kollayderlar va testlar uchun) */
export function keeperBody(s: KeeperState) {
  const uy = Math.cos(s.roll)
  const uz = Math.sin(s.roll)
  const comY = KEEPER_COM + s.lift
  // Qo'llar: tayyor holatda oldinda, cho'zilganda bosh ustida; cho'kkalaganda pastga tushadi
  const up = lerp(0.3 - 0.75 * s.crouch, 1.28, s.reach)
  const front = 0.42 * (1 - s.reach)
  return {
    com: { x: s.x, y: comY, z: s.z },
    feet: { x: s.x, y: comY - uy * KEEPER_COM, z: s.z - uz * KEEPER_COM },
    head: { x: s.x, y: comY + uy * 0.85, z: s.z + uz * 0.85 },
    hands: { x: s.x - front, y: comY + uy * up, z: s.z + uz * up },
  }
}

export const KEEPER_BODY_RADIUS = 0.3
export const KEEPER_HAND_RADIUS = 0.24

/** To'p darvozabonga (tanasi — oyoqdan boshgacha kapsula, yoki qo'llari — shar) tegdimi.
    Seyvni aniqlash uchun ishlatiladi; fizik qaytish esa Rapier kollayderlarida. */
export function keeperTouches(s: KeeperState, ball: Vec3, ballRadius: number): boolean {
  const b = keeperBody(s)
  if (Math.hypot(ball.x - b.hands.x, ball.y - b.hands.y, ball.z - b.hands.z) < KEEPER_HAND_RADIUS + ballRadius) return true
  // Nuqtadan kesmagacha (oyoq → bosh) masofa
  const ax = b.head.x - b.feet.x
  const ay = b.head.y - b.feet.y
  const az = b.head.z - b.feet.z
  const t = clamp(((ball.x - b.feet.x) * ax + (ball.y - b.feet.y) * ay + (ball.z - b.feet.z) * az) / (ax * ax + ay * ay + az * az), 0, 1)
  const d = Math.hypot(ball.x - (b.feet.x + ax * t), ball.y - (b.feet.y + ay * t), ball.z - (b.feet.z + az * t))
  return d < KEEPER_BODY_RADIUS + ballRadius
}

const setMode = (s: KeeperState, mode: KeeperMode) => {
  s.mode = mode
  s.t = 0
}

/** Pozitsiya tanlash: to'p bilan darvoza markazi orasidagi chiziqda turadi */
function positionTarget(s: KeeperState, obs: KeeperObservation, cfg: GameConfig) {
  const k = cfg.keeper
  const gx = cfg.pitch.goalX
  const b = obs.ball.p
  const dist = Math.max(0.5, Math.hypot(gx - b.x, b.z))
  const ballSpeed = Math.hypot(obs.ball.v.x, obs.ball.v.z)

  // Egasiz, sekin va yaqin to'p — borib oladi
  if (!obs.possessed && ballSpeed < 3.5 && dist < 11 && b.x < gx - 0.2 && b.y < 0.6) {
    return { x: Math.min(b.x + 0.35, gx - 0.4), z: b.z, claim: true }
  }

  let depth = k.lineDepth
  if (obs.possessed && dist < k.advanceStartDistance) {
    // Birga-bir: hujumchi yaqinlashgani sari oldinga chiqib, burchakni toraytiradi
    depth = lerp(k.lineDepth, k.maxAdvance, smoothstep(k.advanceStartDistance, 9, dist))
    depth = Math.min(depth, dist * 0.45)
  }
  const ux = (b.x - gx) / dist
  const uz = b.z / dist
  return {
    x: Math.min(gx + ux * depth, gx - 0.5),
    z: clamp(uz * (depth + 1.1), -cfg.pitch.goalHalfWidth + 0.6, cfg.pitch.goalHalfWidth - 0.6),
    claim: false,
  }
}

/** Nuqtaga qarab yuradi: yonga — yon qadam, oldinga — yugurish, orqaga — chekinish tezligida */
function moveToward(s: KeeperState, tx: number, tz: number, cfg: GameConfig, dt: number, hurry = 1) {
  const k = cfg.keeper
  const ex = tx - s.x
  const ez = tz - s.z
  const d = Math.hypot(ex, ez)
  const lateral = Math.abs(ez) > Math.abs(ex)
  const max = (lateral ? k.shuffleSpeed : ex < 0 ? k.advanceSpeed : k.backpedalSpeed) * hurry
  const want = d < 0.02 ? 0 : Math.min(max, d * 7)
  const wx = d > 0 ? (ex / d) * want : 0
  const wz = d > 0 ? (ez / d) * want : 0
  // Tezlanish cheklangan — bir zumda tezlik ololmaydi
  s.vx = approach(s.vx, wx, 22 * dt)
  s.vz = approach(s.vz, wz, 22 * dt)
  s.x += s.vx * dt
  s.z += s.vz * dt
  s.speed = Math.hypot(s.vx, s.vz)
}

function halt(s: KeeperState, dt: number) {
  s.vx = approach(s.vx, 0, 30 * dt)
  s.vz = approach(s.vz, 0, 30 * dt)
  s.x += s.vx * dt
  s.z += s.vz * dt
  s.speed = Math.hypot(s.vx, s.vz)
}

/** Reaksiya vaqti tugagach: hozir ko'rib turgan holatdan to'p qayerga kelishini baholab, harakat tanlaydi */
export function decide(s: KeeperState, obs: KeeperObservation, cfg: GameConfig, rng: () => number): KeeperDecision {
  const k = cfg.keeper
  const g = cfg.physics.gravity
  const { p, v } = obs.ball
  // Idrok xatosi: tezlikni aniq baholay olmaydi
  const seen = {
    x: v.x,
    y: v.y * (1 + (rng() * 2 - 1) * k.perceptionNoise),
    z: v.z * (1 + (rng() * 2 - 1) * k.perceptionNoise) + (rng() * 2 - 1) * k.perceptionNoise * 6,
  }
  const atKeeper = predictBall(p, seen, cfg.ball, g, { toX: s.x - 0.2 })
  const atGoal = predictBall(p, seen, cfg.ball, g, { toX: cfg.pitch.goalX })

  const leave: KeeperDecision = { action: 'leave', dir: 0, targetZ: atKeeper.z, targetY: atKeeper.y, eta: atKeeper.t }
  if (!atKeeper.reached || !atGoal.reached) return leave
  // Ustun yonidan o'tadigandek ko'ringan to'pga ham harakat qiladi — faqat aniq chetga ketayotganini qo'yib yuboradi
  const onTarget = Math.abs(atGoal.z) < cfg.pitch.goalHalfWidth + 1 && atGoal.y < cfg.pitch.goalHeight + 0.7
  if (!onTarget) return leave

  const dz = atKeeper.z - s.z
  const h = atKeeper.y
  const dir = dz > 0 ? 1 : -1
  const base = { targetZ: atKeeper.z, targetY: h, eta: atKeeper.t }

  // To'p boshi ustidan oshib o'tmoqda (chip / lob): orqaga chekinadi
  if (h > k.standingReach + 0.2) {
    return s.x < cfg.pitch.goalX - 1.6 ? { action: 'backpedal', dir: 0, ...base } : { action: 'jump', dir: 0, ...base }
  }
  if (Math.abs(dz) < 0.62) return { action: h > 1.75 ? 'jump' : 'set', dir: 0, ...base }
  // Vaqt yetarli bo'lsa sakramaydi — yon qadam bilan to'p yo'liga chiqadi
  const walkable = Math.abs(dz) < k.shuffleSpeed * (atKeeper.t - 0.15)
  if (walkable && h < 1.75) return { action: 'set', dir: 0, ...base }
  return { action: h < 0.62 ? 'low' : 'dive', dir, ...base }
}

/** Tanlangan harakatni boshlaydi: sakrash tezliklari jismoniy cheklovlar ichida hisoblanadi */
function commit(s: KeeperState, d: KeeperDecision, cfg: GameConfig) {
  const k = cfg.keeper
  const g = cfg.physics.gravity
  s.decision = d
  s.delay = 0

  if (d.action === 'leave') {
    s.ignoreShot = true
    setMode(s, 'ready')
    return
  }
  if (d.action === 'set' || d.action === 'backpedal') {
    setMode(s, d.action)
    return
  }
  if (d.action === 'jump') {
    const rise = Math.max(0.05, d.targetY - k.standingReach + 0.3)
    s.vy = clamp(Math.sqrt(2 * g * rise), 1.6, k.jumpSpeed)
    // Eng baland nuqta to'p yetib kelgan paytga to'g'ri kelsin
    s.delay = Math.max(0, d.eta - s.vy / g)
    s.vx = 0
    s.vz = 0
    setMode(s, 'jump')
    return
  }
  // Yonga sakrash: vaqt yetmasa ham bor kuchi bilan tashlanadi (lekin diveSpeed'dan tez emas)
  const T = clamp(d.eta, 0.16, 0.8)
  const lateral = Math.max(0.35, Math.abs(d.targetZ - s.z) - 0.95)
  s.vz = d.dir * clamp(lateral / T, k.diveSpeed * 0.5, k.diveSpeed)
  s.vx = 0
  if (d.action === 'low') {
    s.vy = 1.2
  } else {
    const rise = clamp(d.targetY, 0.4, 2.0) - KEEPER_COM
    s.vy = clamp(rise / T + 0.5 * g * T, 1.0, k.jumpSpeed)
  }
  setMode(s, d.action)
}

/** Hujumchi oyog'idagi to'pga tashlanish */
function startSmother(s: KeeperState, obs: KeeperObservation, cfg: GameConfig) {
  const b = obs.ball.p
  const dx = b.x - s.x
  const dz = b.z - s.z
  const d = Math.hypot(dx, dz) || 1
  const speed = cfg.keeper.diveSpeed * 0.8
  s.vx = (dx / d) * speed
  s.vz = (dz / d) * speed
  s.vy = 1.1
  s.decision = { action: 'low', dir: dz >= 0 ? 1 : -1, targetZ: b.z, targetY: b.y, eta: d / speed }
  setMode(s, 'smother')
}

export function stepKeeper(
  s: KeeperState,
  obs: KeeperObservation,
  cfg: GameConfig,
  dt: number,
  rng: () => number = Math.random,
): KeeperEvent {
  const k = cfg.keeper
  const g = cfg.physics.gravity
  const { p, v } = obs.ball
  const ballSpeed = Math.hypot(v.x, v.y, v.z)
  let event: KeeperEvent = null
  s.t += dt

  // Animatsiya parametrlari uchun maqsadlar
  let reach = 0
  let crouch = 0.4

  switch (s.mode) {
    case 'ready': {
      if (s.beaten) {
        setMode(s, 'beaten')
        break
      }
      if (obs.possessed || ballSpeed < 3) s.ignoreShot = false
      const free = !obs.possessed
      // Darvoza tomon harakatlanayotgan egasiz to'p — tez zarba ham, sekin dumalayotgan to'p ham
      const incoming = free && !s.ignoreShot && v.x > 2.5 && ballSpeed > 3.5 && p.x < s.x + 0.3
      const distToBall = Math.hypot(p.x - s.x, p.z - s.z)

      if (incoming) {
        const assist = Math.min(k.assistMax, s.misses * k.assistPerMiss)
        s.reaction = Math.max(0.05, k.reactionTime + assist + (rng() * 2 - 1) * k.reactionJitter)
        setMode(s, 'reacting')
        event = 'react'
      } else if (obs.possessed && distToBall < k.smotherDistance && p.x < s.x) {
        startSmother(s, obs, cfg)
        event = 'commit'
      } else {
        const target = positionTarget(s, obs, cfg)
        moveToward(s, target.x, target.z, cfg, dt, target.claim ? 1.15 : 1)
        crouch = target.claim ? 0.7 : 0.4
      }
      break
    }

    case 'reacting': {
      // Reaksiya vaqtida joyida "qotadi" (split-step)
      halt(s, dt)
      crouch = 0.6
      s.reaction -= dt
      if (s.reaction <= 0) {
        commit(s, decide(s, obs, cfg, rng), cfg)
        event = 'commit'
      }
      break
    }

    case 'set': {
      // To'p kelayotgan nuqtani hozirgi ko'rinishdan qayta-qayta aniqlab boradi
      const pred = predictBall(p, v, cfg.ball, g, { toX: s.x - 0.2 })
      const d = s.decision
      if (d && pred.reached) {
        d.targetZ = pred.z
        d.targetY = pred.y
        d.eta = pred.t
      }
      if (d) moveToward(s, s.x, d.targetZ, cfg, dt)
      else halt(s, dt)
      crouch = d && d.targetY < 0.6 ? 0.9 : 0.45
      reach = d && d.targetY > 1.2 ? 0.55 : 0
      const stopped = ballSpeed < 1.2 || v.x < 0.3
      if (p.x > s.x + 0.7 || s.t > 4 || (stopped && s.t > 0.3)) {
        setMode(s, 'ready')
      } else if (d && pred.reached && pred.t < 0.42 && Math.abs(pred.z - s.z) > 0.75) {
        // Yetib ololmayapti — oxirgi lahzada tashlanadi
        commit(s, { action: pred.y < 0.62 ? 'low' : 'dive', dir: pred.z > s.z ? 1 : -1, targetZ: pred.z, targetY: pred.y, eta: pred.t }, cfg)
        event = 'commit'
      }
      break
    }

    case 'backpedal': {
      // Har qadamda hozirgi ko'rinishdan qayta baholaydi
      const pred = predictBall(p, v, cfg.ball, g, { toX: s.x })
      const lineX = cfg.pitch.goalX - 0.5
      moveToward(s, lineX, pred.reached ? clamp(pred.z, -3.2, 3.2) : s.z, cfg, dt)
      reach = 0.5
      crouch = 0.2
      const passed = p.x > s.x + 0.4
      if (passed || !pred.reached || ballSpeed < 2) {
        setMode(s, 'ready')
      } else if (pred.t < 0.3) {
        if (pred.y > k.standingReach - 0.25) {
          s.vy = k.jumpSpeed
          s.delay = 0
          s.decision = { action: 'jump', dir: 0, targetZ: pred.z, targetY: pred.y, eta: pred.t }
          setMode(s, 'jump')
        } else {
          s.decision = { action: 'set', dir: 0, targetZ: pred.z, targetY: pred.y, eta: pred.t }
          setMode(s, 'set')
        }
      }
      break
    }

    case 'jump': {
      reach = 1
      crouch = s.delay > 0 ? 0.8 : 0
      halt(s, dt)
      if (s.delay > 0) {
        s.delay -= dt
        break
      }
      s.lift += s.vy * dt
      s.vy -= g * dt
      if (s.lift <= 0 && s.vy < 0) {
        s.lift = 0
        s.vy = 0
        setMode(s, 'ready')
        event = 'landed'
      }
      break
    }

    case 'dive':
    case 'low':
    case 'smother': {
      reach = 1
      crouch = 0
      const dir = s.decision?.dir || 1
      s.x += s.vx * dt
      s.z += s.vz * dt
      s.lift += s.vy * dt
      s.vy -= g * dt
      s.roll = approach(s.roll, dir * DIVE_ROLL, 5.5 * dt)
      s.speed = 0
      const floor = groundLift(s.roll)
      if (s.lift <= floor && s.vy <= 0) {
        s.lift = floor
        s.vy = 0
        setMode(s, 'grounded')
        event = 'landed'
      }
      break
    }

    case 'grounded': {
      reach = 0.8
      crouch = 0
      // Yerda sirpanib to'xtaydi
      const slide = Math.exp(-7 * dt)
      s.vx *= slide
      s.vz *= slide
      s.x += s.vx * dt
      s.z += s.vz * dt
      const dir = Math.sign(s.roll) || 1
      s.roll = approach(s.roll, dir * DIVE_ROLL, 5.5 * dt)
      s.lift = groundLift(s.roll)
      if (s.t > k.recoverTime) setMode(s, 'getup')
      break
    }

    case 'getup': {
      crouch = 0.7
      s.vx = s.vz = 0
      s.roll = approach(s.roll, 0, (DIVE_ROLL / k.getUpTime) * dt)
      s.lift = approach(s.lift, 0, (0.7 / k.getUpTime) * dt)
      if (s.roll === 0 && s.lift === 0) setMode(s, s.beaten ? 'beaten' : 'ready')
      break
    }

    case 'holding': {
      s.vx = s.vz = 0
      s.speed = 0
      reach = 0
      crouch = 0.25
      // Yotgan bo'lsa to'p bilan birga turadi
      if (s.roll !== 0 || s.lift !== 0) {
        s.roll = approach(s.roll, 0, (DIVE_ROLL / k.getUpTime) * dt)
        s.lift = approach(s.lift, 0, (0.7 / k.getUpTime) * dt)
      }
      if (s.t > k.holdTime) {
        setMode(s, 'ready')
        event = 'release'
      }
      break
    }

    case 'beaten': {
      halt(s, dt)
      crouch = 0.15
      break
    }
  }

  // Maydon ichida qoladi
  s.x = clamp(s.x, cfg.pitch.goalX - 16, cfg.pitch.goalX - 0.35)
  s.z = clamp(s.z, -cfg.pitch.goalHalfWidth - 2.5, cfg.pitch.goalHalfWidth + 2.5)
  s.reach = approach(s.reach, reach, 9 * dt)
  s.crouch = approach(s.crouch, crouch, 5 * dt)
  return event
}

export type SaveResult = 'catch' | 'parry' | 'block'

/** To'p darvozabonga tekkanda: ushlab oladimi, qaytaradimi yoki tanasiga urilib qaytadimi */
export function resolveSave(s: KeeperState, relativeSpeed: number, cfg: GameConfig, rng: () => number = Math.random): SaveResult {
  const k = cfg.keeper
  if (s.mode === 'beaten' || s.mode === 'getup') return 'block'
  if (s.mode === 'set' || s.mode === 'smother' || s.mode === 'ready' || s.mode === 'backpedal' || s.mode === 'reacting') {
    return relativeSpeed < k.catchSpeed ? 'catch' : 'block'
  }
  if (s.mode === 'jump') return relativeSpeed < k.catchSpeed * 0.9 ? 'catch' : 'parry'
  // Sakrab turib: sekin to'pni ba'zan ushlaydi, tezini faqat qaytaradi
  if (relativeSpeed < k.catchSpeed * 0.7 && rng() < 0.45) return 'catch'
  return 'parry'
}

export function startHolding(s: KeeperState) {
  s.vx = s.vy = s.vz = 0
  setMode(s, 'holding')
}

/** Gol o'tkazib yubordi: havoda bo'lsa avval qo'nadi, keyin "mag'lub" holatiga o'tadi */
export function markBeaten(s: KeeperState) {
  s.beaten = true
  if (s.mode === 'ready' || s.mode === 'reacting' || s.mode === 'set' || s.mode === 'backpedal') setMode(s, 'beaten')
}

/** Yangi urinish: darvozabon o'z joyiga o'zi yurib qaytadi */
export function resumeKeeper(s: KeeperState) {
  s.beaten = false
  s.ignoreShot = false
  s.decision = null
  if (s.mode === 'beaten' || s.mode === 'holding') setMode(s, s.roll !== 0 || s.lift !== 0 ? 'getup' : 'ready')
}
