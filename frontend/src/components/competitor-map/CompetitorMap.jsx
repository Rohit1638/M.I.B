import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { MapPinned } from 'lucide-react'
import FilterBar, { defaults } from './FilterBar'
import InfoPanel from './InfoPanel'
import { decorate, fromReport, located, matches } from './businesses'
import sample from './sample'
import './map.css'

const MapView = lazy(() => import('./MapView'))

export default function CompetitorMap({ report }) {
  const demo = !report.myBusiness && (!report.competitors?.length ||
    report.competitors.every(c => c.data_source === 'mock'))
  const [filters, setFilters] = useState(defaults)
  const [selectedId, select] = useState(null)
  const list = useRef(null)
  const all = useMemo(() => {
    if (demo) return decorate(sample)
    return decorate(fromReport({ ...report, competitors: report.competitors ?? [] }))
  }, [report, demo])
  const visible = useMemo(
    () => all.filter(b => matches(b, filters) && !(b.isMine && !located(b))),
    [all, filters],
  )
  const buildings = useMemo(() => visible.filter(located), [visible])
  const selected = visible.find(b => b.id === selectedId)
  const competitorCount = visible.filter(b => !b.isMine).length
  const services = [...new Set(all.filter(b => !b.isMine).flatMap(b => b.services ?? []))].sort()
  const ownerLocated = located(all.find(b => b.isMine))

  useEffect(() => {
    if (!selected) return
    const active = list.current.querySelector('[aria-pressed="true"]')
    if (active) {
      const row = active.getBoundingClientRect()
      const viewport = list.current.getBoundingClientRect()
      if (row.top < viewport.top) list.current.scrollTop += row.top - viewport.top
      if (row.bottom > viewport.bottom) list.current.scrollTop += row.bottom - viewport.bottom
    }
    const escape = e => { if (e.key === 'Escape') select(null) }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [selected])

  function change(next) {
    select(null)
    setFilters(next)
  }

  return <section aria-label="Competitor Map" className="cm" data-html2canvas-ignore="true">
    <div className="flex items-center flex-wrap gap-3">
      <MapPinned className="text-orange-400" />
      <h2 className="font-display text-2xl">Competitor Map</h2>
      {demo && <span className="text-amber-300 text-sm">Sample data · fictional locations</span>}
    </div>
    <FilterBar {...{ filters, change, services }} hasOwner={ownerLocated} />
    <div className="cm-layout">
      <div className="cm-list" ref={list}>
        <p className="text-slate-400 text-xs px-3 py-2" role="status">
          {competitorCount === 0 ? 'No matching competitors' : `${competitorCount} competitors`}
        </p>
        {visible.map(b => <button key={b.id} aria-pressed={selectedId === b.id}
          onClick={() => select(b.id)}>
          <i style={{ background: b.color }} />
          <span className="min-w-0">
            <strong className="block truncate">{b.isMine ? `You · ${b.name}` : b.name}</strong>
            <span className="block text-xs text-slate-300 mt-1">
              {[b.rating != null && `${b.rating} ★`, b.score != null && `${b.score}/10`,
                b.distance != null && `${b.distance.toFixed(2)} km`]
                .filter(Boolean).join(' · ')}
            </span>
          </span>
        </button>)}
      </div>
      <div className="cm-stage">
        {buildings.length ? <Suspense fallback={<div className="cm-message">Loading map…</div>}>
          <MapView buildings={buildings} selected={selected} onSelect={select} />
        </Suspense> : <div className="cm-message">No locations to display</div>}
        {selected && <InfoPanel key={selected.id} business={selected} close={() => select(null)} />}
      </div>
    </div>
    <footer>
      {ownerLocated && <span><i className="bg-orange-400" />You</span>}
      <span><i className="bg-blue-400" />Competitor</span>
      <span><i className="bg-yellow-400" />Top score</span>
      <span>Height: 40–140 m by score (0–10) · Unscored: 90 m</span>
    </footer>
    {!demo && <p className="mt-2 text-xs text-slate-400">
      Scores are report estimates and may use simulated service and pricing data.
    </p>}
  </section>
}
