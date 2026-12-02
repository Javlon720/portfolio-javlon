/* Portfolio kontentining tiplari. Qiymatlar — src/config/portfolio.config.ts da. */

export type HairStyle = 'short' | 'fade' | 'curly' | 'bald'

export interface Skill {
  /** To'liq nom (statistika paneli) */
  label: string
  /** FIFA kartadagi 3 harfli qisqartma */
  short: string
  /** 0–100, o'z-o'zini baholash */
  value: number
}

/** Texnologiya kartasi. `icon` — src/components/ui/TechIcon.tsx dagi kalit */
export interface SkillCard {
  name: string
  icon: string
  category: 'Language' | 'Frontend' | 'Backend' | 'Database' | 'DevOps' | 'Design'
  /** Qisqa izoh: nima uchun ishlataman */
  note: string
  /** Ixtiyoriy daraja (0–100). Berilmasa — ko'rsatkich chizilmaydi */
  level?: number
}

export interface Project {
  id: string
  year: string
  title: string
  description: string
  /** Asosiy rasm: public/ papkadagi fayl yoki null — null bo'lsa poster avtomatik chiziladi */
  image: string | null
  /** Qo'shimcha skrinshotlar (public/ dagi fayllar). Bo'sh bo'lishi mumkin */
  screenshots?: string[]
  /** Asosiy imkoniyatlar ro'yxati (kengaytirilgan kartada) */
  features?: string[]
  tags: string[]
  live: string | null
  github: string | null
}

export interface CareerItem {
  /** 'work' — ish joyi, 'education' — ta'lim */
  kind?: 'work' | 'education'
  /** Katta yozuv — jamoa (kompaniya) qisqa nomi */
  club: string
  /** To'liq nom va ixtiyoriy havola */
  company: string
  url: string | null
  /** Lavozim(lar) */
  title: string
  /** Davr, masalan '2024 — 2025'. Bo'sh qoldirilsa ko'rsatilmaydi */
  period?: string
  text: string
  responsibilities?: string[]
  achievements?: string[]
  tags: string[]
  /** Hozir ham shu yerda ishlaymanmi */
  current?: boolean
}

export interface PortfolioConfig {
  player: {
    firstName: string
    fullName: string
    /** Forma orqasidagi yozuv */
    jerseyName: string
    number: number
    /** FIFA kartadagi umumiy reyting (o'z-o'zini baholash) */
    rating: number
    position: string
    positionShort: string
    nation: string
    location: string
    available: boolean
  }
  avatar: {
    /** Yuz rasmi: public/ papkadagi fayl ('/me.jpg') yoki null */
    photo: string | null
    /** Rasmni yuzga moslash: kattalashtirish va vertikal siljitish */
    faceZoom: number
    faceOffsetY: number
    /** Tayyor 3D avatar (.glb). Berilsa, protsedura o'yinchi o'rniga shu model yuklanadi */
    modelUrl: string | null
    /** .glb ichidagi animatsiya kliplari nomlari (bo'lsa, AnimationMixer ishlatiladi) */
    modelClips?: { idle?: string; run?: string; kick?: string; celebrate?: string }
    /** Rasm bo'lmaganda ishlatiladigan teri va soch rangi */
    skinTone: string
    hairColor: string
    hairStyle: HairStyle
  }
  kit: {
    shirt: string
    accent: string
    trim: string
    detail: string
    shorts: string
    socks: string
    boots: string
  }
  game: {
    /** false bo'lsa mini-o'yin o'tkazib yuboriladi va sayt to'g'ridan-to'g'ri portfolio bilan ochiladi */
    enabled: boolean
  }
  hero: {
    greeting: string
    roles: string[]
    tagline: string
    intro: string
  }
  /** O'yinchi biografiyasi (About) */
  bio: {
    headline: string
    paragraphs: string[]
    /** Qisqa faktlar jadvali */
    facts: { label: string; value: string }[]
    /** Tillar. `level` bo'sh bo'lsa faqat nom ko'rsatiladi */
    languages: { name: string; level: string }[]
    goals: string
  }
  career: CareerItem[]
  skills: Skill[]
  skillCards: SkillCard[]
  stack: { group: string; items: string[] }[]
  projects: Project[]
  trophies: { id: string; kind: 'cup' | 'medal' | 'star' | 'shield'; title: string; value: string; caption: string; items: string[] }[]
  contact: {
    headline: string
    text: string
    /** Forma yuboriladigan manzil (masalan Formspree URL). null bo'lsa xat mijozida (mailto) ochiladi */
    formEndpoint: string | null
  }
  socials: {
    github: string
    linkedin: string
    email: string
    telegram: string | null
    /** Qo'shimcha havolalar (portfolio, blog va h.k.) */
    links?: { label: string; url: string }[]
  }
}

/** Eski nom — mavjud importlar uchun */
export type SiteConfig = PortfolioConfig
