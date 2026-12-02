'use client'

import { motion } from 'framer-motion'
import { overall, useSite } from '@/lib/store'
import { FadeUp, SectionHeading } from '@/components/ui/Reveal'
import { TiltCard } from '@/components/ui/TiltCard'
import { UzFlag } from '@/components/ui/Icons'

/* O'yinchi profili: FIFA Ultimate Team uslubidagi karta + biografiya.
   Reyting va atributlar — portfolio.config.ts dagi o'z-o'zini baholash qiymatlari. */

/** FIFA uslubidagi o'yinchi kartasi */
export function PlayerCard() {
  const { site } = useSite()
  const { player, avatar, skills } = site
  return (
    <TiltCard max={14} cursor="Tilt" className="mx-auto w-[min(21rem,82vw)]">
      <div className="card-shield gold-surface relative aspect-[5/7.4] overflow-hidden text-[#2b1f08] shadow-2xl">
        {/* Yaltirash */}
        <div className="pointer-events-none absolute inset-y-0 w-1/3 bg-white/40 blur-xl [animation:sheen_5s_ease-in-out_infinite]" />
        <div className="card-shield absolute inset-[7px] border border-[#6d4f12]/35" />

        <div className="relative flex h-[52%] px-[11%] pt-[13%]">
          <div className="flex flex-col items-center">
            <span className="display text-6xl not-italic leading-none">{overall(site)}</span>
            <span className="font-display text-xl font-bold uppercase leading-tight">{player.positionShort}</span>
            <span className="my-2 h-px w-8 bg-[#2b1f08]/40" />
            <UzFlag className="h-5 w-9 rounded-[2px] shadow" />
            <span className="mt-2 flex h-8 w-8 items-center justify-center rounded-full bg-[#2b1f08] font-display text-sm font-bold text-[#f0d892]">
              {player.number}
            </span>
          </div>
          <div className="relative ml-2 flex-1 self-end">
            {avatar.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatar.photo}
                alt={player.fullName}
                className="aspect-square w-full rounded-full object-cover shadow-[0_10px_30px_rgb(60_40_0/0.5)] ring-2 ring-[#2b1f08]/30"
                style={{ objectPosition: `50% ${50 - avatar.faceOffsetY * 30}%` }}
              />
            ) : (
              <div className="flex aspect-square w-full items-center justify-center rounded-full bg-[#2b1f08]/85 shadow-[0_10px_30px_rgb(60_40_0/0.5)]">
                <span className="display text-7xl text-[#f0d892]">{player.firstName.charAt(0)}</span>
              </div>
            )}
          </div>
        </div>

        <div className="relative px-[11%] text-center">
          <p className="display border-b border-[#2b1f08]/30 pb-1.5 pt-3 text-4xl not-italic tracking-wide">{player.jerseyName}</p>
          <ul className="mx-auto mt-3 grid w-fit grid-cols-2 gap-x-7 gap-y-0.5 text-left">
            {skills.slice(0, 6).map((s) => (
              <li key={s.short} className="flex items-baseline gap-2 font-display text-[1.35rem] leading-tight">
                <b className="w-7 font-extrabold tabular-nums">{s.value}</b>
                <span className="font-semibold uppercase tracking-wide opacity-80">{s.short}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </TiltCard>
  )
}

export function Profile() {
  const { site } = useSite()
  const { player, bio } = site

  return (
    <section id="profile" className="relative overflow-hidden bg-night px-5 py-28 md:px-10 md:py-40">
      <div className="pointer-events-none absolute left-[18%] top-24 h-[520px] w-[720px] -translate-x-1/2 bg-[radial-gradient(closest-side,rgb(233_196_106/0.13),transparent)]" />
      <div className="relative mx-auto max-w-[1300px]">
        <SectionHeading index="01" kicker="Player profile" title="The player" />

        <div className="grid items-start gap-16 lg:grid-cols-[minmax(0,24rem)_1fr] lg:gap-20">
          <div>
            {/* Karta "ochiladi": yon tomondan aylanib chiqadi */}
            <motion.div
              style={{ perspective: 1200 }}
              initial={{ opacity: 0, rotateY: -70, y: 40 }}
              whileInView={{ opacity: 1, rotateY: 0, y: 0 }}
              viewport={{ once: true, margin: '-15% 0px' }}
              transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <PlayerCard />
            </motion.div>
            <FadeUp delay={0.3}>
              <dl className="mx-auto mt-8 grid max-w-xs grid-cols-3 gap-3 text-center">
                {[
                  ['Name', player.fullName],
                  ['Position', player.positionShort],
                  ['Country', player.nation],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="label text-[0.55rem] text-mute">{k}</dt>
                    <dd className="mt-1 text-sm font-semibold text-chalk">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-center text-xs text-mute">Rating and attributes are self-assessed.</p>
            </FadeUp>
          </div>

          {/* Biografiya */}
          <div>
            <FadeUp>
              <p className="label text-uz">Player biography</p>
              <h3 className="mt-3 font-display text-4xl font-bold uppercase italic leading-[0.95] md:text-5xl">{bio.headline}</h3>
            </FadeUp>
            <div className="mt-6 space-y-4">
              {bio.paragraphs.map((p, i) => (
                <FadeUp key={i} delay={0.05 * i}>
                  <p className="max-w-2xl leading-relaxed text-chalk/75">{p}</p>
                </FadeUp>
              ))}
            </div>

            <FadeUp delay={0.15}>
              <dl className="glass mt-9 divide-y divide-line rounded-3xl px-6 py-2">
                {bio.facts.map((f) => (
                  <div key={f.label} className="grid gap-1 py-3.5 sm:grid-cols-[10rem_1fr] sm:gap-6">
                    <dt className="label text-[0.6rem] text-mute">{f.label}</dt>
                    <dd className="text-sm font-medium text-chalk">{f.value}</dd>
                  </div>
                ))}
                <div className="grid gap-1 py-3.5 sm:grid-cols-[10rem_1fr] sm:gap-6">
                  <dt className="label text-[0.6rem] text-mute">Languages</dt>
                  <dd>
                    <ul className="flex flex-wrap gap-2">
                      {bio.languages.map((l) => (
                        <li key={l.name} className="rounded-full border border-line px-3 py-1 text-sm text-chalk">
                          {l.name}
                          {l.level && <span className="ml-2 text-mute">{l.level}</span>}
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              </dl>
            </FadeUp>

            <FadeUp delay={0.2}>
              <p className="mt-8 border-l-2 border-uz pl-5 font-display text-2xl font-semibold uppercase italic leading-tight text-chalk md:text-3xl">
                {bio.goals}
              </p>
            </FadeUp>
          </div>
        </div>
      </div>
    </section>
  )
}
