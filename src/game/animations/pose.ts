import type { ShotType, Vec3 } from '@/types/game'
import { clamp, lerp, saturate } from '@/game/physics/math'

/* Protsedura animatsiya "mikseri" (sof mantiq): animatsiya parametrlaridan har bir bo'g'im
   uchun burchaklarni (poza) hisoblaydi. Qatlamlar: yurish/yugurish → zarba → to'pni ushlab
   turish → nishonlash → darvozabon harakatlari. Qatlamlar og'irliklar bilan aralashtiriladi.
   Poza keyin Footballer komponentida skeletga qo'llanadi (va kerak bo'lsa IK bilan tuzatiladi). */

export interface Anim {
  /** Tezlik (m/s) va qadam fazasi (radian) */
  speed: number
  phase: number
  /** Zarba progressi: 0 = yo'q, (0..1] = davom etmoqda. KICK_STRIKE — oyoq to'pga tegadigan payt */
  kick: number
  kickType: ShotType
  /** Nishonlash (0..1): qo'llar tepada, sakrash */
  celebrate: number
  /** To'pni oyoq ostida ushlab turish pozasi (0..1) */
  trap: number
  /** Qo'llarni yonga ochish (darvozabonning tayyor holati) */
  armsOut: number
  /** Darvozabon: qo'llarni cho'zish (0..1), cho'kkalash (0..1), to'pni ushlab turish, havoda, ruhiy tushkunlik */
  reach: number
  crouch: number
  hold: number
  air: number
  dejected: number
  lookX: number
  lookY: number
  /** IK: o'ng oyoq uchun nishon (o'yinchining lokal koordinatalarida) va og'irligi */
  footTarget: Vec3
  footWeight: number
  /** Eski maydon (moslik uchun) — tana og'ishi endi fizika jismida */
  dive: number
}

export const makeAnim = (): Anim => ({
  speed: 0,
  phase: 0,
  kick: 0,
  kickType: 'ground',
  celebrate: 0,
  trap: 0,
  armsOut: 0,
  reach: 0,
  crouch: 0,
  hold: 0,
  air: 0,
  dejected: 0,
  lookX: 0,
  lookY: 0,
  footTarget: { x: 0, y: 0, z: 0 },
  footWeight: 0,
  dive: 0,
})

export interface LegPose {
  /** Son: oldinga (+) */
  hip: number
  abduct: number
  knee: number
  foot: number
}

export interface ArmPose {
  /** Yelka: oldinga (−) / orqaga (+) */
  swing: number
  /** Yonga ko'tarish (+ tashqariga) */
  raise: number
  elbow: number
}

export interface Pose {
  legR: LegPose
  legL: LegPose
  armR: ArmPose
  armL: ArmPose
  lean: number
  twist: number
  tilt: number
  bob: number
  sway: number
  headYaw: number
  headPitch: number
}

export const makePose = (): Pose => ({
  legR: { hip: 0, abduct: 0, knee: 0, foot: 0 },
  legL: { hip: 0, abduct: 0, knee: 0, foot: 0 },
  armR: { swing: 0, raise: 0.15, elbow: -0.38 },
  armL: { swing: 0, raise: 0.15, elbow: -0.38 },
  lean: 0,
  twist: 0,
  tilt: 0,
  bob: 0,
  sway: 0,
  headYaw: 0,
  headPitch: 0,
})

/** Zarba progressining qaysi nuqtasida oyoq to'pga tegadi */
export const KICK_STRIKE = 0.45

const KICK_SHAPES: Record<ShotType, { back: number; forward: number; knee: number; leanBack: number }> = {
  ground: { back: -0.75, forward: 1.05, knee: 1.2, leanBack: 0.1 },
  power: { back: -1.15, forward: 1.5, knee: 1.75, leanBack: 0.06 },
  // Chip: qisqa, "kovlab oluvchi" harakat — oyoq to'p ostiga kiradi, tana orqaga tashlanadi
  chip: { back: -0.6, forward: 0.7, knee: 1.45, leanBack: 0.26 },
  lob: { back: -0.85, forward: 1.2, knee: 1.35, leanBack: 0.22 },
}

/** Zarba beruvchi oyoqning son va tizza burchaklari */
export function kickPose(type: ShotType, p: number) {
  const k = KICK_SHAPES[type]
  if (p < KICK_STRIKE) {
    // Orqaga tortish
    const u = p / KICK_STRIKE
    const e = u * u * (3 - 2 * u)
    return { hip: k.back * e, knee: k.knee * e }
  }
  if (p < KICK_STRIKE + 0.15) {
    // Zarba: oyoq tez oldinga, tizza ochiladi
    const u = (p - KICK_STRIKE) / 0.15
    return { hip: lerp(k.back, k.forward * 0.55, u), knee: k.knee * (1 - u) }
  }
  // Davom ettirish va qaytish
  const u = (p - KICK_STRIKE - 0.15) / (1 - KICK_STRIKE - 0.15)
  const hip = u < 0.3 ? lerp(k.forward * 0.55, k.forward, u / 0.3) : k.forward * (1 - (u - 0.3) / 0.7)
  return { hip, knee: 0.15 }
}

/** Animatsiya parametrlaridan to'liq pozani hisoblaydi */
export function evaluatePose(a: Anim, t: number, out: Pose): Pose {
  const run = saturate(a.speed / 7.5)
  const amp = Math.min(1, a.speed / 1.2) * (0.32 + 0.72 * run)
  const up = Math.max(a.celebrate, a.reach)
  const kicking = a.kick > 0
  const strike = kicking ? Math.sin(Math.PI * Math.min(1, a.kick)) : 0
  const shape = KICK_SHAPES[a.kickType]
  const idle = (1 - Math.min(1, a.speed / 1.2)) * (1 - up) * (1 - a.trap) * (1 - a.hold)
  const crouch = a.crouch * (1 - a.air)

  // --- Oyoqlar: R = zarba beruvchi (+X tomon), L = tayanch
  const legs: [LegPose, number][] = [
    [out.legR, a.phase],
    [out.legL, a.phase + Math.PI],
  ]
  for (const [leg, ph] of legs) {
    leg.hip = Math.sin(ph) * amp + 0.42 * crouch
    leg.knee = 0.06 + Math.max(0, Math.cos(ph)) * amp * 1.5 + 0.85 * crouch
    leg.foot = -0.02 - 0.3 * crouch
    leg.abduct = 0.12 * crouch
  }
  // Tayanch oyoq zarbada biroz bukiladi
  out.legL.knee += strike * 0.28
  out.legL.hip += strike * 0.12

  // To'pni oyoq ostida ushlash (portfolio pozasi) — IK bo'lmaganda zaxira burchaklar
  out.legR.hip = lerp(out.legR.hip, 1.0, a.trap)
  out.legR.knee = lerp(out.legR.knee, 1.283, a.trap)
  out.legR.foot = lerp(out.legR.foot, -0.2, a.trap)

  if (kicking) {
    const k = kickPose(a.kickType, a.kick)
    out.legR.hip = k.hip
    out.legR.knee = k.knee
    out.legR.foot = a.kickType === 'chip' || a.kickType === 'lob' ? -0.25 : 0.35
  }

  // Havoda (darvozabon sakrashi): bir oyoq bukilgan, ikkinchisi cho'zilgan
  out.legR.hip = lerp(out.legR.hip, 0.45, a.air)
  out.legR.knee = lerp(out.legR.knee, 0.95, a.air)
  out.legL.hip = lerp(out.legL.hip, -0.18, a.air)
  out.legL.knee = lerp(out.legL.knee, 0.22, a.air)

  // --- Qo'llar: qarama-qarshi oyoq bilan birga harakatlanadi
  const arms: [ArmPose, number, number][] = [
    [out.armR, 1, out.legL.hip - 0.42 * crouch],
    [out.armL, -1, out.legR.hip - 0.42 * crouch],
  ]
  for (const [arm, side, legSwing] of arms) {
    const swingBase = kicking || a.trap > 0.5 || a.air > 0.5 ? 0 : legSwing
    let swing = 0.04 - swingBase * 0.85 * (1 - a.trap) + Math.sin(t * 1.1 + side) * 0.035 * idle + strike * side * 0.45
    // Darvozabonning tayyor holati: qo'llar oldinda va yonda
    swing -= 0.55 * crouch * a.armsOut
    swing = lerp(swing, 0, up)
    let raise = 0.15 + a.armsOut * 0.85 * (1 - up) + up * 2.45 + strike * (side < 0 ? 0.75 : 0.3)
    if (a.celebrate > 0) raise += Math.sin(t * 9 + side) * 0.1 * a.celebrate
    let elbow = lerp(-0.38 - run * 1.0 - 0.5 * crouch * a.armsOut, -0.15, up)

    // To'pni ko'kragida ushlab turish
    swing = lerp(swing, -1.1, a.hold)
    raise = lerp(raise, -0.12, a.hold)
    elbow = lerp(elbow, -1.35, a.hold)
    // Tushkunlik: qo'llar osilib qoladi
    swing = lerp(swing, 0.08, a.dejected)
    raise = lerp(raise, 0.08, a.dejected)
    elbow = lerp(elbow, -0.12, a.dejected)

    arm.swing = swing
    arm.raise = raise
    arm.elbow = elbow
  }

  // --- Tana
  out.bob =
    Math.abs(Math.sin(a.phase)) * 0.05 * amp +
    a.celebrate * Math.abs(Math.sin(t * 8)) * 0.22 -
    0.075 * crouch -
    strike * 0.03
  out.lean = run * 0.17 - strike * shape.leanBack * 1.4 + 0.3 * crouch * (1 - up) + 0.2 * a.dejected
  out.twist = Math.sin(a.phase) * 0.07 * amp + (kicking ? (a.kick < KICK_STRIKE ? 0.22 : -0.18) * strike : 0)
  out.tilt = Math.sin(t * 0.8) * 0.012 * idle
  out.sway = Math.sin(t * 0.8) * 0.006 * idle
  out.headYaw = clamp(a.lookX, -1, 1) * 0.4
  out.headPitch = -clamp(a.lookY, -1, 1) * 0.18 - run * 0.1 + strike * 0.3 + 0.55 * a.dejected
  return out
}
