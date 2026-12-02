import type { GameConfig } from '@/types/game'

/* Fizika dunyosining yagona ta'rifi: yer, maydon devorlari, darvoza ustunlari, to'sin,
   to'r va gol sensori. Bu ro'yxatdan sahna (React komponentlari) ham, testlar (toza Rapier
   dunyosi) ham foydalanadi — shuning uchun testda tekshirilgan narsa o'yindagi bilan bir xil. */

export type ColliderRole = 'ground' | 'wall' | 'post' | 'crossbar' | 'net' | 'goalSensor'

export interface ColliderSpec {
  id: string
  role: ColliderRole
  shape: 'box' | 'cylinder'
  /** box: yarim o'lchamlar [x, y, z]; cylinder: [yarimBalandlik, radius] */
  size: number[]
  position: [number, number, number]
  /** Eyler burchaklari (faqat silindr o'qini burish uchun) */
  rotation?: [number, number, number]
  restitution: number
  friction: number
  sensor?: boolean
}

/** Darvoza (+X tomonda, side = 1) yoki qarama-qarshi (side = −1) uchun kollayderlar */
export function goalColliders(cfg: GameConfig, side: 1 | -1): ColliderSpec[] {
  const { goalX, goalHalfWidth: half, goalHeight: h, goalDepth: depth, postRadius: r } = cfg.pitch
  const x = side * goalX
  const mid = x + (side * depth) / 2
  const ballR = cfg.ball.radius
  return [
    // Ustunlar va to'sin: metall — to'p kuchli qaytadi
    { id: 'post-l', role: 'post', shape: 'cylinder', size: [h / 2, r], position: [x, h / 2, -half], restitution: 0.75, friction: 0.4 },
    { id: 'post-r', role: 'post', shape: 'cylinder', size: [h / 2, r], position: [x, h / 2, half], restitution: 0.75, friction: 0.4 },
    { id: 'crossbar', role: 'crossbar', shape: 'cylinder', size: [half + r, r], position: [x, h, 0], rotation: [Math.PI / 2, 0, 0], restitution: 0.75, friction: 0.4 },
    // To'r: to'pni yumshoq to'xtatadi (qaytarmaydi)
    { id: 'net-back', role: 'net', shape: 'box', size: [0.05, h / 2 + 0.1, half + 0.1], position: [x + side * (depth + 0.05), h / 2, 0], restitution: 0, friction: 1.5 },
    { id: 'net-top', role: 'net', shape: 'box', size: [depth / 2, 0.05, half + 0.1], position: [mid + side * 0.12, h + 0.12, 0], restitution: 0, friction: 1.5 },
    { id: 'net-l', role: 'net', shape: 'box', size: [depth / 2, h / 2, 0.05], position: [mid + side * 0.12, h / 2, -half - 0.12], restitution: 0, friction: 1.5 },
    { id: 'net-r', role: 'net', shape: 'box', size: [depth / 2, h / 2, 0.05], position: [mid + side * 0.12, h / 2, half + 0.12], restitution: 0, friction: 1.5 },
    // Gol sensori: to'p markazi chiziqdan to'liq o'tganda (butun to'p chiziq ortida) kesishadi
    {
      id: 'goal-sensor',
      role: 'goalSensor',
      shape: 'box',
      size: [(depth - 2 * ballR) / 2, (h - r - ballR) / 2, half - r - ballR],
      position: [x + side * (2 * ballR + (depth - 2 * ballR) / 2), (h - r - ballR) / 2, 0],
      restitution: 0,
      friction: 0,
      sensor: true,
    },
  ]
}

/** Yer va maydon atrofidagi ko'rinmas devorlar (to'p tribunaga uchib ketmasligi uchun) */
export function pitchColliders(cfg: GameConfig): ColliderSpec[] {
  const { length, width } = cfg.pitch
  const hx = length / 2 + 4
  const hz = width / 2 + 2.5
  return [
    { id: 'ground', role: 'ground', shape: 'box', size: [hx + 12, 0.5, hz + 8], position: [0, -0.5, 0], restitution: 0.5, friction: 1.1 },
    { id: 'wall-n', role: 'wall', shape: 'box', size: [hx, 8, 0.5], position: [0, 8, -hz - 0.5], restitution: 0.3, friction: 0.6 },
    { id: 'wall-s', role: 'wall', shape: 'box', size: [hx, 8, 0.5], position: [0, 8, hz + 0.5], restitution: 0.3, friction: 0.6 },
    { id: 'wall-w', role: 'wall', shape: 'box', size: [0.5, 8, hz], position: [-hx - 0.5, 8, 0], restitution: 0.3, friction: 0.6 },
    { id: 'wall-e', role: 'wall', shape: 'box', size: [0.5, 8, hz], position: [hx + 0.5, 8, 0], restitution: 0.3, friction: 0.6 },
  ]
}

/** To'p darvoza ichidami (to'r hajmida) — to'r energiyani yutishi uchun */
export function insideGoal(cfg: GameConfig, x: number, y: number, z: number): boolean {
  const { goalX, goalHalfWidth, goalHeight, goalDepth } = cfg.pitch
  return x > goalX && x < goalX + goalDepth + 0.3 && Math.abs(z) < goalHalfWidth + 0.2 && y < goalHeight + 0.2
}

/** Gol chizig'ini to'liq kesib o'tish tekshiruvi (sensor bilan birga ikkinchi tasdiq) */
export function crossedGoalLine(cfg: GameConfig, x: number, y: number, z: number): boolean {
  const { goalX, goalHalfWidth, goalHeight, postRadius } = cfg.pitch
  const r = cfg.ball.radius
  return x > goalX + r && Math.abs(z) < goalHalfWidth - postRadius && y < goalHeight - postRadius && x < goalX + cfg.pitch.goalDepth + 0.5
}
