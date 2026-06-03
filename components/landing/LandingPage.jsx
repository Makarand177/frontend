'use client'

import { useState } from 'react'
import LandingNav from './LandingNav'
import HeroSection from './HeroSection'
import BenefitsSection from './BenefitsSection'
import FeaturesSection from './FeaturesSection'
import PricingSection from './PricingSection'
import FAQSection from './FAQSection'
import LandingFooter from './LandingFooter'
import BookDemoModal from './BookDemoModal'

/**
 * EKOS public landing page.
 *
 * - "Sign in" / "Get Started Free" → onSignIn (login overlay)
 * - "Book a Demo" (Nav, Hero) → opens BookDemoModal directly
 * - "Talk to us" (Pricing) → smooth-scroll to top, then pulses the Nav's
 *   Book a Demo button twice so the visitor knows where to click next.
 */
export default function LandingPage({ onSignIn }) {
  const [demoOpen, setDemoOpen] = useState(false)
  const pulseToken = 0

  const openDemo = () => setDemoOpen(true)
  const closeDemo = () => setDemoOpen(false)

  const drawAttentionToDemoCta = () => {
    if (typeof window === 'undefined') return

    const reachUs = document.getElementById('reach-us')
    if (reachUs) {
      reachUs.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
  }

  return (
    <main className="min-h-screen bg-[#FAFAF7] text-[#1A1C1E] antialiased">
      <LandingNav onSignIn={onSignIn} onBookDemo={openDemo} pulseToken={pulseToken} />
      <HeroSection onSignIn={onSignIn} onBookDemo={openDemo} pulseToken={pulseToken} />
      <BenefitsSection />
      <FeaturesSection />
      <PricingSection onTalkToUs={drawAttentionToDemoCta} />
      <FAQSection />
      <LandingFooter />
      <BookDemoModal open={demoOpen} onClose={closeDemo} />
    </main>
  )
}
