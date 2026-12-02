'use client'

import { SiteProvider } from '@/lib/store'
import { SmoothScroll } from '@/components/ui/SmoothScroll'
import { Loader } from '@/components/ui/Loader'
import { Cursor } from '@/components/ui/Cursor'
import { Curtain } from '@/components/ui/Curtain'
import { Navbar } from '@/components/navigation/Navbar'
import { Hero } from '@/components/portfolio/Hero'
import { Career } from '@/components/portfolio/Career'
import { Profile } from '@/components/portfolio/Profile'
import { Skills } from '@/components/portfolio/Skills'
import { Projects } from '@/components/portfolio/Projects'
import { Trophies } from '@/components/portfolio/Trophies'
import { Contact } from '@/components/portfolio/Contact'
import { Customizer } from '@/components/admin/Customizer'
import { AudioBridge } from '@/game/audio/AudioBridge'
import { YoutubeMusic } from '@/game/audio/YoutubeMusic'

export function Experience() {
  return (
    <SiteProvider>
      <SmoothScroll />
      <AudioBridge />
      <Loader />
      <Cursor />
      <Curtain />
      <Navbar />
      <main>
        <Hero />
        <Profile />
        <Skills />
        <Projects />
        <Career />
        <Trophies />
        <Contact />
      </main>
      <YoutubeMusic />
      <Customizer />
    </SiteProvider>
  )
}
