/* Stadion geometriyasi konstantalari (three.js'siz — bir nechta komponent ishlatadi) */

/** Tribunalar kosasi: ellips (x, z yarim o'qlar), balandlik va tepaga kengayish koeffitsienti */
export const BOWL = { x: 68, z: 47, h: 20, flare: 1.62 }
/** Tomning ichki cheti (kosa radiusiga nisbatan) */
export const ROOF_INNER = 1.25

/** Kosa sirtidagi nuqta: a — burchak, t — 0 (pastki qator) .. 1 (eng tepa) */
export function bowlPoint(a: number, t: number) {
  const f = 1 + (BOWL.flare - 1) * t
  return { x: Math.cos(a) * BOWL.x * f, y: BOWL.h * t, z: Math.sin(a) * BOWL.z * f }
}
