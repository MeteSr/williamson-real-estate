import type { Metadata } from 'next'
import SimpleHeader from '@/components/SimpleHeader'
import HomeValueForm from '@/components/HomeValueForm'
import Footer from '@/components/Footer'
import { MARKET } from '@/lib/marketData'

export const metadata: Metadata = {
  title: "What's Your Pelican Bay Home Worth? | Williamson Real Estate",
  description: 'Free, no-obligation home value for Pelican Bay, Daytona Beach homeowners, prepared by a local broker using recent Pelican Bay sales.',
  alternates: { canonical: '/home-value/' },
  openGraph: {
    title: "What's Your Pelican Bay Home Worth?",
    description: 'Free, no-obligation home value from a local Pelican Bay broker.',
    url: 'https://www.sellingpelicanbay.com/home-value/',
    images: [{ url: '/pelican_bay_sign.jpg', width: 1200, height: 630, alt: 'Pelican Bay, Daytona Beach' }],
  },
}

const fmt = (n: number) => `$${Math.round(n / 1000)}K`

const points = [
  'Based on recent Pelican Bay sales, not a zip-wide estimate',
  'Prepared by a managing broker with an office in Pelican Bay',
  'Delivered within one business day, with no obligation to list',
]

export default function HomeValuePage() {
  return (
    <>
      <SimpleHeader />
      <main className="bg-navy">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid lg:grid-cols-2 gap-12 items-start">
          <div className="text-white">
            <p className="text-cream text-xs font-semibold tracking-widest uppercase mb-3">Pelican Bay · Daytona Beach</p>
            <h1 className="text-4xl sm:text-5xl font-extrabold leading-tight mb-5">What&apos;s your Pelican Bay home worth?</h1>
            <p className="text-white/70 text-lg mb-8">
              Get a free valuation built from what homes in Pelican Bay have actually sold for.
            </p>
            <ul className="space-y-3 mb-10">
              {points.map(p => (
                <li key={p} className="flex gap-3 text-white/90">
                  <span className="text-cream font-bold">✓</span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-2 gap-4 max-w-md">
              <div className="bg-white/10 rounded-2xl p-5">
                <p className="text-white/60 text-xs mb-1">Median sale price</p>
                <p className="text-3xl font-extrabold">{fmt(MARKET.medianSalePrice)}</p>
              </div>
              <div className="bg-white/10 rounded-2xl p-5">
                <p className="text-white/60 text-xs mb-1">Homes sold</p>
                <p className="text-3xl font-extrabold">{MARKET.salesCount}</p>
              </div>
            </div>
            <p className="text-white/40 text-xs mt-3">
              Pelican Bay sales, {MARKET.salesPeriod}. Source: Volusia County Property Appraiser.
            </p>
          </div>
          <HomeValueForm />
        </section>
      </main>
      <Footer />
    </>
  )
}
