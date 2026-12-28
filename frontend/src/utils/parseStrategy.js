const DASH_SPLIT = /\s+[—–]\s+/

export function formatPrice(value) {
  if (value == null || value === '') return '—'
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  const rounded = Math.round(n * 100) / 100
  const formatted = Number.isInteger(rounded)
    ? rounded.toLocaleString('en-IN')
    : rounded.toLocaleString('en-IN', { maximumFractionDigits: 2 })
  return `₹${formatted}`
}

export function formatNumber(value) {
  if (value == null || value === '') return '—'
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  return n.toLocaleString('en-IN')
}

export function formatScore(value) {
  if (value == null || value === '') return '—'
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  const rounded = Math.round(n * 100) / 100
  return Number.isInteger(rounded) ? String(rounded) : String(rounded)
}

function splitList(text) {
  return String(text || '')
    .split(/\s*,\s*/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function parseTaggedSuggestions(suggestions = []) {
  const grouped = {}
  for (const raw of suggestions) {
    const text = String(raw || '').trim()
    if (!text) continue
    const colon = text.indexOf(':')
    if (colon === -1) {
      grouped.OTHER = [...(grouped.OTHER || []), text]
      continue
    }
    const tag = text.slice(0, colon).trim().toUpperCase()
    const content = text.slice(colon + 1).trim()
    grouped[tag] = [...(grouped[tag] || []), content]
  }
  return grouped
}

function captionAfterDash(content, fallback) {
  const parts = String(content || '').split(DASH_SPLIT)
  if (parts.length > 1) return parts.slice(1).join(' — ').trim() || fallback
  return fallback
}

function sentenceCase(text) {
  const value = String(text || '').trim()
  if (!value) return value
  return value.charAt(0).toUpperCase() + value.slice(1)
}

export function buildStrategyModel(report) {
  const grouped = parseTaggedSuggestions(report?.final_suggestions)
  const pricing = report?.pricing_analysis || {}

  let leadServices = (report?.best_services || []).filter(Boolean).slice(0, 3)
  let leadCaption = 'Highest demand. Focus your marketing here.'
  if (grouped['LEAD WITH']?.[0]) {
    const content = grouped['LEAD WITH'][0]
    if (!leadServices.length) {
      leadServices = splitList(content.split(DASH_SPLIT)[0])
    }
    leadCaption = sentenceCase(captionAfterDash(content, leadCaption))
  }

  let entry = pricing.optimal_entry_price
  let median = pricing.median_price
  let entryCaption = 'Build your base first, then raise.'
  if (grouped['ENTRY PRICE']?.[0]) {
    const content = grouped['ENTRY PRICE'][0]
    const prices = [...content.matchAll(/₹\s*([\d,.]+)/g)].map((match) =>
      Number(String(match[1]).replace(/,/g, '')),
    )
    if ((entry == null || entry === 0) && Number.isFinite(prices[0])) entry = prices[0]
    if ((median == null || median === 0) && Number.isFinite(prices[1])) median = prices[1]
    const after = content.split(/\.\s+/).slice(1).join('. ').trim()
    if (after) entryCaption = sentenceCase(after)
  }

  let outlookHeadline = ''
  let outlookDetail = ''
  if (grouped.OUTLOOK?.[0]) {
    const content = grouped.OUTLOOK[0]
    const period = content.indexOf('.')
    if (period !== -1) {
      outlookHeadline = content.slice(0, period).trim()
      outlookDetail = content.slice(period + 1).trim().replace(/\.$/, '')
    } else {
      outlookHeadline = content
    }
  } else if (report?.business_viability?.label) {
    outlookHeadline = `${report.business_viability.label} market`
    outlookDetail = report.business_viability.explanation || ''
  }

  let weakness = ''
  let weaknessDetail = ''
  if (grouped.EXPLOIT?.[0]) {
    const content = grouped.EXPLOIT[0]
    const match = content.match(/^['"](.+?)['"]\s+affects\s+(\d+)\s+rivals?\.\s*(.*)$/i)
    if (match) {
      weakness = match[1]
      const rivalCount = Number(match[2])
      const rivalLabel = rivalCount === 1 ? 'rival' : 'rivals'
      weaknessDetail = `Affects ${formatNumber(rivalCount)} ${rivalLabel}. ${match[3] || ''}`.trim()
    } else {
      weakness = content
    }
  }

  const differentiators = grouped.DIFFERENTIATE?.[0]
    ? grouped.DIFFERENTIATE[0].split(/\s*\|\s*/).map((item) => item.trim()).filter(Boolean)
    : []

  const quickWins = grouped['QUICK WIN']?.length
    ? grouped['QUICK WIN']
    : (report?.market_gaps || []).filter(Boolean)

  let deferServices = (report?.worst_services || []).filter(Boolean)
  let deferCaption = 'Low differentiation. Add once your brand is established.'
  if (grouped.DEFER?.[0]) {
    const content = grouped.DEFER[0]
    if (!deferServices.length) {
      deferServices = splitList(content.split(DASH_SPLIT)[0])
    }
    deferCaption = sentenceCase(captionAfterDash(content, deferCaption))
  }

  let topCompetitor = report?.competitors?.[0] || null
  let watchCaption = 'Study their service mix and reviews.'
  if (grouped.WATCH?.[0]) {
    const content = grouped.WATCH[0]
    const match = content.match(
      /^(.+?)\s*\(([\d.]+)\/10,\s*★\s*([\d.]+),\s*([\d,]+)\s*reviews\)\.\s*(.*)$/,
    )
    if (match) {
      const name = match[1].trim()
      const matched = (report?.competitors || []).find((c) => c.name === name) || topCompetitor
      topCompetitor = {
        ...(matched || {}),
        name,
        score: matched?.score ?? Number(match[2]),
        rating: matched?.rating ?? Number(match[3]),
        review_count: matched?.review_count ?? Number(String(match[4]).replace(/,/g, '')),
        location: matched?.location || matched?.business_subtype || '',
      }
      if (match[5]) watchCaption = match[5]
    } else if (!topCompetitor) {
      topCompetitor = { name: content }
    }
  }

  const extras = []
  for (const tag of ['RISK', 'LEAN LAUNCH', 'RUNWAY']) {
    for (const content of grouped[tag] || []) extras.push({ tag, content })
  }
  for (const content of grouped.OTHER || []) extras.push({ tag: 'NOTE', content })

  let priceDeltaLabel = ''
  let priceDeltaTone = 'neutral'
  const statedPct = grouped['ENTRY PRICE']?.[0]?.match(/(\d+)\s*%/)
  if (Number.isFinite(Number(median)) && Number(median) > 0) {
    if (statedPct) {
      const pct = Number(statedPct[1])
      const below = /below/i.test(grouped['ENTRY PRICE'][0])
      const above = /above/i.test(grouped['ENTRY PRICE'][0])
      if (below) {
        priceDeltaLabel = `${pct}% below ${formatPrice(median)} median`
        priceDeltaTone = 'below'
      } else if (above) {
        priceDeltaLabel = `${pct}% above ${formatPrice(median)} median`
        priceDeltaTone = 'above'
      } else {
        priceDeltaLabel = `${pct}% vs ${formatPrice(median)} median`
      }
    } else if (Number.isFinite(Number(entry))) {
      const pct = Math.round((1 - Number(entry) / Number(median)) * 100)
      if (pct > 0) {
        priceDeltaLabel = `${pct}% below ${formatPrice(median)} median`
        priceDeltaTone = 'below'
      } else if (pct < 0) {
        priceDeltaLabel = `${Math.abs(pct)}% above ${formatPrice(median)} median`
        priceDeltaTone = 'above'
      } else {
        priceDeltaLabel = `In line with ${formatPrice(median)} median`
      }
    }
  }

  return {
    leadServices,
    leadCaption,
    entry,
    median,
    entryCaption,
    priceDeltaLabel,
    priceDeltaTone,
    outlookHeadline,
    outlookDetail,
    weakness,
    weaknessDetail,
    differentiators,
    quickWins,
    deferServices,
    deferCaption,
    topCompetitor,
    watchCaption,
    extras,
  }
}
