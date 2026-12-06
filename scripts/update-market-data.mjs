#!/usr/bin/env node
// Refreshes src/lib/marketData.ts from two public sources:
//   1. Volusia County Property Appraiser recent sales (public records), filtered to
//      Pelican Bay parcels -> median sale price, number of sales, YoY change.
//   2. Realtor.com Economic Research monthly inventory by zip (32119)
//      -> active listings, median list price, median days on market.
// Pelican Bay sales are also appended to src/lib/pelicanBaySales.json, because the
// county only publishes the last ~7 months; keeping them lets YoY be computed later.
// Run: node scripts/update-market-data.mjs   (exits non-zero if a source fails)

import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const SALES_FILE = path.join(ROOT, 'src/lib/pelicanBaySales.json')
const MARKET_FILE = path.join(ROOT, 'src/lib/marketData.ts')

const ZIP = '32119'
// Pelican Bay subdivisions, by the first 6 characters of the county's ALT_ID
// (township/range, section, subdivision). These are the bird-named streets inside
// Pelican Bay; 523501 (Beville Rd commercial), 523613 and 523614 (Yorktowne) are
// deliberately left out.
const PELICAN_BAY_PREFIXES = [
  '523504', '523507', '523510',
  '523603', '523604', '523605', '523607', '523608', '523609', '523610',
  '523612', '523616', '523618', '523620',
  '620102', '620103',
]
const WINDOW_MONTHS = 6
const UA = 'Mozilla/5.0 (compatible; williamson-real-estate market-data bot)'
const COUNTY_URL = 'https://vcpa.vcgov.org/api/download/sales-extract-export'
const REALTOR_URL = 'https://econdata.s3-us-west-2.amazonaws.com/Reports/Core/RDC_Inventory_Core_Metrics_Zip.csv'
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

function parseCsv(text) {
  const rows = []
  let row = [], field = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') q = false
      else field += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field); field = ''
      if (row.length > 1 || row[0] !== '') rows.push(row)
      row = []
    } else field += c
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row) }
  const [head, ...body] = rows
  return body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])))
}

const median = xs => {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const ym = (y, m) => `${y}${String(m).padStart(2, '0')}`
const label = k => `${MONTHS[Number(k.slice(4)) - 1]} ${k.slice(0, 4)}`
const shift = (k, n) => {
  const t = Number(k.slice(0, 4)) * 12 + Number(k.slice(4)) - 1 + n
  return ym(Math.floor(t / 12), (t % 12) + 1)
}

async function countyMonth(month) {
  const body = new URLSearchParams({ taxdist: 'all', salemonth: month, filter: '1' })
  const res = await fetch(COUNTY_URL, {
    method: 'POST', body,
    headers: { 'User-Agent': UA, Accept: 'text/csv' },
  })
  if (!res.ok) throw new Error(`county ${month}: HTTP ${res.status}`)
  const text = await res.text()
  return text.trim().length < 50 ? [] : parseCsv(text)
}

function toIsoDate(d) { // "19-OCT-26" -> "2026-10-19"
  const [dd, mon, yy] = d.split('-')
  const m = MONTHS.findIndex(x => x.toUpperCase() === mon) + 1
  return `20${yy}-${String(m).padStart(2, '0')}-${dd.padStart(2, '0')}`
}

async function updateSales() {
  const saved = fs.existsSync(SALES_FILE) ? JSON.parse(fs.readFileSync(SALES_FILE, 'utf8')) : []
  const byKey = new Map(saved.map(s => [`${s.parcel}|${s.saleDate}`, s]))
  const now = new Date()
  let month = ym(now.getUTCFullYear(), now.getUTCMonth() + 1)
  let monthsWithData = 0
  for (let i = 0; i < 13; i++, month = shift(month, -1)) {
    const rows = await countyMonth(month)
    if (rows.length) monthsWithData++
    for (const r of rows) {
      if (r.ZIP !== ZIP || !PELICAN_BAY_PREFIXES.some(p => (r.ALT_ID || '').startsWith(p))) continue
      const s = {
        parcel: r.ALT_ID,
        saleDate: toIsoDate(r.SALEDT),
        recordMonth: month,
        price: Number(r.SALEPRICE),
        type: r.PC_DESC,
      }
      byKey.set(`${s.parcel}|${s.saleDate}`, s)
    }
  }
  if (!monthsWithData) throw new Error('county returned no sales for the last 13 months')
  const all = [...byKey.values()].sort((a, b) => a.saleDate.localeCompare(b.saleDate) || a.parcel.localeCompare(b.parcel))
  fs.writeFileSync(SALES_FILE, JSON.stringify(all, null, 2) + '\n')
  return all
}

function saleStats(sales) {
  const latest = sales.reduce((m, s) => (s.recordMonth > m ? s.recordMonth : m), '')
  const from = shift(latest, -(WINDOW_MONTHS - 1))
  const inWin = (s, a, b) => s.recordMonth >= a && s.recordMonth <= b
  const cur = sales.filter(s => inWin(s, from, latest)).map(s => s.price)
  const prev = sales.filter(s => inWin(s, shift(from, -12), shift(latest, -12))).map(s => s.price)
  if (!cur.length) throw new Error('no Pelican Bay sales in the window')
  const med = median(cur)
  const earliest = sales[0] ? sales.reduce((m, s) => (s.recordMonth < m ? s.recordMonth : m), latest) : latest
  const haveYearAgo = earliest <= shift(from, -12) && prev.length >= 5
  return {
    medianSalePrice: Math.round(med),
    salesCount: cur.length,
    yoyChangePct: haveYearAgo ? Math.round(((med - median(prev)) / median(prev)) * 1000) / 10 : null,
    salesPeriod: `${label(from)} – ${label(latest)}`,
    latest,
  }
}

async function listingStats() {
  const res = await fetch(REALTOR_URL, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`realtor.com: HTTP ${res.status}`)
  const rows = parseCsv(await res.text()).filter(r => r.postal_code === ZIP)
  if (!rows.length) throw new Error(`realtor.com: no rows for ${ZIP}`)
  const r = rows.sort((a, b) => b.month_date_yyyymm.localeCompare(a.month_date_yyyymm))[0]
  return {
    activeListings: Math.round(Number(r.active_listing_count)),
    medianListPrice: Math.round(Number(r.median_listing_price)),
    medianDaysOnMarket: Math.round(Number(r.median_days_on_market)),
    listingsMonth: label(r.month_date_yyyymm),
  }
}

const sales = saleStats(await updateSales())
const listings = await listingStats()
const { latest, ...saleFields } = sales
const market = { ...listings, ...saleFields, asOf: label(latest) }

const ts = `// Generated by scripts/update-market-data.mjs — do not edit by hand.
// Sales: Volusia County Property Appraiser public sale records, Pelican Bay parcels only.
// Listings: Realtor.com Economic Research, monthly inventory for zip ${ZIP} (all of the zip, not only Pelican Bay).
export const MARKET = {
  activeListings:     ${market.activeListings},
  medianListPrice:    ${market.medianListPrice},
  medianDaysOnMarket: ${market.medianDaysOnMarket},
  listingsMonth:      '${market.listingsMonth}',
  listingsArea:       'Zip ${ZIP}',
  medianSalePrice:    ${market.medianSalePrice},
  salesCount:         ${market.salesCount},
  yoyChangePct:       ${market.yoyChangePct === null ? 'null' : market.yoyChangePct} as number | null,
  salesPeriod:        '${market.salesPeriod}',
  asOf:               '${market.asOf}',
} as const
`
fs.writeFileSync(MARKET_FILE, ts)
console.log(JSON.stringify(market, null, 2))
