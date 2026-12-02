import { describe, expect, it } from 'vitest'
import { gameConfig as cfg } from '@/config/game.config'
import { aeroAcceleration, applyBallForces, predictBall, stepFlight, type FlightState } from './ballistics'

const g = cfg.physics.gravity
const fly = (s: FlightState, seconds: number, dt = 1 / 240) => {
  let apex = s.p.y
  for (let t = 0; t < seconds; t += dt) {
    stepFlight(s, cfg.ball, g, dt)
    apex = Math.max(apex, s.p.y)
  }
  return apex
}
const state = (v: [number, number, number], w: [number, number, number] = [0, 0, 0]): FlightState => ({
  p: { x: 0, y: cfg.ball.radius, z: 0 },
  v: { x: v[0], y: v[1], z: v[2] },
  w: { x: w[0], y: w[1], z: w[2] },
})

describe('to\'p aerodinamikasi', () => {
  it('havo qarshiligi tezlikka qarshi yo\'nalgan va kvadratik o\'sadi', () => {
    const a10 = aeroAcceleration({ x: 10, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, cfg.ball, { x: 0, y: 0, z: 0 }).x
    const a20 = aeroAcceleration({ x: 20, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, cfg.ball, { x: 0, y: 0, z: 0 }).x
    expect(a10).toBeLessThan(0)
    expect(a20 / a10).toBeCloseTo(4, 5)
  })

  it('30 m/s zarba 1 soniyada sezilarli sekinlashadi (lekin to\'xtamaydi)', () => {
    const s = state([30, 3, 0])
    fly(s, 1)
    expect(s.v.x).toBeGreaterThan(17)
    expect(s.v.x).toBeLessThan(26)
  })

  it('orqa aylanish to\'pni ko\'taradi (Magnus)', () => {
    // +X yo'nalishda uchayotgan to'p uchun orqa aylanish: ω.z > 0
    const plain = fly(state([14, 9, 0]), 2)
    const backspin = fly(state([14, 9, 0], [0, 0, 30]), 2)
    expect(backspin).toBeGreaterThan(plain + 0.15)
  })

  it('yon aylanish to\'pni yonga buradi: ω.y < 0 → o\'ngga (+Z, +X ga uchganda)', () => {
    const s = state([22, 3, 0], [0, -35, 0])
    fly(s, 0.9)
    expect(s.p.z).toBeGreaterThan(0.8)
    const straight = state([22, 3, 0])
    fly(straight, 0.9)
    expect(Math.abs(straight.p.z)).toBeLessThan(1e-9)
  })

  it('parabola: tortishish ta\'sirida to\'p yerga qaytadi va sakraydi', () => {
    const s = state([8, 8, 0])
    const apex = fly(s, 1.0)
    expect(apex).toBeGreaterThan(2.5)
    fly(s, 1.5)
    expect(s.p.y).toBeLessThan(1.2)
  })
})

describe('dumalash qarshiligi (applyBallForces)', () => {
  it('yerda dumalayotgan to\'p asta to\'xtaydi', () => {
    const p = { x: 0, y: cfg.ball.radius, z: 0 }
    const v = { x: 6, y: 0, z: 0 }
    const w = { x: 0, y: 0, z: -50 }
    const body = {
      translation: () => p,
      linvel: () => v,
      angvel: () => w,
      setLinvel: (n: typeof v) => Object.assign(v, n),
      setAngvel: (n: typeof w) => Object.assign(w, n),
    }
    let t = 0
    while (v.x > 0.01 && t < 20) {
      applyBallForces(body, cfg.ball, 1 / 60)
      v.y = 0 // yer bilan kontakt (haqiqiy simulyatsiyada buni Rapier bajaradi)
      p.x += v.x / 60
      t += 1 / 60
    }
    expect(t).toBeGreaterThan(2)
    expect(t).toBeLessThan(8)
    expect(p.x).toBeGreaterThan(6)
  })
})

describe('trayektoriya bashorati', () => {
  it('tekislikni kesib o\'tish nuqtasi va vaqtini topadi', () => {
    const pred = predictBall({ x: 30, y: 0.11, z: 0 }, { x: 20, y: 4, z: 2 }, cfg.ball, g, { toX: 50 })
    expect(pred.reached).toBe(true)
    expect(pred.t).toBeGreaterThan(1)
    expect(pred.t).toBeLessThan(1.6)
    expect(pred.z).toBeGreaterThan(1.5)
  })

  it('yetib bormaydigan sekin to\'p uchun reached = false', () => {
    const pred = predictBall({ x: 30, y: 0.11, z: 0 }, { x: 2, y: 0, z: 0 }, cfg.ball, g, { toX: 50 })
    expect(pred.reached).toBe(false)
  })
})
