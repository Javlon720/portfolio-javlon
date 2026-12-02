'use client'

import { useEffect, useRef, useState } from 'react'
import { animate, motion, useInView } from 'framer-motion'
import { useSite } from '@/lib/store'
import { FadeUp, SectionHeading } from '@/components/ui/Reveal'
import { TechIcon } from '@/components/ui/TechIcon'
import type { SkillCard } from '@/types/portfolio'

/* Ko'nikmalar — FIFA atributlari uslubida: aylana ko'rsatkichlar, progress chiziqlar va
   brend logotipli texnologiya kartalari. Qiymatlar portfolio.config.ts da tahrirlanadi. */

/** Ko'ringanda 0 dan qiymatgacha sanaydigan raqam */
function Counter({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '-10% 0px' })
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!inView) return
    const controls = animate(0, value, { duration: 1.6, ease: [0.2, 0.8, 0.2, 1], onUpdate: (v) => setN(Math.round(v)) })
    return () => controls.stop()
  }, [inView, value])
  return <span ref={ref}>{n}</span>
}

/** Aylana ko'rsatkich (FIFA atribut halqasi) */
function Gauge({ value, label, short, delay }: { value: number; label: string; short: string; delay: number }) {
  const R = 44
  const length = 2 * Math.PI * R
  return (
    <div className="glass flex flex-col items-center rounded-3xl px-4 py-6">
      <div className="relative h-32 w-32">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={R} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="5" />
          <motion.circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke="url(#gauge-gradient)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={length}
            initial={{ strokeDashoffset: length }}
            whileInView={{ strokeDashoffset: length * (1 - value / 100) }}
            viewport={{ once: true, margin: '-10% 0px' }}
            transition={{ duration: 1.6, delay, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ filter: 'drop-shadow(0 0 6px rgb(25 195 230 / 0.6))' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="display text-5xl text-chalk">
            <Counter value={value} />
          </span>
          <span className="label text-[0.55rem] text-uz">{short}</span>
        </div>
      </div>
      <p className="mt-4 text-center font-display text-xl font-bold uppercase italic tracking-wide">{label}</p>
    </div>
  )
}

function SkillTile({ card }: { card: SkillCard }) {
  return (
    <motion.div
      className="glass group relative h-full overflow-hidden rounded-2xl p-5"
      whileHover={{ y: -6 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
    >
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-uz/10 blur-2xl transition-opacity duration-500 group-hover:opacity-100 md:opacity-0" />
      <div className="relative flex items-start justify-between">
        <TechIcon name={card.icon} className="h-10 w-10" />
        <span className="label rounded-full border border-line px-2.5 py-1 text-[0.52rem] text-mute">{card.category}</span>
      </div>
      <p className="relative mt-5 font-display text-2xl font-bold uppercase italic leading-none">{card.name}</p>
      <p className="relative mt-2 text-sm leading-snug text-mute">{card.note}</p>
      {card.level !== undefined && (
        <div className="relative mt-4 h-1.5 overflow-hidden rounded-full bg-white/[0.07]" role="img" aria-label={`${card.name}: ${card.level} out of 100`}>
          <motion.div
            className="h-full rounded-full bg-uz"
            initial={{ width: 0 }}
            whileInView={{ width: `${card.level}%` }}
            viewport={{ once: true }}
            transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }}
          />
        </div>
      )}
    </motion.div>
  )
}

export function Skills() {
  const { site } = useSite()

  return (
    <section id="skills" className="relative overflow-hidden bg-ink px-5 py-28 md:px-10 md:py-40">
      <svg width="0" height="0" className="absolute" aria-hidden>
        <defs>
          <linearGradient id="gauge-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#0099b5" />
            <stop offset="0.6" stopColor="#19c3e6" />
            <stop offset="1" stopColor="#1eb53a" />
          </linearGradient>
        </defs>
      </svg>

      <div className="relative mx-auto max-w-[1300px]">
        <SectionHeading index="02" kicker="Player statistics" title="Attributes" />

        {/* Asosiy atributlar: aylana ko'rsatkichlar */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {site.skills.map((s, i) => (
            <FadeUp key={s.label} delay={i * 0.08}>
              <Gauge value={s.value} label={s.label} short={s.short} delay={0.1 + i * 0.08} />
            </FadeUp>
          ))}
        </div>

        {/* Xuddi shu qiymatlar — chiziqli ko'rinishda */}
        <ul className="mt-10 grid gap-x-12 gap-y-5 md:grid-cols-2">
          {site.skills.map((s, i) => (
            <FadeUp key={s.label} delay={i * 0.05}>
              <li>
                <div className="flex items-end justify-between">
                  <span className="label text-chalk/80">{s.label}</span>
                  <span className="font-display text-2xl font-bold italic text-uz">{s.value}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.07]">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-uzdeep via-uz to-grass shadow-[0_0_18px_var(--color-uz)]"
                    initial={{ width: 0 }}
                    whileInView={{ width: `${s.value}%` }}
                    viewport={{ once: true, margin: '-10% 0px' }}
                    transition={{ duration: 1.5, delay: 0.1 + i * 0.06, ease: [0.2, 0.8, 0.2, 1] }}
                  />
                </div>
              </li>
            </FadeUp>
          ))}
        </ul>
        <p className="mt-4 text-xs text-mute">Self-assessed attributes, FIFA-style — not certified scores.</p>

        {/* Texnologiya kartalari */}
        <FadeUp className="mt-20">
          <p className="label text-uz">Starting eleven</p>
          <h3 className="mt-2 font-display text-4xl font-bold uppercase italic md:text-5xl">Technologies I play with</h3>
        </FadeUp>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {site.skillCards.map((card, i) => (
            <FadeUp key={card.name} delay={(i % 4) * 0.06} className="h-full">
              <SkillTile card={card} />
            </FadeUp>
          ))}
        </div>

        {/* To'liq tarkib */}
        <FadeUp className="mt-16">
          <p className="label text-mute">Full squad</p>
        </FadeUp>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {site.stack.map((g, i) => (
            <FadeUp key={g.group} delay={(i % 4) * 0.05}>
              <div className="h-full rounded-2xl border border-line p-5">
                <p className="label text-uz">{g.group}</p>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {g.items.map((item) => (
                    <li key={item} className="rounded-md bg-white/[0.06] px-2.5 py-1 text-[0.8rem] text-chalk/85">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  )
}
