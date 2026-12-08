import type { Metadata } from 'next'
import SimpleHeader from '@/components/SimpleHeader'
import Footer from '@/components/Footer'

export const metadata: Metadata = {
  title: 'Privacy Policy | Williamson Real Estate',
  description: 'How Williamson Real Estate collects and uses information on sellingpelicanbay.com.',
  alternates: { canonical: '/privacy/' },
}

export default function PrivacyPage() {
  return (
    <>
      <SimpleHeader />
      <main className="bg-white">
        <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 text-gray-700 space-y-5 leading-relaxed">
          <h1 className="text-4xl font-extrabold text-navy">Privacy Policy</h1>
          <p className="text-sm text-gray-400">Last updated December 2026</p>

          <h2 className="text-xl font-bold text-navy pt-4">What we collect</h2>
          <p>
            When you fill out a form on this site, we receive the details you enter, such as your name, phone number,
            email address and property address. We use them only to respond to you about real estate services.
            We do not sell your information.
          </p>

          <h2 className="text-xl font-bold text-navy pt-4">Cookies and advertising</h2>
          <p>
            This site may use Google Analytics, Google Ads and the Meta Pixel. These services use cookies and similar
            technologies to measure visits, count form submissions and show our ads to people who have visited this site.
            They may collect information such as pages viewed, device and browser type, approximate location and the ad
            or link that brought you here.
          </p>
          <p>
            You can opt out of personalized ads through{' '}
            <a className="text-brand underline" href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">Google Ad Settings</a>,{' '}
            <a className="text-brand underline" href="https://www.facebook.com/adpreferences" target="_blank" rel="noopener noreferrer">Meta Ad Preferences</a>{' '}
            and the{' '}
            <a className="text-brand underline" href="https://optout.aboutads.info" target="_blank" rel="noopener noreferrer">Digital Advertising Alliance</a>.
            You can block Google Analytics with the{' '}
            <a className="text-brand underline" href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer">Google Analytics opt-out add-on</a>,
            or clear and block cookies in your browser.
          </p>

          <h2 className="text-xl font-bold text-navy pt-4">Contact</h2>
          <p>
            Questions or requests to delete your information: email{' '}
            <a className="text-brand underline" href="mailto:info@sellingpelicanbay.com">info@sellingpelicanbay.com</a>{' '}
            or call (386) 852-7207.
          </p>
        </article>
      </main>
      <Footer />
    </>
  )
}
