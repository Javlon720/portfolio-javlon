'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, Check, Maximize2, X } from 'lucide-react'
import type { Project } from '@/types/portfolio'
import { getLenis } from '@/lib/scroll'
import { useSite } from '@/lib/store'
import { FadeUp, SectionHeading } from '@/components/ui/Reveal'
import { TiltCard } from '@/components/ui/TiltCard'
import { GithubIcon } from '@/components/ui/Icons'

/* Loyihalar — futbol kartalari. Karta bosilganda kengayadi: to'liq tavsif, asosiy
   imkoniyatlar, skrinshotlar, texnologiyalar va havolalar. Ma'lumot portfolio.config.ts dan. */

const HUES = [190, 135, 205, 160, 348]

/** Rasm berilmagan loyiha uchun avtomatik poster (soxta skrinshot emas — tipografik muqova) */
function Poster({ project, index }: { project: Project; index: number }) {
  const hue = HUES[index % HUES.length]
  const initials = project.title
    .split(/[\s—-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden"
      style={{ background: `linear-gradient(140deg, hsl(${hue} 80% 22%), hsl(${hue + 30} 70% 8%))` }}
    >
      <div className="pitch-lines absolute inset-0 opacity-80" />
      <div className="absolute h-40 w-40 rounded-full border border-white/15" />
      <span className="display relative text-8xl text-white/90 drop-shadow-[0_0_30px_rgb(255_255_255/0.25)]">{initials}</span>
    </div>
  )
}

function Cover({ project, index, className }: { project: Project; index: number; className?: string }) {
  return project.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={project.image} alt={`${project.title} screenshot`} loading="lazy" className={className} />
  ) : (
    <Poster project={project} index={index} />
  )
}

function Links({ project }: { project: Project }) {
  return (
    <div className="flex flex-wrap gap-3">
      {project.live && (
        <a
          href={project.live}
          target="_blank"
          rel="noreferrer"
          data-cursor="Open"
          onClick={(e) => e.stopPropagation()}
          className="label flex items-center gap-2 rounded-full bg-chalk px-5 py-3 font-medium text-ink transition-colors hover:bg-uz"
        >
          Live demo <ArrowUpRight size={14} />
        </a>
      )}
      {project.github ? (
        <a
          href={project.github}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="label flex items-center gap-2 rounded-full border border-line px-5 py-3 text-chalk transition-colors hover:border-uz hover:text-uz"
        >
          <GithubIcon className="h-4 w-4" /> GitHub
        </a>
      ) : (
        <span className="label flex items-center gap-2 rounded-full border border-line/60 px-5 py-3 text-mute" title="Client project — the repository is private">
          <GithubIcon className="h-4 w-4" /> Private repo
        </span>
      )}
    </div>
  )
}

function ProjectCard({ project, index, onOpen }: { project: Project; index: number; onOpen: () => void }) {
  return (
    <TiltCard max={7} className="rounded-[1.75rem]">
      <motion.article
        layoutId={`project-${project.id}`}
        className="glass flex h-full flex-col overflow-hidden rounded-[1.75rem] transition-colors duration-500 group-hover:border-uz/50"
      >
        <button
          onClick={onOpen}
          data-cursor="View"
          aria-label={`Open details for ${project.title}`}
          className="relative block aspect-[16/10] w-full overflow-hidden text-left"
        >
          <Cover project={project} index={index} className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-t from-night via-transparent to-transparent" />
          <div className="absolute left-4 top-4 flex items-center gap-2">
            <span className="display flex h-12 w-12 items-center justify-center rounded-xl bg-ink/80 text-2xl text-uz backdrop-blur">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className="label rounded-full bg-ink/80 px-3 py-1.5 text-[0.6rem] text-chalk backdrop-blur">Season {project.year}</span>
          </div>
          <span className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-ink/80 text-chalk opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
            <Maximize2 size={15} />
          </span>
        </button>

        <div className="flex flex-1 flex-col p-6 md:p-7">
          <h3 className="font-display text-3xl font-bold uppercase italic leading-[0.95] md:text-4xl">{project.title}</h3>
          <p className="mt-3 line-clamp-3 flex-1 text-[0.95rem] leading-relaxed text-mute">{project.description}</p>
          <ul className="mt-5 flex flex-wrap gap-1.5">
            {project.tags.map((t) => (
              <li key={t} className="label rounded-full border border-line px-3 py-1.5 text-[0.58rem] text-chalk/80">
                {t}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <Links project={project} />
            <button onClick={onOpen} className="label text-uz underline-offset-4 hover:underline">
              Match report
            </button>
          </div>
        </div>
      </motion.article>
    </TiltCard>
  )
}

/** Kengaytirilgan karta (modal) */
function ProjectModal({ project, index, onClose }: { project: Project; index: number; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null)
  const shots = [project.image, ...(project.screenshots ?? [])].filter((s): s is string => !!s)
  const [shot, setShot] = useState(0)

  useEffect(() => {
    // Orqa fon skroll bo'lmaydi; Escape yopadi; fokus modalga o'tadi
    getLenis()?.stop()
    close.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      getLenis()?.start()
    }
  }, [onClose])

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/80 p-0 backdrop-blur-md md:items-center md:p-8"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.article
        layoutId={`project-${project.id}`}
        role="dialog"
        aria-modal="true"
        aria-label={project.title}
        data-lenis-prevent
        className="relative max-h-[92svh] w-full max-w-5xl overflow-y-auto rounded-t-[1.75rem] border border-line bg-night md:rounded-[1.75rem]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          ref={close}
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-ink/80 text-chalk backdrop-blur hover:text-uz"
        >
          <X size={18} />
        </button>

        <div className="grid md:grid-cols-[1.15fr_1fr]">
          <div className="flex flex-col bg-ink">
            <div className="aspect-[16/10] overflow-hidden md:aspect-auto md:min-h-[26rem] md:flex-1">
              {shots.length ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shots[shot]} alt={`${project.title} — screenshot ${shot + 1}`} className="h-full w-full object-cover object-top" />
              ) : (
                <Poster project={project} index={index} />
              )}
            </div>
            {shots.length > 1 && (
              <ul className="flex gap-2 overflow-x-auto p-3">
                {shots.map((s, i) => (
                  <li key={s}>
                    <button
                      onClick={() => setShot(i)}
                      aria-label={`Screenshot ${i + 1}`}
                      aria-pressed={i === shot}
                      className={`block h-14 w-24 overflow-hidden rounded-lg border ${i === shot ? 'border-uz' : 'border-line opacity-60 hover:opacity-100'}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s} alt="" className="h-full w-full object-cover object-top" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="p-6 md:p-9">
            <p className="label text-uz">
              Match {String(index + 1).padStart(2, '0')} · Season {project.year}
            </p>
            <h3 className="mt-3 font-display text-4xl font-bold uppercase italic leading-[0.95] md:text-5xl">{project.title}</h3>
            <p className="mt-4 leading-relaxed text-chalk/75">{project.description}</p>

            {!!project.features?.length && (
              <>
                <p className="label mt-7 text-mute">Key features</p>
                <ul className="mt-3 space-y-2">
                  {project.features.map((f) => (
                    <li key={f} className="flex gap-3 text-sm text-chalk/85">
                      <Check size={16} className="mt-0.5 shrink-0 text-grass" />
                      {f}
                    </li>
                  ))}
                </ul>
              </>
            )}

            <p className="label mt-7 text-mute">Technologies</p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {project.tags.map((t) => (
                <li key={t} className="label rounded-full border border-line px-3 py-1.5 text-[0.58rem] text-chalk/80">
                  {t}
                </li>
              ))}
            </ul>

            <div className="mt-8">
              <Links project={project} />
            </div>
          </div>
        </div>
      </motion.article>
    </motion.div>
  )
}

export function Projects() {
  const { site } = useSite()
  const [open, setOpen] = useState<string | null>(null)
  const index = site.projects.findIndex((p) => p.id === open)

  return (
    <section id="projects" className="relative bg-night px-5 py-28 md:px-10 md:py-40">
      <div className="mx-auto max-w-[1300px]">
        <SectionHeading index="03" kicker="Match highlights" title="Selected projects" />
        <div className="grid gap-7 md:grid-cols-2">
          {site.projects.map((p, i) => (
            <FadeUp key={p.id} delay={(i % 2) * 0.1}>
              <ProjectCard project={p} index={i} onOpen={() => setOpen(p.id)} />
            </FadeUp>
          ))}
        </div>
      </div>
      <AnimatePresence>{index >= 0 && <ProjectModal project={site.projects[index]} index={index} onClose={() => setOpen(null)} />}</AnimatePresence>
    </section>
  )
}
