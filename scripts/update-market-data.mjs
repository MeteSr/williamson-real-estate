#!/usr/bin/env node
// Refreshes src/lib/marketData.ts with Pelican Bay-only figures.
//
// 1. Geofence: data/pelican-bay-boundary.geojson (built from the Pelican Bay plats by
//    scripts/build-pelican-bay-boundary.py). Every parcel whose centroid falls inside
//    it counts as Pelican Bay; everything outside is excluded.
// 2. Parcels: Volusia County GIS "Parcel Centroids" layer (location + living area).
// 3. Sales: Volusia County Property Appraiser recent sales (public records, qualified
//    sales of $100K+). The county only publishes the last ~7 months, so Pelican Bay
//    sales are also kept in src/lib/pelicanBaySales.json to allow YoY later.
//
// Run: node scripts/update-market-data.mjs   (exits non-zero if a source fails)

import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const BOUNDARY_FILE = path.join(ROOT, 'data/pelican-bay-boundary.geojson')
const SALES_FILE = path.join(ROOT, 'src/lib/pelicanBaySales.json')
const MARKET_FILE = path.join(ROOT, 'src/lib/marketData.ts')

const WINDOW_MONTHS = 6
const RESIDENTIAL = new Set(['SINGLE FAMILY', 'CONDOMINIUM', 'TOWNHOUSE', 'TOWNHOME'])
const UA = 'Mozilla/5.0 (compatible; williamson-real-estate market-data bot)'
const CENTROIDS_URL = 'https://maps5.vcgov.org/arcgis/rest/services/Open_Data/Open_Data_3/MapServer/37/query'
const SALES_URL = 'https://vcpa.vcgov.org/api/download/sales-extract-export'
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

// ---------- helpers ----------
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
function toIsoDate(d) { // "19-OCT-26" -> "2026-10-19"
  const [dd, mon, yy] = d.split('-')
  const m = MONTHS.findIndex(x => x.toUpperCase() === mon) + 1
  return `20${yy}-${String(m).padStart(2, '0')}-${dd.padStart(2, '0')}`
}

// ---------- geofence ----------
const boundary = JSON.parse(fs.readFileSync(BOUNDARY_FILE, 'utf8')).geometry
const polygons = boundary.type === 'Polygon' ? [boundary.coordinates] : boundary.coordinates

function inRing(x, y, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
const inBoundary = (x, y) =>
  polygons.some(([outer, ...holes]) => inRing(x, y, outer) && !holes.some(h => inRing(x, y, h)))

function bbox() {
  const pts = polygons.flat(2)
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1])
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

// Parcels inside the geofence: AltKey -> living area (sq ft)
async function pelicanBayParcels() {
  const [xmin, ymin, xmax, ymax] = bbox()
  const parcels = new Map()
  for (let offset = 0; ; offset += 2000) {
    const params = new URLSearchParams({
      where: '1=1',
      geometry: JSON.stringify({ xmin, ymin, xmax, ymax, spatialReference: { wkid: 4326 } }),
      geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects',
      outFields: 'AltKey,POINT_X_WGS84,POINT_Y_WGS84,Res_Total_SQFT',
      returnGeometry: 'false', orderByFields: 'OBJECTID', resultOffset: String(offset),
      resultRecordCount: '2000', f: 'json',
    })
    const res = await fetch(`${CENTROIDS_URL}?${params}`, { headers: { 'User-Agent': UA } })
    if (!res.ok) throw new Error(`county GIS: HTTP ${res.status}`)
    const page = await res.json()
    if (page.error) throw new Error(`county GIS: ${JSON.stringify(page.error)}`)
    for (const { attributes: a } of page.features) {
      if (inBoundary(a.POINT_X_WGS84, a.POINT_Y_WGS84)) parcels.set(String(a.AltKey), a.Res_Total_SQFT || null)
    }
    if (!page.exceededTransferLimit && page.features.length < 2000) break
  }
  if (parcels.size < 500) throw new Error(`only ${parcels.size} parcels inside the boundary; GIS layer may have changed`)
  return parcels
}

// ---------- sales ----------
async function countyMonth(month) {
  const res = await fetch(SALES_URL, {
    method: 'POST',
    body: new URLSearchParams({ taxdist: 'all', salemonth: month, filter: '1' }),
    headers: { 'User-Agent': UA, Accept: 'text/csv' },
  })
  if (!res.ok) throw new Error(`county sales ${month}: HTTP ${res.status}`)
  const text = await res.text()
  return text.trim().length < 50 ? [] : parseCsv(text)
}

async function updateSales(parcels) {
  const saved = fs.existsSync(SALES_FILE) ? JSON.parse(fs.readFileSync(SALES_FILE, 'utf8')) : []
  // Entries without a parcel key predate the geofence; drop them.
  const byKey = new Map(saved.filter(s => s.altKey && parcels.has(s.altKey)).map(s => [`${s.altKey}|${s.saleDate}`, s]))
  const now = new Date()
  let month = ym(now.getUTCFullYear(), now.getUTCMonth() + 1)
  let monthsWithData = 0
  for (let i = 0; i < 13; i++, month = shift(month, -1)) {
    const rows = await countyMonth(month)
    if (rows.length) monthsWithData++
    for (const r of rows) {
      if (!parcels.has(r.PARID) || !RESIDENTIAL.has(r.PC_DESC)) continue
      const sqft = parcels.get(r.PARID)
      const s = {
        altKey: r.PARID,
        saleDate: toIsoDate(r.SALEDT),
        recordMonth: month,
        price: Number(r.SALEPRICE),
        sqft,
        type: r.PC_DESC,
      }
      byKey.set(`${s.altKey}|${s.saleDate}`, s)
    }
  }
  if (!monthsWithData) throw new Error('county returned no sales for the last 13 months')
  const all = [...byKey.values()].sort((a, b) => a.saleDate.localeCompare(b.saleDate) || a.altKey.localeCompare(b.altKey))
  fs.writeFileSync(SALES_FILE, JSON.stringify(all, null, 2) + '\n')
  return all
}

function stats(sales) {
  const latest = sales.reduce((m, s) => (s.recordMonth > m ? s.recordMonth : m), '')
  const from = shift(latest, -(WINDOW_MONTHS - 1))
  const between = (a, b) => sales.filter(s => s.recordMonth >= a && s.recordMonth <= b)
  const cur = between(from, latest)
  if (!cur.length) throw new Error('no Pelican Bay sales in the window')
  const prices = cur.map(s => s.price)
  const ppsf = cur.filter(s => s.sqft > 0).map(s => s.price / s.sqft)
  const prev = between(shift(from, -12), shift(latest, -12)).map(s => s.price)
  const earliest = sales.reduce((m, s) => (s.recordMonth < m ? s.recordMonth : m), latest)
  const med = median(prices)
  const yoy = earliest <= shift(from, -12) && prev.length >= 5
    ? Math.round(((med - median(prev)) / median(prev)) * 1000) / 10
    : null
  return {
    medianSalePrice: Math.round(med),
    medianPricePerSqft: Math.round(median(ppsf)),
    salesCount: cur.length,
    lowSalePrice: Math.min(...prices),
    highSalePrice: Math.max(...prices),
    yoyChangePct: yoy,
    salesPeriod: `${label(from)} – ${label(latest)}`,
    asOf: label(latest),
  }
}

const parcels = await pelicanBayParcels()
const m = stats(await updateSales(parcels))

fs.writeFileSync(MARKET_FILE, `// Generated by scripts/update-market-data.mjs — do not edit by hand.
// Volusia County Property Appraiser public sale records for parcels inside the
// Pelican Bay boundary (data/pelican-bay-boundary.geojson).
export const MARKET = {
  medianSalePrice:    ${m.medianSalePrice},
  medianPricePerSqft: ${m.medianPricePerSqft},
  salesCount:         ${m.salesCount},
  lowSalePrice:       ${m.lowSalePrice},
  highSalePrice:      ${m.highSalePrice},
  yoyChangePct:       ${m.yoyChangePct === null ? 'null' : m.yoyChangePct} as number | null,
  salesPeriod:        '${m.salesPeriod}',
  asOf:               '${m.asOf}',
} as const
`)
console.log(`parcels inside boundary: ${parcels.size}`)
console.log(JSON.stringify(m, null, 2))
