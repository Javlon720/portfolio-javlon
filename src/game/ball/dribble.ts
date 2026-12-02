import type { GameConfig } from '@/types/game'
import { clamp, lerp, saturate } from '@/game/physics/math'

/* Dribling (sof mantiq). To'p o'yinchiga "yopishtirilmaydi": har bir qadamda oyoq to'pga
   tegib, uni oldindagi nishon nuqtaga qarab turtadi; tegishlar orasida to'p fizika bo'yicha
   erkin dumalaydi. Tez yugurganda turtki uzunroq, sekin va raqib yaqinida — qisqa. */

export interface DribbleInput {
  px: number
  pz: number
  /** O'yinchi tezligi (m/s) va yo'nalishi */
  speed: number
  headingX: number
  headingZ: number
  /** Foydalanuvchi bormoqchi bo'lgan yo'nalish (burilishda to'p shu tomonga yo'naltiriladi) */
  wantX: number
  wantZ: number
  bx: number
  bz: number
  /** Eng yaqin raqibgacha masofa (m) */
  opponentDistance: number
}

/** To'p uchun nishon nuqta (o'yinchi oldida) */
export function dribbleTarget(inp: DribbleInput, cfg: GameConfig) {
  const t = saturate(inp.speed / cfg.player.sprintSpeedWithBall)
  let lead = lerp(cfg.dribble.touchLead[0], cfg.dribble.touchLead[1], t * t)
  // To'pni himoyalash: raqib yaqin bo'lsa to'p oyoqqa yaqin ushlanadi
  if (inp.opponentDistance < cfg.dribble.shieldDistance) lead *= lerp(0.6, 1, inp.opponentDistance / cfg.dribble.shieldDistance)

  // Burilishda to'p yangi yo'nalishga qarab turtiladi
  let dx = inp.headingX * 0.45 + inp.wantX * 0.55
  let dz = inp.headingZ * 0.45 + inp.wantZ * 0.55
  const len = Math.hypot(dx, dz) || 1
  dx /= len
  dz /= len
  return { x: inp.px + dx * lead, z: inp.pz + dz * lead, lead }
}

/** Qadam (ikki oyoq) davri — tezlikka bog'liq. Animatsiya ham shu fazadan o'qiydi. */
export const strideRate = (speed: number) => 2.4 + speed * 1.2
export const stridePeriod = (speed: number) => (Math.PI * 2) / strideRate(speed)

/** Tegish paytida to'pga beriladigan tezlik.
    To'p o'yinchi tezligidan biroz tezroq turtiladi: u = a·T/2 (a — dumalash qarshiligi,
    T — qadam davri). Shunda to'p oldinga chiqib, sekinlashib, aynan keyingi qadamda yana
    oyoq ostiga qaytadi — har qadamda bitta tegish, to'p qochib ham ketmaydi, yopishib ham
    qolmaydi. Ustiga nishon nuqtagacha (masofa va yo'nalish) tuzatish qo'shiladi. */
export function touchVelocity(inp: DribbleInput, cfg: GameConfig) {
  const target = dribbleTarget(inp, cfg)
  const dx = target.x - inp.bx
  const dz = target.z - inp.bz
  const d = Math.hypot(dx, dz)
  const cycle = (cfg.ball.rollingFriction * stridePeriod(inp.speed)) / 2
  const correction = Math.min(3.2, d * 1.7)
  const vx = inp.headingX * (inp.speed + cycle) + (d > 1e-4 ? (dx / d) * correction : 0)
  const vz = inp.headingZ * (inp.speed + cycle) + (d > 1e-4 ? (dz / d) * correction : 0)
  return { vx, vz }
}

/** Favqulodda tegish kerakmi: to'p oyoq ortida qoldi yoki o'yinchi boshqa tomonga burildi */
export function needsCorrection(inp: DribbleInput, bvx: number, bvz: number) {
  const ahead = (inp.bx - inp.px) * inp.headingX + (inp.bz - inp.pz) * inp.headingZ
  if (ahead < 0.25) return true
  const speed = Math.hypot(bvx, bvz)
  if (speed < 0.5) return true
  // To'p o'yinchidan ancha tez ketmoqda (masalan, sprintdan sekinlashganda) — oyoq cho'zib to'xtatiladi
  if (bvx * inp.headingX + bvz * inp.headingZ > inp.speed + 1.6) return true
  // To'p harakati xohlangan yo'nalishdan 25° dan ko'p og'gan
  return (bvx * inp.wantX + bvz * inp.wantZ) / speed < 0.9
}

/** To'p nazoratdami: yaqin, past va o'yinchiga nisbatan juda tez emas */
export function hasPossession(
  dist: number,
  ballHeight: number,
  relativeSpeed: number,
  hadBall: boolean,
  cfg: GameConfig,
): boolean {
  // Gisterezis: to'pni olish uchun yaqinroq kelish kerak, yo'qotish uchun uzoqroq ketishi kerak
  const radius = cfg.player.controlRadius * (hadBall ? 1.9 : 1)
  return dist < radius && ballHeight < 0.55 && relativeSpeed < (hadBall ? 9 : 6.5)
}

/** Oyoq ostida to'xtatish: o'yinchi to'xtaganda to'p ham tinchlanadi */
export function trapDamping(playerSpeed: number, dt: number) {
  return playerSpeed < 0.9 ? Math.exp(-clamp(10 - playerSpeed * 6, 2, 10) * dt) : 1
}
