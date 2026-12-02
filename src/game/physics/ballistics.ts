import type { GameConfig, Vec3 } from '@/types/game'

/* To'p aerodinamikasi va trayektoriya bashorati.
   Bu funksiyalar vizual animatsiyadan mustaqil: haqiqiy simulyatsiyada Rapier jismiga,
   testlarda va darvozabon bashoratida esa oddiy sonlarga qo'llanadi. */

type BallConfig = GameConfig['ball']

/** Rapier RigidBody'ning biz ishlatadigan qismi (testlarda soxta jism bilan almashtiriladi) */
export interface BallBody {
  translation(): Vec3
  linvel(): Vec3
  angvel(): Vec3
  setLinvel(v: Vec3, wake: boolean): void
  setAngvel(v: Vec3, wake: boolean): void
}

/** Havo qarshiligi (kvadratik) + Magnus kuchi (aylanish to'pni buradi) → tezlanish */
export function aeroAcceleration(v: Vec3, w: Vec3, ball: BallConfig, out: Vec3): Vec3 {
  const speed = Math.hypot(v.x, v.y, v.z)
  const k = ball.drag * speed
  out.x = -k * v.x + ball.magnus * (w.y * v.z - w.z * v.y)
  out.y = -k * v.y + ball.magnus * (w.z * v.x - w.x * v.z)
  out.z = -k * v.z + ball.magnus * (w.x * v.y - w.y * v.x)
  return out
}

const acc: Vec3 = { x: 0, y: 0, z: 0 }
const vel: Vec3 = { x: 0, y: 0, z: 0 }
const spin: Vec3 = { x: 0, y: 0, z: 0 }

/** Har bir fizika qadamida to'pga qo'llanadi (og'irlik kuchi va to'qnashuvlarni Rapier hisoblaydi):
    havoda — qarshilik va Magnus; yerda — dumalash qarshiligi; to'rda — energiya yutilishi;
    aylanishning so'nishi. */
export function applyBallForces(body: BallBody, ball: BallConfig, dt: number, inNet = false) {
  const p = body.translation()
  const v = body.linvel()
  const w = body.angvel()
  const speed = Math.hypot(v.x, v.y, v.z)
  if (speed < 1e-4) return

  aeroAcceleration(v, w, ball, acc)
  vel.x = v.x + acc.x * dt
  vel.y = v.y + acc.y * dt
  vel.z = v.z + acc.z * dt

  // To'r to'pning energiyasini yutadi
  if (inNet) {
    const absorb = Math.exp(-7 * dt)
    vel.x *= absorb
    vel.y = vel.y > 0 ? vel.y * absorb : vel.y
    vel.z *= absorb
  }

  const grounded = p.y < ball.radius + 0.03 && Math.abs(v.y) < 1.2
  if (grounded) {
    const h = Math.hypot(vel.x, vel.z)
    const loss = ball.rollingFriction * dt
    const scale = h <= loss ? 0 : (h - loss) / h
    vel.x *= scale
    vel.z *= scale
  }
  body.setLinvel(vel, true)

  const decay = Math.exp(-(grounded ? ball.spinDecay * 1.5 : ball.spinDecay) * dt)
  spin.x = w.x * decay
  // Yerda vertikal o'q atrofidagi aylanish (kurl) tez so'nadi
  spin.y = w.y * (grounded ? Math.exp(-6 * dt) : decay)
  spin.z = w.z * decay
  body.setAngvel(spin, true)
}

export interface FlightState {
  p: Vec3
  v: Vec3
  w: Vec3
}

/** Bitta qadam: og'irlik + qarshilik + Magnus + yerdan sakrash. Rapier'siz, soddalashtirilgan
    model — bashorat (darvozabon, nishon belgisi) va testlar uchun. */
export function stepFlight(s: FlightState, ball: BallConfig, gravity: number, dt: number) {
  aeroAcceleration(s.v, s.w, ball, acc)
  s.v.x += acc.x * dt
  s.v.y += (acc.y - gravity) * dt
  s.v.z += acc.z * dt
  s.p.x += s.v.x * dt
  s.p.y += s.v.y * dt
  s.p.z += s.v.z * dt

  if (s.p.y < ball.radius) {
    s.p.y = ball.radius
    s.v.y = Math.abs(s.v.y) > 1.2 ? -s.v.y * 0.55 : 0
    const h = Math.hypot(s.v.x, s.v.z)
    const loss = ball.rollingFriction * dt
    const scale = h <= loss ? 0 : (h - loss) / h
    s.v.x *= scale
    s.v.z *= scale
  }
}

export interface Prediction {
  /** Tekislikka yetdimi (yetmasa — oxirgi nuqta qaytariladi) */
  reached: boolean
  t: number
  x: number
  y: number
  z: number
}

const NO_SPIN: Vec3 = { x: 0, y: 0, z: 0 }

/** To'pning hozirgi holati va tezligidan kelib chiqib, u `toX` tekisligini qachon va qayerda
    kesib o'tishini taxmin qiladi. Darvozabon faqat shu — ko'rib turgan ma'lumotdan foydalanadi
    (aylanishni hisobga olmaydi, shuning uchun burilgan zarbalarda xato qilishi mumkin). */
export function predictBall(
  p: Vec3,
  v: Vec3,
  ball: BallConfig,
  gravity: number,
  { toX, maxTime = 3, dt = 1 / 60, spin = NO_SPIN }: { toX: number; maxTime?: number; dt?: number; spin?: Vec3 },
): Prediction {
  const s: FlightState = { p: { ...p }, v: { ...v }, w: { ...spin } }
  const forward = toX >= p.x ? 1 : -1
  let t = 0
  while (t < maxTime) {
    const px = s.p.x
    const py = s.p.y
    const pz = s.p.z
    stepFlight(s, ball, gravity, dt)
    if ((s.p.x - toX) * forward >= 0) {
      const f = Math.abs(s.p.x - px) < 1e-6 ? 0 : (toX - px) / (s.p.x - px)
      return { reached: true, t: t + f * dt, x: toX, y: py + (s.p.y - py) * f, z: pz + (s.p.z - pz) * f }
    }
    t += dt
    if (Math.abs(s.v.x) < 0.05 && Math.abs(s.v.y) < 0.05 && Math.abs(s.v.z) < 0.05) break
  }
  return { reached: false, t, x: s.p.x, y: s.p.y, z: s.p.z }
}
