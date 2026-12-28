import { Search } from 'lucide-react'

export const defaults = { query: '', radius: '', rating: '', service: '' }

export default function FilterBar({ filters, change, services, hasOwner }) {
  const bind = key => ({
    value: filters[key],
    onChange: e => change({ ...filters, [key]: e.target.value }),
  })
  return <div className="cm-filters">
    <label className="relative">
      <Search size={16} className="absolute left-3 top-3 text-slate-400" />
      <input type="search" aria-label="Search competitors" placeholder="Search competitors" {...bind('query')} />
    </label>
    <select aria-label="Radius" disabled={!hasOwner} {...bind('radius')}>
      <option value="">All distances</option>
      {[1, 3, 5].map(n => <option key={n} value={n}>Within {n} km</option>)}
    </select>
    <select aria-label="Minimum rating" {...bind('rating')}>
      <option value="">Any rating</option>
      {[3, 3.5, 4, 4.5].map(n => <option key={n} value={n}>{n} ★ & up</option>)}
    </select>
    <select aria-label="Service" disabled={!services.length} {...bind('service')}>
      <option value="">All services</option>
      {services.map(s => <option key={s}>{s}</option>)}
    </select>
    <button onClick={() => change(defaults)}>Clear</button>
  </div>
}
