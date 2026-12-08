'use client'
import Script from 'next/script'
import { useEffect } from 'react'
import { TRACKING, captureAttribution } from '@/lib/tracking'

// Loads Google (GA4 + Google Ads) and Meta Pixel tags for whichever IDs are set
// in src/lib/tracking.ts. With no IDs set it loads nothing.
export default function Analytics() {
  const { GA4_ID, GOOGLE_ADS_ID, META_PIXEL_ID } = TRACKING
  const googleIds = [GA4_ID, GOOGLE_ADS_ID].filter(Boolean)

  useEffect(() => { captureAttribution() }, [])

  return (
    <>
      {googleIds.length > 0 && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${googleIds[0]}`} strategy="afterInteractive" />
          <Script id="gtag-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());${googleIds
              .map(id => `gtag('config',${JSON.stringify(id)});`)
              .join('')}`}
          </Script>
        </>
      )}
      {META_PIXEL_ID && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(META_PIXEL_ID)});fbq('track','PageView');`}
        </Script>
      )}
    </>
  )
}
