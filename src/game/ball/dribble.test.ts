import { describe, expect, it } from 'vitest'
import { gameConfig as cfg } from '@/config/game.config'
import { stepMovement, type MoveState } from '@/game/player/movement'
import { dribbleTarget, hasPossession, needsCorrection, strideRate, touchVelocity } from './dribble'

const DT = cfg.physics.fixedStep

/** Soddalashtirilgan dribling simulyatsiyasi: o'yinchi harakat modeli + yerda dumalayotgan to'p */
function dribble(seconds: number, input: (t: number) => { dirX: number; dirZ: number; sprint: boolean }) {
  const p: MoveState = { x: 0, z: 0, heading: 0, speed: 0 }
  const ball = { x: 0, z: 0.9, vx: 0, vz: 0 }
  let cooldown = 0
  let stride = 0
  let lastCycle = 0
  let maxGap = 0
  let touches = 0
  let lost = false
  for (let t = 0; t < seconds; t += DT) {
    const inp = input(t)
    stepMovement(p, { ...inp, hasBall: true }, cfg.player, DT)
    const hx = Math.sin(p.heading)
    const hz = Math.cos(p.heading)
    const mag = Math.hypot(inp.dirX, inp.dirZ) || 1
    const d = { px: p.x, pz: p.z, speed: p.speed, headingX: hx, headingZ: hz, wantX: inp.dirX / mag, wantZ: inp.dirZ / mag, bx: ball.x, bz: ball.z, opponentDistance: 99 }
    const relX = ball.x - p.x
    const relZ = ball.z - p.z
    const dist = Math.hypot(relX, relZ)
    cooldown -= DT
    if (p.speed > 0.2) stride += DT * strideRate(p.speed)
    const cycle = Math.floor(stride / (Math.PI * 2))
    const urgent = cooldown <= 0 && needsCorrection(d, ball.vx, ball.vz)
    if (p.speed > 0.9 && ((cycle !== lastCycle && dist < cfg.player.kickReach) || (urgent && dist < cfg.player.controlRadius * 1.9))) {
      lastCycle = cycle
      const v = touchVelocity(d, cfg)
      ball.vx = v.vx
      ball.vz = v.vz
      cooldown = cfg.dribble.touchInterval
      touches++
    }
    // Dumalash qarshiligi
    const h = Math.hypot(ball.vx, ball.vz)
    const k = h <= cfg.ball.rollingFriction * DT ? 0 : (h - cfg.ball.rollingFriction * DT) / h
    ball.vx *= k
    ball.vz *= k
    ball.x += ball.vx * DT
    ball.z += ball.vz * DT
    const gap = Math.hypot(ball.x - p.x, ball.z - p.z)
    maxGap = Math.max(maxGap, gap)
    const rel = Math.hypot(ball.vx - hx * p.speed, ball.vz - hz * p.speed)
    if (!hasPossession(gap, 0.11, rel, true, cfg)) lost = true
    if (process.env.DEBUG_DRIBBLE && lost) { console.log('lost at', t.toFixed(2), { gap, rel, speed: p.speed }); break }
  }
  return { p, ball, maxGap, touches, lost }
}

describe('dribling', () => {
  it('yugurishda to\'p nazoratda qoladi (qochib ketmaydi, ortda qolmaydi)', () => {
    const r = dribble(6, () => ({ dirX: 0, dirZ: 1, sprint: false }))
    expect(r.lost).toBe(false)
    expect(r.maxGap).toBeLessThan(1.6)
    expect(r.touches).toBeGreaterThan(4)
    expect(r.p.z).toBeGreaterThan(25)
  })

  it('sprintda ham to\'p yo\'qolmaydi; turtkilar uzunroq', () => {
    const run = dribble(5, () => ({ dirX: 0, dirZ: 1, sprint: false }))
    const sprint = dribble(5, () => ({ dirX: 0, dirZ: 1, sprint: true }))
    expect(sprint.lost).toBe(false)
    expect(sprint.maxGap).toBeLessThan(cfg.player.controlRadius * 1.9)
    expect(sprint.maxGap).toBeGreaterThan(run.maxGap)
  })

  it('yo\'nalish o\'zgarganda to\'p o\'yinchi bilan birga buriladi', () => {
    // 2 s oldinga, keyin 90° o'ngga
    const r = dribble(5, (t) => (t < 2 ? { dirX: 0, dirZ: 1, sprint: false } : { dirX: 1, dirZ: 0, sprint: false }))
    expect(r.lost).toBe(false)
    expect(r.ball.x).toBeGreaterThan(8)
    expect(Math.hypot(r.ball.x - r.p.x, r.ball.z - r.p.z)).toBeLessThan(1.8)
  })

  it('sprintdan yugurishga o\'tganda to\'p qochib ketmaydi', () => {
    const r = dribble(6, (t) => ({ dirX: 0, dirZ: 1, sprint: t < 3 }))
    expect(r.lost).toBe(false)
    expect(Math.hypot(r.ball.x - r.p.x, r.ball.z - r.p.z)).toBeLessThan(1.4)
  })

  it('raqib yaqinida to\'p oyoqqa yaqinroq ushlanadi (himoyalash)', () => {
    const base = { px: 0, pz: 0, speed: 6, headingX: 0, headingZ: 1, wantX: 0, wantZ: 1, bx: 0, bz: 0.5 }
    const open = dribbleTarget({ ...base, opponentDistance: 20 }, cfg)
    const tight = dribbleTarget({ ...base, opponentDistance: 1.5 }, cfg)
    expect(tight.lead).toBeLessThan(open.lead)
  })
})
