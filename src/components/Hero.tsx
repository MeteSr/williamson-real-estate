'use client'
import Image from 'next/image'
import { motion } from 'framer-motion'
import { MARKET } from '@/lib/marketData'
import SavingsCalculator from '@/components/SavingsCalculator'

export default function Hero() {
  return (
    <section className="relative min-h-screen flex flex-col justify-center overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0">
        <Image
          src="/pelican_bay_ariel.PNG"
          alt="Aerial view of Pelican Bay, Daytona Beach"
          fill
          priority
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-navy/80 via-navy/60 to-teal/30" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-16 grid lg:grid-cols-2 gap-12 items-center">
        {/* Copy */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
        >
          <p className="text-white text-sm font-semibold tracking-widest uppercase mb-4">
            The Pelican Bay Selling Expert
          </p>
          <h1 className="text-5xl sm:text-6xl font-extrabold text-white leading-[1.08] mb-6">
            Sell Your Pelican Bay Home and{' '}
            <span className="text-coral">Keep More of Your Equity</span>
          </h1>
          <p className="text-white/80 text-lg leading-relaxed mb-8 max-w-lg">
            Full-service representation with lower commission and local expertise you can trust.
          </p>
          <div className="flex flex-wrap gap-3">
            <a href="#contact" className="btn btn-primary">See My Savings</a>
            <a href="#contact" className="btn btn-ghost">Book a Home Valuation</a>
          </div>

          {/* Resident trust card */}
          <div className="mt-6 flex items-start gap-4 bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl px-5 py-4 max-w-lg">
            <div className="shrink-0 mt-0.5">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#E8845C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
              </svg>
            </div>
            <div>
              <p className="text-white text-xs font-bold uppercase tracking-widest mb-1">I'm a Proud Pelican Bay Resident</p>
              <p className="text-white/75 text-sm leading-snug">I live, work, and serve in the community I call home.</p>
              <p className="text-white/90 mt-2">
                <span className="text-2xl italic" style={{ fontFamily: "'Dancing Script', cursive" }}>— Demetrius L. Williamson</span>
                <span className="text-sm font-medium not-italic" style={{ fontFamily: "'IBM Plex Sans', sans-serif" }}>, Managing Broker</span>
              </p>
            </div>
          </div>
        </motion.div>

        {/* Floating calculator card */}
        <motion.div
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
        >
          <SavingsCalculator defaultPrice={MARKET.medianListPrice} ctaHref="#contact" />
        </motion.div>
      </div>
    </section>
  )
}
