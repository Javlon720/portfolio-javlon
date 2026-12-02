/* Takror (replay) uchun halqasimon bufer: har bir fizika qadamida o'yinchi, to'p va
   darvozabonning holati yozib boriladi; takrorda kadrlar orasida interpolyatsiya qilinadi. */

export interface ReplayFrame {
  /** Oddiy sonlar: chiziqli interpolyatsiya qilinadi */
  values: Float32Array
  /** Burchaklar (radian): eng qisqa yoy bo'ylab interpolyatsiya qilinadi */
  angles: Float32Array
  /** Kvaternionlar (4 tadan): normallashtirilgan chiziqli interpolyatsiya */
  quats: Float32Array
}

export class ReplayRecorder {
  private frames: ReplayFrame[] = []
  private head = 0
  private count = 0

  constructor(
    readonly capacity: number,
    private readonly sizes: { values: number; angles: number; quats: number },
  ) {
    for (let i = 0; i < capacity; i++) this.frames.push(this.blank())
  }

  private blank(): ReplayFrame {
    return {
      values: new Float32Array(this.sizes.values),
      angles: new Float32Array(this.sizes.angles),
      quats: new Float32Array(this.sizes.quats * 4),
    }
  }

  get length() {
    return this.count
  }

  clear() {
    this.head = 0
    this.count = 0
  }

  /** Yozish uchun navbatdagi kadrni qaytaradi (to'ldirish — chaqiruvchida) */
  next(): ReplayFrame {
    const frame = this.frames[this.head]
    this.head = (this.head + 1) % this.capacity
    this.count = Math.min(this.count + 1, this.capacity)
    return frame
  }

  /** index: 0 — eng eski saqlangan kadr, length−1 — eng yangi */
  private at(index: number): ReplayFrame {
    const start = (this.head - this.count + this.capacity) % this.capacity
    return this.frames[(start + Math.max(0, Math.min(this.count - 1, index))) % this.capacity]
  }

  /** Kasr indeks bo'yicha interpolyatsiya qilingan kadr */
  sample(index: number, out: ReplayFrame): ReplayFrame {
    const i = Math.floor(index)
    const f = index - i
    const a = this.at(i)
    const b = this.at(i + 1)
    for (let k = 0; k < a.values.length; k++) out.values[k] = a.values[k] + (b.values[k] - a.values[k]) * f
    for (let k = 0; k < a.angles.length; k++) {
      const d = Math.atan2(Math.sin(b.angles[k] - a.angles[k]), Math.cos(b.angles[k] - a.angles[k]))
      out.angles[k] = a.angles[k] + d * f
    }
    for (let k = 0; k < a.quats.length; k += 4) {
      // Qisqa yo'l: nuqta ko'paytmasi manfiy bo'lsa ishorani almashtiramiz
      const dot = a.quats[k] * b.quats[k] + a.quats[k + 1] * b.quats[k + 1] + a.quats[k + 2] * b.quats[k + 2] + a.quats[k + 3] * b.quats[k + 3]
      const sign = dot < 0 ? -1 : 1
      let len = 0
      for (let c = 0; c < 4; c++) {
        const v = a.quats[k + c] + (sign * b.quats[k + c] - a.quats[k + c]) * f
        out.quats[k + c] = v
        len += v * v
      }
      len = Math.sqrt(len) || 1
      for (let c = 0; c < 4; c++) out.quats[k + c] /= len
    }
    return out
  }

  createFrame(): ReplayFrame {
    return this.blank()
  }
}
