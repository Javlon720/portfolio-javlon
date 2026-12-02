/* ===================================================================
   PORTFOLIO KONTENTI: ism, forma, ko'nikmalar, loyihalar, karyera, havolalar.
   O'yin mexanikasi va ovoz sozlamalari — yonidagi game.config.ts da.
   Ism, rasm, forma raqami, ko'nikmalar, loyihalar, ijtimoiy tarmoqlar —
   hammasini faqat shu yerni tahrirlab o'zgartirasiz.

   Jonli sinab ko'rish uchun: saytni `/?edit` bilan oching — o'ng pastda
   sozlash paneli chiqadi (o'zgarishlar brauzerda saqlanadi). Yoqqan
   variantni "Copy config" bilan nusxalab, shu faylga ko'chiring.
   =================================================================== */

import type { PortfolioConfig } from '@/types/portfolio'

export const portfolio: PortfolioConfig = {
  /* ----------------------------------------------------------------
     1. O'YINCHI (siz)
     ---------------------------------------------------------------- */
  player: {
    firstName: 'Javlon',
    fullName: 'Javlon Abdullayev',
    jerseyName: 'JAVLON',
    number: 7,
    rating: 95,
    position: 'FULL STACK DEVELOPER',
    positionShort: 'FSD',
    nation: 'Uzbekistan',
    location: 'Tashkent, Uzbekistan',
    available: true,
  },

  /* ----------------------------------------------------------------
     2. AVATAR
     photo: yuzingiz old tomondan tushgan rasmni public/me.jpg qilib
            qo'ying va shu yerga '/me.jpg' deb yozing.
     modelUrl: o'zingizning 3D skaneringiz (.glb) bo'lsa — public/ ga
            qo'yib, '/avatar.glb' deb yozing.
     ---------------------------------------------------------------- */
  avatar: {
    photo: null,
    faceZoom: 1,
    faceOffsetY: 0,
    modelUrl: null,
    skinTone: '#c8956c',
    hairColor: '#17120f',
    hairStyle: 'short',
  },

  /* ----------------------------------------------------------------
     3. FORMA (O'zbekiston bayrog'i ranglari)
     ---------------------------------------------------------------- */
  kit: {
    shirt: '#f3f6fa',
    accent: '#0099b5',
    trim: '#1eb53a',
    detail: '#ce1126',
    shorts: '#0a86a3',
    socks: '#f3f6fa',
    boots: '#101418',
  },

  /* ----------------------------------------------------------------
     O'YIN: gol urilgach portfolio ochiladi
     ---------------------------------------------------------------- */
  game: {
    enabled: true,
  },

  /* ----------------------------------------------------------------
     4. HERO MATNI
     ---------------------------------------------------------------- */
  hero: {
    greeting: "Hi, I'm",
    roles: ['Full Stack Developer', 'Backend Engineer', 'API Architect'],
    tagline: 'Building Digital Experiences',
    intro:
      'I design and ship complete products — fast APIs, solid databases and interfaces people enjoy using. Node.js, NestJS, PostgreSQL and React are my starting eleven.',
  },

  /* ----------------------------------------------------------------
     BIOGRAFIYA (About). Faqat haqiqiy ma'lumot yozing.
     languages[].level — masalan 'Native', 'JLPT N2'; bo'sh qoldirsangiz
     faqat til nomi chiqadi.
     ---------------------------------------------------------------- */
  bio: {
    headline: 'Engineer on the pitch, designer in the dressing room',
    paragraphs: [
      'I am a full stack developer and graphic designer from Tashkent, Uzbekistan. I build products end to end: the database, the API behind it and the interface people actually touch.',
      'My engine room is the JavaScript and TypeScript ecosystem — Node.js, NestJS, PostgreSQL and Prisma on the back, React on the front — with Docker, Nginx and Linux keeping it all running.',
      'Alongside code I work as a graphic designer in Photoshop, Illustrator, CorelDRAW and InDesign, which is why I care how a product looks as much as how it runs.',
      "Today I also teach programming at Najot Ta'lim, coaching the next generation of developers on the same tools I use in production.",
    ],
    facts: [
      { label: 'Position', value: 'Full Stack Developer' },
      { label: 'Second position', value: 'Graphic Designer' },
      { label: 'Based in', value: 'Tashkent, Uzbekistan' },
      { label: 'Education', value: 'Japan Digital University · Sanno University (Japan) · Uzbekistan State World Languages University' },
      { label: 'Current club', value: "Najot Ta'lim — Programming Instructor" },
    ],
    languages: [
      { name: 'Uzbek', level: 'Native' },
      { name: 'Japanese', level: '' }, // TODO: darajangizni yozing (masalan 'JLPT N2')
      { name: 'Russian', level: '' },
      { name: 'English', level: '' },
    ],
    goals: 'Next season: bigger products, harder problems and a team to build them with.',
  },

  /* ----------------------------------------------------------------
     5. KARYERA (Career Mode) — ishlagan joylar, tartib bo'yicha.
     `current: true` — hozirgi ish joyi ("Now" belgisi chiqadi).
     ---------------------------------------------------------------- */
  career: [
    {
      club: 'Beston',
      company: 'beston.uz',
      url: 'https://beston.uz/',
      title: 'Full Stack Developer',
      period: '', // TODO: davrni yozing, masalan '2025 — 2026'
      text: 'Built and maintained the official site of the Beston home appliance brand end to end — catalogue, instant search and multilingual content, from the database to the interface.',
      responsibilities: ['Category-based product catalogue', 'Algolia-powered instant search', 'Multilingual content in three languages'],
      achievements: ['Official brand site live at beston.uz'],
      tags: ['Full Stack', 'WordPress', 'PHP', 'Algolia'],
    },
    {
      club: 'JDU',
      company: 'Japan Digital University',
      url: null,
      title: 'Full Stack Developer & Graphic Designer',
      period: '',
      text: 'Two shirts at one club: developed the university’s web products as a full stack developer and designed its visual materials as a graphic designer in Adobe Photoshop, Illustrator, CorelDRAW and InDesign.',
      responsibilities: ['University web products, front to back', 'Visual materials and print design'],
      achievements: ['Played two positions: developer and designer'],
      tags: ['Full Stack', 'Graphic Design', 'Photoshop', 'Illustrator', 'CorelDRAW', 'InDesign'],
    },
    {
      club: 'Riizq',
      company: 'riizq.uz',
      url: 'https://riizq.uz/',
      title: 'Full Stack Developer',
      period: '',
      text: 'Worked across the whole stack of Riizq.uz (“Mening Fermam”), a livestock and farm management platform — APIs, database and front end.',
      responsibilities: ['REST API and data model', 'Farm management interface'],
      achievements: ['Platform live at riizq.uz with a public demo farm'],
      tags: ['Full Stack', 'Backend', 'Frontend', 'Database'],
    },
    {
      club: 'Mkka',
      company: 'mkka.uz',
      url: 'https://mkka.uz/',
      title: 'Full Stack Developer',
      period: '',
      text: 'Full stack development for Mkka.uz: server side, data layer and the user-facing application.',
      responsibilities: ['Server side and data layer', 'User-facing application'],
      tags: ['Full Stack', 'Backend', 'Frontend', 'Database'],
    },
    {
      club: 'Najot',
      company: "Najot Ta'lim",
      url: null,
      title: 'Programming Instructor',
      period: 'Present',
      text: "Currently teaching at Najot Ta'lim — passing on what I use in production every day and coaching the next generation of developers.",
      responsibilities: ['Teaching programming courses', 'Mentoring students through real projects'],
      tags: ['Teaching', 'Mentoring', 'Full Stack'],
      current: true,
    },
    // --- Ta'lim (kind: 'education' — "Academy" belgisi bilan chiqadi)
    {
      kind: 'education',
      club: 'JDU',
      company: 'Japan Digital University',
      url: null,
      title: 'Diploma',
      period: '',
      text: 'University diploma — Japan Digital University, Tashkent.',
      tags: ['Education'],
    },
    {
      kind: 'education',
      club: 'Sanno',
      company: 'Sanno University, Japan',
      url: null,
      title: 'Diploma',
      period: '',
      text: 'University diploma — Sanno University, Japan.',
      tags: ['Education'],
    },
    {
      kind: 'education',
      club: 'UzSWLU',
      company: 'Uzbekistan State World Languages University',
      url: null,
      title: 'Diploma',
      period: '',
      text: 'University diploma — Uzbekistan State World Languages University (Jahon tillari).',
      tags: ['Education'],
    },
  ],

  /* ----------------------------------------------------------------
     6. KO'NIKMALAR (FIFA karta statistikasi)
     ---------------------------------------------------------------- */
  skills: [
    { label: 'Frontend', short: 'FRO', value: 92 },
    { label: 'Backend', short: 'BAC', value: 90 },
    { label: 'Database', short: 'DAT', value: 85 },
    { label: 'Problem Solving', short: 'PRO', value: 95 },
  ],

  /* Texnologiya kartalari (brend logotiplari bilan).
     level — ixtiyoriy: o'zingiz baholab yozsangiz, aylana ko'rsatkich chiqadi. */
  skillCards: [
    { name: 'JavaScript', icon: 'javascript', category: 'Language', note: 'The language everything else is built on' },
    { name: 'TypeScript', icon: 'typescript', category: 'Language', note: 'Types across the whole stack' },
    { name: 'React', icon: 'react', category: 'Frontend', note: 'Component-driven interfaces' },
    { name: 'Next.js', icon: 'nextjs', category: 'Frontend', note: 'Production React framework' },
    { name: 'Node.js', icon: 'nodejs', category: 'Backend', note: 'Server-side runtime' },
    { name: 'NestJS', icon: 'nestjs', category: 'Backend', note: 'Structured, testable APIs' },
    { name: 'REST API', icon: 'api', category: 'Backend', note: 'Validation, auth and error handling' },
    { name: 'PostgreSQL', icon: 'postgresql', category: 'Database', note: 'Relational modelling and SQL' },
    { name: 'Prisma', icon: 'prisma', category: 'Database', note: 'Type-safe data access' },
    { name: 'Docker', icon: 'docker', category: 'DevOps', note: 'Reproducible deployments' },
    { name: 'Git', icon: 'git', category: 'DevOps', note: 'GitHub and GitLab workflows' },
    { name: 'UI/UX & Figma', icon: 'figma', category: 'Design', note: 'From wireframe to handoff' },
  ],

  /* Texnologiyalar ro'yxati ("tarkib") */
  stack: [
    { group: 'Languages', items: ['JavaScript', 'TypeScript', 'SQL', 'HTML5', 'CSS3'] },
    { group: 'Backend', items: ['Node.js', 'NestJS', 'Express.js', 'Fastify', 'REST API', 'Socket.IO'] },
    { group: 'Frontend', items: ['React', 'Next.js', 'Vite', 'Tailwind CSS'] },
    { group: 'Database', items: ['PostgreSQL', 'MySQL', 'MongoDB', 'Prisma ORM', 'PostGIS'] },
    { group: 'Security', items: ['JWT', 'OAuth', 'Argon2', 'Rate Limiting'] },
    { group: 'DevOps', items: ['Docker', 'AWS EC2', 'Nginx', 'Linux', 'GitHub / GitLab'] },
    { group: 'Design', items: ['Adobe Photoshop', 'Adobe Illustrator', 'CorelDRAW', 'Adobe InDesign', 'Figma', 'UI/UX'] },
  ],

  /* ----------------------------------------------------------------
     7. LOYIHALAR
     ---------------------------------------------------------------- */
  projects: [
    {
      id: 'beston',
      year: '2026',
      title: 'Beston — home appliance brand site',
      description:
        'Official site for a home appliance brand: category-based catalogue, flagship products, Algolia-powered instant search, plus service and careers sections. Runs in three languages.',
      image: '/beston.jpg',
      screenshots: [], // qo'shimcha skrinshotlar: public/ ga qo'yib, yo'lini yozing
      features: [
        'Category-based product catalogue',
        'Flagship product pages',
        'Algolia-powered instant search',
        'Service and careers sections',
        'Three languages: Uzbek, Russian and English',
      ],
      tags: ['WordPress', 'PHP', 'Elementor', 'Algolia', 'Polylang'],
      live: 'https://beston.uz/',
      github: null, // mijoz sayti — ochiq repozitoriy yo'q
    },
    {
      id: 'riizq',
      year: '2026',
      title: 'Riizq — Mening Fermam',
      description:
        'A livestock and farm management app: herd records, daily feed rations, feed stock and warehouse, a veterinary pharmacy and monthly purchase costs — the whole farm at a glance. Includes a public demo farm that works without signing in.',
      image: '/riizq.jpg',
      screenshots: [],
      features: [
        'Herd records',
        'Daily feed rations',
        'Feed stock and warehouse',
        'Veterinary pharmacy',
        'Monthly purchase costs',
        'Public demo farm that works without signing in',
      ],
      tags: ['React', 'Node.js', 'PostgreSQL', 'REST API'],
      live: 'https://riizq.uz/',
      github: null, // mijoz loyihasi — ochiq repozitoriy yo'q
    },
    
    // TODO: quyidagi uchtasi namuna — havolalarni o'zingiznikiga almashtiring
    // {
    //   id: 'taskly',
    //   year: '2024',
    //   title: 'Taskly — team planner',
    //   description: 'A realtime kanban board with drag-and-drop, offline support and multi-user collaboration.',
    //   image: null,
    //   tags: ['React', 'Zustand', 'WebSocket', 'IndexedDB'],
    //   live: 'https://example.com',
    //   github: 'https://github.com/Javlon720',
    // }
  ],

  /* ----------------------------------------------------------------
     8. KUBOKLAR XONASI
     value — katta raqam, items — ostidagi ro'yxat.
     ---------------------------------------------------------------- */
  trophies: [
    {
      id: 'certificates',
      kind: 'medal',
      title: 'Certificates',
      value: '03',
      caption: 'university diplomas',
      items: [
        'Japan Digital University — diploma',
        'Uzbekistan State World Languages University (Jahon tillari) — diploma',
        'Sanno University, Japan — diploma',
      ],
    },
    {
      id: 'projects',
      kind: 'cup',
      title: 'Projects',
      value: '20+',
      caption: 'projects shipped',
      items: ['Beston — brand site in 3 languages', 'Riizq.uz & Mkka.uz platforms', 'Japan Digital University web products'],
    },
    {
      id: 'github',
      kind: 'star',
      title: 'GitHub',
      value: '@Javlon720',
      caption: 'open source profile',
      items: ['Public repositories & experiments', 'Git flow, reviews, CI basics', 'GitHub + GitLab daily driver'],
    },
    {
      id: 'skills',
      kind: 'shield',
      title: 'Skills',
      value: '30+',
      caption: 'technologies in the squad',
      items: ['Backend: Node.js, NestJS, PostgreSQL', 'Frontend: React, TypeScript', 'Ops: Docker, AWS, Nginx'],
    },
  ],

  /* ----------------------------------------------------------------
     ALOQA ("Join the team")
     formEndpoint: forma yuboriladigan URL (masalan Formspree). null bo'lsa
     forma foydalanuvchining pochta dasturida tayyor xat ochadi.
     ---------------------------------------------------------------- */
  contact: {
    headline: "Let's build something great.",
    text: "Looking for a developer who can turn ideas into real products? Let's work together.",
    formEndpoint: null,
  },

  /* ----------------------------------------------------------------
     9. IJTIMOIY TARMOQLAR
     ---------------------------------------------------------------- */
  socials: {
    github: 'https://github.com/Javlon720',
    linkedin: 'https://www.linkedin.com/in/javlon-abdullayev-376083413/',
    email: 'abdullayevjavlon720@gmail.com',
    telegram: 'https://t.me/mikkaorg',
    links: [], // masalan: [{ label: 'Blog', url: 'https://…' }]
  },
}

/** Eski nom — mavjud importlar uchun */
export const site = portfolio
