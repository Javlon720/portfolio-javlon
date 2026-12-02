import { describe, expect, it } from 'vitest'
import { youtubeId } from './youtube'

describe('youtubeId', () => {
  it('ID ning o`zini qabul qiladi', () => {
    expect(youtubeId('-Fp0aTedjwI')).toBe('-Fp0aTedjwI')
  })
  it('turli ko`rinishdagi linklardan ID ni oladi', () => {
    expect(youtubeId('https://www.youtube.com/watch?v=-Fp0aTedjwI')).toBe('-Fp0aTedjwI')
    expect(youtubeId('https://www.youtube.com/watch?v=-Fp0aTedjwI&list=PL123&t=42s')).toBe('-Fp0aTedjwI')
    expect(youtubeId('https://youtu.be/-Fp0aTedjwI?si=abc')).toBe('-Fp0aTedjwI')
    expect(youtubeId('https://music.youtube.com/watch?v=-Fp0aTedjwI')).toBe('-Fp0aTedjwI')
    expect(youtubeId('https://m.youtube.com/shorts/-Fp0aTedjwI')).toBe('-Fp0aTedjwI')
    expect(youtubeId('https://www.youtube.com/embed/-Fp0aTedjwI')).toBe('-Fp0aTedjwI')
    expect(youtubeId('  https://youtu.be/-Fp0aTedjwI  ')).toBe('-Fp0aTedjwI')
  })
  it('noto`g`ri qiymatda null qaytaradi', () => {
    expect(youtubeId('')).toBeNull()
    expect(youtubeId('salom')).toBeNull()
    expect(youtubeId('https://example.com/watch?v=-Fp0aTedjwI')).toBeNull()
    expect(youtubeId('https://www.youtube.com/watch?v=qisqa')).toBeNull()
  })
})
