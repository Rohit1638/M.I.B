import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decorate, distanceKm, footprint, fromReport, located, matches } from '../src/components/competitor-map/businesses.js'

test('search area and synthetic prices do not become business facts', () => {
  const [owner, shop] = fromReport({
    search_area: { lat: 30, lng: 60 },
    competitors: [{ name: 'A', rating: 0, review_count: 0, price_level: 2,
      strengths: ['Competitive pricing'], map_details: { lat: null, lng: 0 } }],
  })
  assert.equal(located(owner), false)
  assert.equal(located(shop), false)
  assert.equal(distanceKm(owner, shop), undefined)
  assert.equal(shop.rating, undefined)
  assert.equal(shop.reviewCount, undefined)
  assert.equal(shop.priceRange, undefined)
  assert.deepEqual(shop.strengths, [])
})

test('25 metre closed square at different latitudes', () => {
  for (const lat of [0, 13, 60]) {
    const ring = footprint({ lat, lng: 0 })
    assert.deepEqual(ring[0], ring[4])
    const [a, b, c] = ring.map(([lng, lat]) => ({ lat, lng }))
    for (const side of [distanceKm(a, b), distanceKm(b, c)]) assert.ok(Math.abs(side * 1000 - 25) < 0.1)
  }
})

test('scores use the report scale; radius excludes unknowns and keeps owner', () => {
  const [owner, top, other, missing] = decorate([
    { isMine: true, lat: 0, lng: 0 },
    { name: 'Alpha', lat: 0, lng: 0.02, score: 10, rating: 4, services: ['Spa'] },
    { name: 'B', score: 0 },
    { name: 'C' },
  ])
  assert.deepEqual([owner.color, top.color, other.color], ['#FB923C', '#FACC15', '#60A5FA'])
  assert.deepEqual([top.height, other.height, missing.height], [140, 40, 90])
  const filter = { query: 'ALP', radius: '3', rating: '4', service: 'Spa' }
  assert.equal(matches(owner, filter), true)
  assert.equal(matches(top, filter), true)
  assert.equal(matches(top, { ...filter, radius: '1' }), false)
  assert.equal(matches(missing, { query: '', radius: '5' }), false)
})
