/* Kichik matematik yordamchilar (three.js'siz — sof mantiq va testlar uchun) */

export const clamp = (v: number, min: number, max: number) => (v < min ? min : v > max ? max : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const saturate = (v: number) => clamp(v, 0, 1)
export const smoothstep = (a: number, b: number, v: number) => {
  const t = saturate((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const deg = (d: number) => (d * Math.PI) / 180

/** Burchakni (−π, π] oralig'iga keltirish */
export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** Qiymatni maqsadga doimiy tezlik bilan yaqinlashtirish */
export const approach = (current: number, target: number, maxDelta: number) =>
  current < target ? Math.min(target, current + maxDelta) : Math.max(target, current - maxDelta)

/** Kadr tezligiga bog'liq bo'lmagan eksponensial yaqinlashish */
export const damp = (current: number, target: number, lambda: number, dt: number) =>
  lerp(current, target, 1 - Math.exp(-lambda * dt))

export const dampAngle = (current: number, target: number, lambda: number, dt: number) =>
  current + wrapAngle(target - current) * (1 - Math.exp(-lambda * dt))

/** Takrorlanuvchi (testlarda bir xil natija beradigan) tasodifiy sonlar generatori */
export function seededRandom(seed = 1) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
