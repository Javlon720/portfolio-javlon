import { Braces, Code2 } from 'lucide-react'
import {
  siCss,
  siDocker,
  siExpress,
  siFastify,
  siFigma,
  siGit,
  siHtml5,
  siJavascript,
  siMongodb,
  siMysql,
  siNestjs,
  siNextdotjs,
  siNginx,
  siNodedotjs,
  siPhp,
  siPostgresql,
  siPrisma,
  siReact,
  siTailwindcss,
  siTypescript,
  siVite,
  siWordpress,
  type SimpleIcon,
} from 'simple-icons'

/* Texnologiya logotiplari (simple-icons — rasmiy brend belgilari va ranglari).
   portfolio.config.ts → skillCards[].icon shu yerdagi kalitlardan biri bo'ladi.
   Logotipi yo'q tushunchalar (masalan REST API) uchun neytral belgi ishlatiladi. */

const ICONS: Record<string, SimpleIcon> = {
  javascript: siJavascript,
  typescript: siTypescript,
  react: siReact,
  nextjs: siNextdotjs,
  nodejs: siNodedotjs,
  nestjs: siNestjs,
  express: siExpress,
  fastify: siFastify,
  postgresql: siPostgresql,
  mysql: siMysql,
  mongodb: siMongodb,
  prisma: siPrisma,
  docker: siDocker,
  nginx: siNginx,
  git: siGit,
  figma: siFigma,
  html5: siHtml5,
  css: siCss,
  tailwind: siTailwindcss,
  vite: siVite,
  wordpress: siWordpress,
  php: siPhp,
}

/** Qorong'i fonda ko'rinmaydigan to'q brend ranglari oq bilan almashtiriladi */
function readable(hex: string) {
  const n = parseInt(hex, 16)
  const luminance = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  return luminance < 0.32 ? '#f3f6fa' : `#${hex}`
}

export function TechIcon({ name, className }: { name: string; className?: string }) {
  const icon = ICONS[name]
  if (!icon) {
    const Fallback = name === 'api' ? Braces : Code2
    return <Fallback className={className} strokeWidth={1.6} color="var(--color-uz)" aria-hidden />
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill={readable(icon.hex)} role="img" aria-label={icon.title}>
      <path d={icon.path} />
    </svg>
  )
}
