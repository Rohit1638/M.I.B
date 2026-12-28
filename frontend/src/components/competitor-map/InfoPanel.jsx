import { Star, X } from 'lucide-react'
import { located } from './businesses'

export default function InfoPanel({ business: b, close }) {
  const location = b.address || (located(b) ? `${b.lat},${b.lng}` : '')
  const query = [b.name, location].filter(Boolean).join(', ')
  const fields = [
    ['Score', b.score != null ? `${b.score}/10` : null],
    ['Rating', b.rating != null ? `${b.rating} ★` : null],
    ['Reviews', b.reviewCount?.toLocaleString()],
    ['Distance from you', b.distance != null ? `${b.distance.toFixed(2)} km` : null],
    ['Services', b.services?.join(' · ')],
    ['Price range', b.priceRange],
    ['Strengths', b.strengths?.join(' · ')],
    ['Weaknesses', b.weaknesses?.join(' · ')],
  ]
  return <aside className="cm-panel" aria-label="Business details" aria-live="polite">
    <button aria-label="Close details" className="float-right p-1 rounded-full hover:bg-slate-700" onClick={close}>
      <X size={19} />
    </button>
    <h3 className="font-semibold text-lg pr-8" style={{ color: b.color }}>{b.name}</h3>
    {b.address && <p className="text-slate-300 mt-1">{b.address}</p>}
    <dl className="my-3">
      {fields.map(([label, value]) => value != null && value !== '' &&
        <div key={label} className="flex flex-wrap justify-between gap-x-4 py-2 border-t border-white/10">
          <dt className="text-slate-400">{label}</dt><dd>{value}</dd>
        </div>)}
    </dl>
    {b.name && <a className="flex gap-2 justify-center items-center rounded-xl py-2.5 bg-orange-400 hover:bg-orange-300 text-slate-950 font-semibold"
      target="_blank" rel="noopener noreferrer"
      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`}>
      <Star size={15} />View Google Reviews
    </a>}
  </aside>
}
