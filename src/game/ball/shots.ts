import type { GameConfig, ShotButton, ShotPreset, ShotType, Vec3 } from '@/types/game'
import { deg, lerp, saturate } from '@/game/physics/math'

/* Zarba tizimi (sof mantiq): tugma + to'plangan kuch → zarba turi → to'pning
   boshlang'ich tezligi va aylanishi.

   Turlar:
   - ground: past, aniq zarba
   - power : kuchli zarba (uzoqroq tayyorgarlik, kattaroq xato)
   - chip  : to'pni darvozabon ustidan oshirib tashlash (baland burchak, orqa aylanish)
   - lob   : balandroq va uzoqroq yoy */

export interface ShotRequest {
  button: ShotButton
  /** To'plangan kuch, 0..1 */
  charge: number
  /** Nishon yo'nalishi (Y o'qi atrofida, 0 = +Z) */
  aimYaw: number
  /** Yon aylanish: −1 (chapga buriladi) .. +1 (o'ngga) */
  curl: number
  rng?: () => number
}

export interface ShotLaunch {
  type: ShotType
  /** Tur ichidagi kuch, 0..1 */
  power: number
  velocity: Vec3
  spin: Vec3
  windup: number
}

export function resolveShotType(button: ShotButton, charge: number, shots: GameConfig['shots']): ShotType {
  if (button === 'chip') return 'chip'
  if (button === 'lob') return 'lob'
  return charge >= shots.powerThreshold ? 'power' : 'ground'
}

/** Umumiy kuchni tanlangan tur ichidagi 0..1 kuchga aylantiradi */
export function shotPower(type: ShotType, charge: number, shots: GameConfig['shots']): number {
  const c = saturate(charge)
  if (type === 'ground') return saturate(c / shots.powerThreshold)
  if (type === 'power') return saturate((c - shots.powerThreshold) / (1 - shots.powerThreshold))
  return c
}

export function solveShot(req: ShotRequest, shots: GameConfig['shots']): ShotLaunch {
  const rng = req.rng ?? Math.random
  const type = resolveShotType(req.button, req.charge, shots)
  const preset: ShotPreset = shots[type]
  const power = shotPower(type, req.charge, shots)

  const speed = lerp(preset.speed[0], preset.speed[1], power)
  const elevation = deg(lerp(preset.angle[0], preset.angle[1], power))
  // Aniqlik: zarba qanchalik kuchli bo'lsa, yo'nalish xatosi shunchalik katta
  const yaw = req.aimYaw + deg(preset.error) * (rng() * 2 - 1) * (0.4 + 0.6 * power)

  const dx = Math.sin(yaw)
  const dz = Math.cos(yaw)
  const horizontal = Math.cos(elevation) * speed
  const velocity = { x: dx * horizontal, y: Math.sin(elevation) * speed, z: dz * horizontal }

  // Oldinga dumalash o'qi: up × yo'nalish = (dz, 0, −dx). Orqa aylanish — teskari ishora.
  // Kurl: ω.y manfiy bo'lsa to'p o'ngga buriladi.
  const spin = {
    x: -dz * preset.backspin,
    y: -req.curl * shots.curlSpin * (0.5 + 0.5 * power),
    z: dx * preset.backspin,
  }

  return { type, power, velocity, spin, windup: preset.windup * (type === 'power' ? 0.7 + 0.3 * power : 1) }
}
