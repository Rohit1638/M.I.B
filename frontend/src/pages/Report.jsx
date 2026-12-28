import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid,
} from 'recharts'
import {
  ArrowLeft, Star, TrendingUp, Zap, MapPin, BarChart2,
  Download, Mail, MessageCircle, Phone
} from 'lucide-react'
import CompetitorMap from '../components/competitor-map/CompetitorMap'
import ExportShare from '../components/ExportShare'

const fade = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }

function ViabilityBadge({ label, score }) {
  const colors = { High: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300',
                   Moderate: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
                   Low: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300' }
  return (
    <span className={`${colors[label] || colors.Moderate} px-3 py-1 rounded-full text-sm font-semibold`}>
      {label} · {score}/100
    </span>
  )
}

function SectionHeader({ icon, title }) {
  return (
    <div className="flex items-center gap-3 mb-6">
      <div className="w-10 h-10 rounded-2xl bg-brand-50 dark:bg-brand-950 flex items-center justify-center text-lg">
        {icon}
      </div>
      <h2 className="font-display text-2xl text-gray-900 dark:text-white">{title}</h2>
    </div>
  )
}

function CompetitorCard({ c }) {
  return (
    <motion.div whileHover={{ y: -3 }} className="card p-5 transition-shadow hover:shadow-warm">
      <div className="flex justify-between items-start mb-3">
        <div>
          <h3 className="font-semibold text-gray-900 dark:text-white text-sm leading-tight">{c.name}</h3>
          <p className="text-xs text-gray-400 mt-0.5">{c.location || c.business_subtype}</p>
        </div>
        <div className="text-right">
          <div className="font-bold text-brand-500 text-lg">{c.score}/10</div>
          <div className="flex items-center gap-1 text-xs text-amber-500">
            <Star size={11} fill="currentColor" /> {c.rating}
          </div>
        </div>
      </div>

      {/* Score bar */}
      <div className="h-1.5 bg-warm-200 dark:bg-gray-700 rounded-full mb-3 overflow-hidden">
        <div className="h-full bg-gradient-to-r from-brand-400 to-amber-400 rounded-full"
             style={{ width: `${c.score * 10}%` }} />
      </div>

      {/* Strengths / Weaknesses */}
      {c.strengths?.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-1.5">
          {c.strengths.slice(0, 2).map(s => (
            <span key={s} className="text-[10px] bg-green-50 dark:bg-green-950 text-green-600 dark:text-green-400
                                      px-2 py-0.5 rounded-full">{s}</span>
          ))}
        </div>
      )}
      {c.weaknesses?.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {c.weaknesses.slice(0, 1).map(w => (
            <span key={w} className="text-[10px] bg-red-50 dark:bg-red-950 text-red-500 dark:text-red-400
                                      px-2 py-0.5 rounded-full">{w}</span>
          ))}
        </div>
      )}
      <div className="text-xs text-gray-400 mt-2">{c.review_count} reviews · ₹{c.avg_price_inr || 0} avg</div>
    </motion.div>
  )
}

export default function Report({ report }) {
  const nav = useNavigate()
  if (!report) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-gray-400">No report found. Run an analysis first.</p>
        <button onClick={() => nav('/analyze')} className="btn-primary">Analyze Now</button>
      </div>
    )
  }

  const v  = report.business_viability
  const pr = report.pricing_analysis
  const li = report.location_intelligence

  // Chart data
  const compChartData = report.competitors?.slice(0, 8).map(c => ({
    name: c.name.split(' ').slice(0, 2).join(' '),
    score: c.score,
    rating: c.rating,
  })) || []

  const viabilityData = v?.factors?.component_scores
    ? Object.entries(v.factors.component_scores).map(([k, val]) => ({
        subject: k.charAt(0).toUpperCase() + k.slice(1),
        A: val,
        fullMark: 30,
      }))
    : []

  const pricingData = pr?.per_service_summary
    ? Object.entries(pr.per_service_summary).slice(0, 8).map(([k, val]) => ({
        name: k, avg: val.avg, min: val.min, max: val.max,
      }))
    : []

  return (
    <div className="min-h-screen pb-32">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        className="sticky top-0 z-30 bg-white/80 dark:bg-gray-950/80 backdrop-blur border-b
                   border-warm-100 dark:border-gray-800 px-6 py-4"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => nav('/')}
              className="text-gray-400 hover:text-brand-500 transition-colors"
            >
              <ArrowLeft size={20} />
            </button>
            <div>
              <h1 className="font-semibold text-gray-900 dark:text-white text-sm">
                {report.business_type_display}
              </h1>
              <p className="text-xs text-gray-400 flex items-center gap-1">
                <MapPin size={10} /> {report.location}
              </p>
            </div>
          </div>
          <ViabilityBadge label={v?.label} score={v?.viability_score} />
        </div>
      </motion.div>

      <div className="max-w-6xl mx-auto px-6 py-10 space-y-10">

        {/* ── 1. Market Summary ── */}
        <motion.section variants={fade} initial="hidden" animate="show" className="card p-8">
          <SectionHeader icon="📊" title="Market Summary" />
          <div className="grid md:grid-cols-4 gap-4 mb-6">
            {[
              { label: 'Viability Score', value: `${v?.viability_score}/100`, sub: v?.label },
              { label: 'Competitors Found', value: report.total_competitors, sub: 'in your area' },
              { label: 'Market Median Price', value: `₹${pr?.median_price}`, sub: pr?.price_tier + ' tier' },
              { label: 'Your Entry Price', value: `₹${pr?.optimal_entry_price}`, sub: '8% below market' },
            ].map(({ label, value, sub }) => (
              <div key={label} className="bg-warm-50 dark:bg-gray-800 rounded-2xl p-5 text-center">
                <div className="font-display text-3xl text-brand-500 mb-1">{value}</div>
                <div className="text-xs text-gray-500 font-medium">{label}</div>
                <div className="text-xs text-gray-400 mt-0.5">{sub}</div>
              </div>
            ))}
          </div>
          <p className="text-gray-500 text-sm bg-warm-50 dark:bg-gray-800 rounded-2xl p-4">
            {v?.explanation}
          </p>
        </motion.section>

        <CompetitorMap key={report.report_id} report={report} />

        {/* ── 2. Competitors ── */}
        <motion.section variants={fade} initial="hidden" animate="show" transition={{ delay: 0.1 }}>
          <SectionHeader icon="🏪" title="Competitors" />
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            {report.competitors?.slice(0, 6).map(c => (
              <CompetitorCard key={c.name} c={c} />
            ))}
          </div>

          {/* Bar chart of scores */}
          {compChartData.length > 0 && (
            <div className="card p-6">
              <h3 className="font-medium text-gray-700 dark:text-gray-300 mb-4 text-sm">Competitor Score Comparison</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={compChartData} margin={{ left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0e4d0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#9ca3af' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} domain={[0, 10]} />
                  <Tooltip
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
                  />
                  <Bar dataKey="score" fill="#f07a00" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </motion.section>

        {/* ── 3. Pricing Analysis ── */}
        <motion.section variants={fade} initial="hidden" animate="show" transition={{ delay: 0.15 }} className="card p-8">
          <SectionHeader icon="💰" title="Pricing Analysis" />
          <div className="grid md:grid-cols-3 gap-4 mb-6">
            {[
              { label: 'Market Avg', value: `₹${pr?.average_price}` },
              { label: 'Min Price', value: `₹${pr?.price_range?.min}` },
              { label: 'Max Price', value: `₹${pr?.price_range?.max}` },
            ].map(({ label, value }) => (
              <div key={label} className="bg-warm-50 dark:bg-gray-800 rounded-2xl p-4 text-center">
                <div className="font-display text-2xl text-gray-900 dark:text-white">{value}</div>
                <div className="text-xs text-gray-500 mt-1">{label}</div>
              </div>
            ))}
          </div>
          <p className="text-sm text-gray-500 mb-6 bg-warm-50 dark:bg-gray-800 rounded-2xl p-4">
            {pr?.recommendation}
          </p>
          {pricingData.length > 0 && (
            <>
              <h3 className="font-medium text-gray-700 dark:text-gray-300 mb-3 text-sm">Price by Service</h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={pricingData} layout="vertical" margin={{ left: 80 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0e4d0" />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#9ca3af' }}
                         tickFormatter={v => `₹${v}`} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: '#9ca3af' }} width={80} />
                  <Tooltip formatter={v => `₹${v}`}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
                  />
                  <Bar dataKey="avg" fill="#ffb96e" radius={[0, 6, 6, 0]} name="Avg Price" />
                </BarChart>
              </ResponsiveContainer>
            </>
          )}
        </motion.section>

        {/* ── 4. Market Gaps ── */}
        <motion.section variants={fade} initial="hidden" animate="show" transition={{ delay: 0.2 }} className="card p-8">
          <SectionHeader icon="⚡" title="Market Gaps" />
          <div className="space-y-3">
            {report.market_gaps?.map((gap, i) => (
              <motion.div key={i}
                initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.06 }}
                className="flex items-start gap-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-100
                           dark:border-amber-900 rounded-2xl p-4"
              >
                <Zap size={16} className="text-amber-500 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-gray-700 dark:text-gray-300">{gap}</p>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* ── 5. Location Intelligence ── */}
        {li && (
          <motion.section variants={fade} initial="hidden" animate="show" transition={{ delay: 0.25 }} className="card p-8">
            <SectionHeader icon="📍" title="Location Intelligence" />
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <div className="text-sm text-gray-500 mb-1">Best nearby location</div>
                <div className="font-semibold text-gray-900 dark:text-white">{li.recommended_location}</div>
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-xs text-gray-400">Hotspot score</span>
                  <div className="flex-1 h-2 bg-warm-200 dark:bg-gray-700 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-brand-400 to-amber-400 rounded-full"
                         style={{ width: `${(li.hotspot_score / 10) * 100}%` }} />
                  </div>
                  <span className="text-sm font-bold text-brand-500">{li.hotspot_score}/10</span>
                </div>
              </div>
              <div className="bg-warm-50 dark:bg-gray-800 rounded-2xl p-4 text-sm text-gray-600 dark:text-gray-300">
                {li.recommendation}
              </div>
            </div>

            {/* Top hotspots list */}
            {li.hotspot_ranking?.slice(0, 4).map((h, i) => (
              <div key={i}
                className="flex items-center gap-3 mt-3 py-2 border-b border-warm-100 dark:border-gray-800 last:border-0"
              >
                <span className="text-xs text-gray-400 w-4">{i + 1}</span>
                <span className="flex-1 text-sm text-gray-700 dark:text-gray-300">{h.name}</span>
                <span className="text-xs text-gray-400">{h.location}</span>
                <span className="text-xs font-bold text-brand-500">{h.hotspot_score}/10</span>
              </div>
            ))}
          </motion.section>
        )}

        {/* ── 6. Strategy ── */}
        <motion.section variants={fade} initial="hidden" animate="show" transition={{ delay: 0.3 }} className="card p-8">
          <SectionHeader icon="🚀" title="Strategy Suggestions" />
          <div className="space-y-3">
            {report.final_suggestions?.map((s, i) => {
              const tag = s.split(':')[0]
              const content = s.split(':').slice(1).join(':').trim()
              const tagColors = {
                'LEAD WITH': 'bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300',
                'QUICK WIN': 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300',
                'ENTRY PRICE': 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
                'DEFER': 'bg-gray-100 text-gray-500 dark:bg-gray-800',
                'EXPLOIT': 'bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400',
                'DIFFERENTIATE': 'bg-purple-100 text-purple-600 dark:bg-purple-950 dark:text-purple-300',
                'WATCH': 'bg-yellow-100 text-yellow-700 dark:bg-yellow-950 dark:text-yellow-300',
                'OUTLOOK': 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300',
              }
              return (
                <motion.div key={i}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-start gap-3 p-4 rounded-2xl bg-warm-50 dark:bg-gray-800"
                >
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-lg flex-shrink-0 ${tagColors[tag] || 'bg-gray-100 text-gray-500'}`}>
                    {tag}
                  </span>
                  <p className="text-sm text-gray-700 dark:text-gray-300 pt-0.5">{content || s}</p>
                </motion.div>
              )
            })}
          </div>
        </motion.section>

        {/* ── 7. Viability Radar ── */}
        {viabilityData.length > 0 && (
          <motion.section variants={fade} initial="hidden" animate="show" transition={{ delay: 0.35 }} className="card p-8">
            <SectionHeader icon="🎯" title="Viability Breakdown" />
            <ResponsiveContainer width="100%" height={300}>
              <RadarChart data={viabilityData}>
                <PolarGrid stroke="#f0e4d0" />
                <PolarAngleAxis dataKey="subject" tick={{ fontSize: 12, fill: '#9ca3af' }} />
                <PolarRadiusAxis tick={{ fontSize: 10 }} />
                <Radar name="Score" dataKey="A" stroke="#f07a00" fill="#f07a00" fillOpacity={0.25} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          </motion.section>
        )}

        {/* ── 8. Export & Share ── */}
        <ExportShare report={report} />

      </div>
    </div>
  )
}
