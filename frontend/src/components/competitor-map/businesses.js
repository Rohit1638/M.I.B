/** @typedef {{id:string, name:string, lat?:number, lng?:number, isMine:boolean,
 * score?:number, rating?:number, reviewCount?:number, address?:string,
 * services?:string[], priceRange?:string, strengths?:string[], weaknesses?:string[]}} Business */

export function located(b) {
  return Number.isFinite(b?.lat) && Math.abs(b.lat) <= 85.051129 &&
    Number.isFinite(b.lng) && Math.abs(b.lng) <= 180
}

export function distanceKm(a, b) {
  if (!located(a) || !located(b)) return
  const rad = Math.PI / 180
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lng - a.lng) * rad / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)))
}

export function footprint({ lat, lng }) {
  const dy = 12.5 / 111320
  const dx = dy / Math.cos(lat * Math.PI / 180)
  return [[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([x,y]) => [lng + x * dx, lat + y * dy])
}

function services(value) {
  if (!value) return []
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.filter(v => typeof v === 'string')
  return Object.keys(value).filter(key => value[key] === true).map(key => key.replaceAll('_', ' '))
}

export function fromReport(report) {
  const owner = { name: 'My business', ...report.myBusiness, id: 'mine', isMine: true }
  return [owner, ...report.competitors.map((c, i) => {
    const facts = c.map_details ?? c
    // Report analysis also uses simulated pricing and services. Omit claims based on them.
    const supported = text => !c.map_details ||
      (/rating/i.test(text) && facts.rating != null) ||
      (/review/i.test(text) && facts.reviewCount != null) ||
      (/tier/i.test(text) && facts.priceRange)
    return {
      id: String(c.id ?? `shop-${i}`), name: c.name, isMine: false,
      lat: facts.lat, lng: facts.lng, address: c.address || c.location,
      score: c.score, rating: facts.rating,
      reviewCount: c.map_details ? facts.reviewCount : c.reviewCount ?? c.review_count,
      services: services(facts.services), priceRange: facts.priceRange,
      strengths: c.strengths?.filter(supported), weaknesses: c.weaknesses?.filter(supported),
    }
  })]
}

export function decorate(items) {
  const owner = items.find(b => b.isMine)
  const top = items.filter(b => !b.isMine && Number.isFinite(b.score))
    .reduce((best, b) => !best || b.score > best.score ? b : best, null)
  return items.map(b => ({
    ...b, distance: b.isMine ? undefined : distanceKm(owner, b),
    color: b.isMine ? '#FB923C' : b === top ? '#FACC15' : '#60A5FA',
    height: Number.isFinite(b.score) ? 40 + Math.max(0, Math.min(10, b.score)) * 10 : 90,
  }))
}

export function matches(b, { query, rating, service, radius }) {
  return b.isMine || (b.name.toLowerCase().includes(query.trim().toLowerCase()) &&
    (!rating || b.rating >= Number(rating)) &&
    (!service || b.services?.includes(service)) &&
    (!radius || b.distance <= Number(radius)))
}
