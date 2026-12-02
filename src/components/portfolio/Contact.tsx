'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { ArrowUp, ArrowUpRight, Check, Copy, Mail, Send } from 'lucide-react'
import { navigateTo } from '@/lib/scroll'
import { useSite } from '@/lib/store'
import { Magnetic } from '@/components/ui/Magnetic'
import { FadeUp, RevealText } from '@/components/ui/Reveal'
import { GithubIcon, LinkedinIcon, TelegramIcon } from '@/components/ui/Icons'

const TunnelCanvas = dynamic(() => import('@/components/portfolio/TunnelCanvas'), { ssr: false })

const input =
  'w-full rounded-xl border border-line bg-white/[0.04] px-4 py-3 text-sm text-chalk outline-none transition-colors placeholder:text-mute/70 focus:border-uz'

/** "Shartnoma" formasi. Endpoint berilgan bo'lsa — o'sha manzilga yuboradi (masalan Formspree);
    berilmagan bo'lsa — foydalanuvchining pochta dasturida tayyor xat ochadi (server kerak emas). */
function ContactForm({ email, endpoint }: { email: string; endpoint: string | null }) {
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>
    if (!endpoint) {
      const subject = encodeURIComponent(`Portfolio enquiry from ${data.name}`)
      const body = encodeURIComponent(`${data.message}\n\n— ${data.name} (${data.email})`)
      window.location.href = `mailto:${email}?subject=${subject}&body=${body}`
      setStatus('sent')
      return
    }
    setStatus('sending')
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) throw new Error(String(res.status))
      form.reset()
      setStatus('sent')
    } catch {
      setStatus('error')
    }
  }

  return (
    <form onSubmit={submit} className="glass rounded-3xl p-5 text-left md:p-7" aria-label="Contact form">
      <p className="label text-uz">Contract offer</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="sr-only">Your name</span>
          <input name="name" required autoComplete="name" placeholder="Your name" className={input} />
        </label>
        <label className="block">
          <span className="sr-only">Your email</span>
          <input name="email" type="email" required autoComplete="email" placeholder="Your email" className={input} />
        </label>
      </div>
      <label className="mt-3 block">
        <span className="sr-only">Message</span>
        <textarea name="message" required rows={4} placeholder="Tell me about the project or the role" className={`${input} resize-y`} />
      </label>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-mute" role="status">
          {status === 'sent' && (endpoint ? 'Message sent — thank you.' : 'Your mail app should open with the message ready.')}
          {status === 'error' && `Could not send. Please email ${email} directly.`}
          {status === 'idle' && !endpoint && 'Opens your mail app with the message ready to send.'}
        </p>
        <button
          type="submit"
          disabled={status === 'sending'}
          className="label flex items-center gap-2 rounded-full bg-uz px-6 py-3.5 font-medium text-ink shadow-[0_0_30px_rgb(25_195_230/0.4)] transition-transform active:scale-95 disabled:opacity-60"
        >
          {status === 'sending' ? 'Sending…' : 'Sign the deal'} <Send size={14} />
        </button>
      </div>
    </form>
  )
}

/* Stadiondan chiqish tunneli. 3D sahna faqat bo'limga yaqinlashganda yuklanadi. */
export function Contact() {
  const { site } = useSite()
  const { socials, player } = site
  const ref = useRef<HTMLElement>(null)
  const [near, setNear] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!ref.current) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setNear(true)
          io.disconnect()
        }
      },
      { rootMargin: '60% 0px' },
    )
    io.observe(ref.current)
    return () => io.disconnect()
  }, [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(socials.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard ruxsati yo'q — mailto havolasi baribir ishlaydi */
    }
  }

  const links = [
    { label: 'GitHub', href: socials.github, icon: <GithubIcon className="h-5 w-5" /> },
    { label: 'LinkedIn', href: socials.linkedin, icon: <LinkedinIcon className="h-5 w-5" /> },
    { label: 'Email', href: `mailto:${socials.email}`, icon: <Mail size={20} /> },
    ...(socials.telegram ? [{ label: 'Telegram', href: socials.telegram, icon: <TelegramIcon className="h-5 w-5" /> }] : []),
    ...(socials.links ?? []).map((l) => ({ label: l.label, href: l.url, icon: <ArrowUpRight size={18} /> })),
  ]

  return (
    <section id="contact" ref={ref} className="relative flex min-h-[100svh] flex-col overflow-hidden bg-[#03060a]">
      {near && <TunnelCanvas />}
      {/* Markaz matn uchun qoraytiriladi, tunnel harakati chetlarda ko'rinadi */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_46%,rgb(3_6_10/0.86)_0%,rgb(3_6_10/0.6)_45%,transparent_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#06080c] to-transparent" />

      <div className="relative mx-auto flex w-full max-w-[1300px] flex-1 flex-col items-center justify-center px-5 py-28 text-center md:px-10">
        <FadeUp className="label flex items-center gap-3 text-uz">
          <span className="text-mute">06</span>
          <span className="h-px w-10 bg-uz/60" />
          Join the team
        </FadeUp>

        <h2 className="display text-glow mt-6 max-w-5xl text-[clamp(3rem,9vw,8rem)]">
          <RevealText text={site.contact.headline} />
        </h2>

        <FadeUp delay={0.2}>
          <p className="mx-auto mt-6 max-w-lg leading-relaxed text-chalk/75">{site.contact.text}</p>
        </FadeUp>

        <FadeUp delay={0.3} className="mt-10">
          <div className="glass flex items-center gap-2 rounded-full py-2 pl-6 pr-2">
            <a href={`mailto:${socials.email}`} className="break-all font-mono text-sm text-chalk hover:text-uz md:text-base">
              {socials.email}
            </a>
            <button
              onClick={copy}
              aria-label="Copy email address"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-uz hover:text-ink"
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </button>
          </div>
        </FadeUp>

        <FadeUp delay={0.35} className="mt-10 w-full max-w-xl">
          <ContactForm email={socials.email} endpoint={site.contact.formEndpoint} />
        </FadeUp>

        <FadeUp delay={0.4} className="mt-8">
          <ul className="flex flex-wrap justify-center gap-4">
            {links.map((l) => (
              <li key={l.label}>
                <Magnetic strength={0.45}>
                  <a
                    href={l.href}
                    target={l.href.startsWith('mailto') ? undefined : '_blank'}
                    rel="noreferrer"
                    className="label glass group flex items-center gap-3 rounded-full px-7 py-5 text-chalk transition-all duration-300 hover:border-uz hover:bg-uz hover:text-ink hover:shadow-[0_0_50px_rgb(25_195_230/0.5)]"
                  >
                    {l.icon}
                    {l.label}
                  </a>
                </Magnetic>
              </li>
            ))}
          </ul>
        </FadeUp>
      </div>

      <footer className="relative flex flex-col items-center justify-between gap-4 border-t border-line px-5 py-6 text-xs text-mute md:flex-row md:px-10">
        <p>
          © {new Date().getFullYear()} {player.fullName} · #{player.number} · {player.location}
        </p>
        <button onClick={() => navigateTo('top')} className="label flex items-center gap-2 hover:text-uz">
          Back to pitch <ArrowUp size={13} />
        </button>
      </footer>
    </section>
  )
}
