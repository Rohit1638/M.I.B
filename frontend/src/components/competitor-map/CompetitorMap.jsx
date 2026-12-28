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
  const [position, setPosition] = useState(null)
  const [filters, setFilters] = useState(defaults)
  const [selectedId, select] = useState(null)
  const list = useRef(null)
  const all = useMemo(() => {
    if (demo) return decorate(sample)
    const data = fromReport({ ...report, competitors: report.competitors ?? [] })
    return decorate(data.map(b => b.isMine ? { ...b, ...position } : b))
  }, [report, position, demo])
  const visible = useMemo(() => all.filter(b => matches(b, filters)), [all, filters])
  const buildings = useMemo(() => visible.filter(located), [visible])
  const selected = visible.find(b => b.id === selectedId)
  const services = [...new Set(all.slice(1).flatMap(b => b.services ?? []))].sort()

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
      {demo ? <span className="text-amber-300 text-sm">Sample data · fictional locations</span> :
        <details className="text-sm w-full">
          <summary className="text-orange-300 cursor-pointer">
            {located(all[0]) ? 'Edit my location' : 'Set my location to enable distances and radius'}
          </summary>
          <form className="flex flex-wrap items-center gap-2 mt-2" onSubmit={e => {
            e.preventDefault()
            const form = e.currentTarget
            setPosition({ lat: Number(form.elements.lat.value), lng: Number(form.elements.lng.value) })
            select(null)
            form.parentElement.open = false
          }}>
            <input aria-label="Latitude" placeholder="Latitude" name="lat" type="number" step="any" required
              min="-85.051129" max="85.051129" defaultValue={all[0].lat} />
            <input aria-label="Longitude" placeholder="Longitude" name="lng" type="number" step="any" required
              min="-180" max="180" defaultValue={all[0].lng} />
            <button className="text-orange-300 p-2">Apply coordinates</button>
          </form>
        </details>}
    </div>
    <FilterBar {...{ filters, change, services }} hasOwner={located(all[0])} />
    <div className="cm-layout">
      <div className="cm-list" ref={list}>
        <p className="text-slate-400 text-xs px-3 py-2" role="status">
          {visible.length === 1 ? 'No matching competitors' : `${visible.length - 1} competitors`}
        </p>
        {visible.map(b => <button key={b.id} aria-pressed={selectedId === b.id}
          onClick={() => select(b.id)}>
          <i style={{ background: b.color }} />
          <span className="min-w-0">
            <strong className="block truncate">{b.isMine ? `You · ${b.name}` : b.name}</strong>
            <span className="block text-xs text-slate-300 mt-1">
              {[b.rating != null && `${b.rating} ★`, b.score != null && `${b.score}/10`,
                !located(b) ? 'Location unavailable' : b.distance != null && `${b.distance.toFixed(2)} km`]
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
      <span><i className="bg-orange-400" />You</span>
      <span><i className="bg-blue-400" />Competitor</span>
      <span><i className="bg-yellow-400" />Top score</span>
      <span>Height: 40–140 m by score (0–10) · Unscored: 90 m</span>
    </footer>
    {!demo && <p className="mt-2 text-xs text-slate-400">
      Scores are report estimates and may use simulated service and pricing data.
    </p>}
  </section>
}
