import { clamp } from '@/game/physics/math'

/* Ikki bo'g'imli oyoq uchun analitik teskari kinematika (IK).
   Son va boldir uzunligi ma'lum; to'piq nishon nuqtaga yetishi uchun son va tizza
   burchaklari kosinuslar teoremasi orqali topiladi. Zarbada (oyoq to'pga tegadi),
   driblingda va to'pni oyoq ostida ushlab turishda ishlatiladi. */

export const THIGH = 0.42
export const SHIN = 0.42
export const HIP_HEIGHT = 0.92
export const HIP_OFFSET = 0.098
/** To'piqdan taglikkacha */
export const ANKLE_HEIGHT = 0.075

export interface LegSolution {
  /** Son: oldinga (+) / orqaga (−) */
  hip: number
  /** Son: yonga ochilish */
  abduct: number
  /** Tizza bukilishi (har doim ≥ 0) */
  knee: number
  /** Oyoq nishonga yetdimi (yetmasa — to'liq cho'zilgan holat qaytadi) */
  reachable: boolean
}

/** `target` — to'piq uchun nishon, son bo'g'imiga nisbatan:
    forward (+ oldinga), down (+ pastga), side (+ tashqariga). */
export function solveLeg(forward: number, down: number, side = 0): LegSolution {
  const abduct = Math.atan2(side, Math.max(0.05, down))
  // Yon og'ishdan keyin sagittal tekislikdagi masofa
  const planarDown = Math.hypot(down, side)
  const raw = Math.hypot(forward, planarDown)
  const max = THIGH + SHIN - 0.004
  const reachable = raw <= max
  const d = clamp(raw, 0.12, max)

  const base = Math.atan2(forward, planarDown)
  // Kosinuslar teoremasi: son va "son→to'piq" chizig'i orasidagi burchak
  const cosA = clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1)
  const a = Math.acos(cosA)
  const cosKnee = clamp((THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN), -1, 1)
  const knee = Math.PI - Math.acos(cosKnee)

  return { hip: base + a, abduct, knee, reachable }
}

/** Berilgan burchaklarda to'piq qayerda turishini hisoblaydi (testlar va tekshiruv uchun) */
export function legEndpoint(hip: number, knee: number) {
  const shin = hip - knee
  return {
    forward: THIGH * Math.sin(hip) + SHIN * Math.sin(shin),
    down: THIGH * Math.cos(hip) + SHIN * Math.cos(shin),
  }
}
