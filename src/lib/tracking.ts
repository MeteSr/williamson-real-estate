// Visitor tracking for ads and lead counting.
//
// Paste each ID below once the account exists. A blank ID turns that tag off,
// so nothing loads until an ID is filled in. The NEXT_PUBLIC_* environment
// variables, if set at build time, win over the values here.
//
//   GA4_ID              Google Analytics 4 → Admin → Data streams → Measurement ID   e.g. 'G-ABC123XYZ9'
//   GOOGLE_ADS_ID       Google Ads → Goals → Conversions → Tag setup → Conversion ID e.g. 'AW-123456789'
//   GOOGLE_ADS_LEAD_LABEL  the conversion label of the "Lead form" conversion        e.g. 'AbC-D_efG-h12_34-567'
//   META_PIXEL_ID       Meta Events Manager → Data sources → Pixel ID                 e.g. '1234567890123456'
export const TRACKING = {
  GA4_ID:                process.env.NEXT_PUBLIC_GA4_ID                ?? 'G-FFBW6KCYBG',
  GOOGLE_ADS_ID:         process.env.NEXT_PUBLIC_GOOGLE_ADS_ID         ?? '',
  GOOGLE_ADS_LEAD_LABEL: process.env.NEXT_PUBLIC_GOOGLE_ADS_LEAD_LABEL ?? '',
  META_PIXEL_ID:         process.env.NEXT_PUBLIC_META_PIXEL_ID         ?? '',
}

type Gtag = (...args: unknown[]) => void
declare global {
  interface Window { gtag?: Gtag; fbq?: Gtag }
}

const ATTRIBUTION_KEY = 'wre_attribution'
const ATTRIBUTION_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid']

/** Remembers where this visitor came from (ad, postcard QR code, …) for the rest of the visit. */
export function captureAttribution() {
  if (typeof window === 'undefined') return
  try {
    const params = new URLSearchParams(window.location.search)
    const found: Record<string, string> = {}
    for (const k of ATTRIBUTION_PARAMS) {
      const v = params.get(k)
      if (v) found[k] = v.slice(0, 200)
    }
    if (Object.keys(found).length) {
      found.landing_page = window.location.pathname
      sessionStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(found))
    } else if (!sessionStorage.getItem(ATTRIBUTION_KEY) && document.referrer) {
      const ref = new URL(document.referrer)
      if (ref.host !== window.location.host) {
        sessionStorage.setItem(ATTRIBUTION_KEY, JSON.stringify({ referrer: ref.host, landing_page: window.location.pathname }))
      }
    }
  } catch { /* storage blocked: attribution is best effort */ }
}

/** One line like "utm_source=groundtruth, utm_campaign=pelican-bay" for the lead email, or ''. */
export function attributionText(): string {
  if (typeof window === 'undefined') return ''
  try {
    const a = JSON.parse(sessionStorage.getItem(ATTRIBUTION_KEY) || '{}') as Record<string, string>
    return Object.entries(a).map(([k, v]) => `${k}=${v}`).join(', ')
  } catch {
    return ''
  }
}

/** Counts a submitted lead form in GA4, Google Ads and Meta (whichever are turned on). */
export function trackLead(form: 'contact' | 'home-value') {
  if (typeof window === 'undefined') return
  window.gtag?.('event', 'generate_lead', { form })
  if (TRACKING.GOOGLE_ADS_ID && TRACKING.GOOGLE_ADS_LEAD_LABEL) {
    window.gtag?.('event', 'conversion', { send_to: `${TRACKING.GOOGLE_ADS_ID}/${TRACKING.GOOGLE_ADS_LEAD_LABEL}` })
  }
  window.fbq?.('track', 'Lead', { content_name: form })
}
