import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { MapPin, Store, ChevronDown, Loader2, ArrowLeft } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'

const BUSINESS_SUGGESTIONS = [
  'Salon','Café','Restaurant','Pharmacy','Gym','Grocery',
  'Bakery','Clinic','Tuition Center','Cloud Kitchen','Pet Shop',
  'Clothing Boutique','Electronics Store','Dental Clinic',
  'Car Service Center','Yoga Studio','Juice Bar','Fast Food',
  'Interior Design','Driving School',
]

const BUDGETS = ['Under ₹5L','₹5L – ₹15L','₹15L – ₹50L','Above ₹50L']
const AUDIENCES = ['General public','College students','Families','Working professionals','Seniors','Kids/parents']

export default function InputPage({ setReport }) {
  const nav = useNavigate()
  const [form, setForm] = useState({
    location: '', business_type: '', budget_range: '', target_audience: '',
  })
  const [showAdv, setShowAdv] = useState(false)
  const [loading, setLoading] = useState(false)
  const [btQuery, setBtQuery] = useState('')

  const filtered = BUSINESS_SUGGESTIONS.filter(s =>
    s.toLowerCase().includes(btQuery.toLowerCase()) && btQuery.length > 0
  )

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  async function handleSubmit() {
    if (!form.location.trim()) { toast.error('Please enter a location'); return }
    if (!form.business_type.trim()) { toast.error('Please enter your business type'); return }

    setLoading(true)
    nav('/loading')

    try {
      const { data } = await axios.post('/api/analyze', {
        location: form.location,
        business_type: form.business_type,
        budget_range: form.budget_range || undefined,
        target_audience: form.target_audience || undefined,
        max_results: 20,
      }, { timeout: 60000 })

      setReport(data)
      nav('/report')
    } catch (err) {
      const msg = err.response?.data?.detail || 'Analysis failed. Check your connection.'
      toast.error(msg)
      nav('/analyze')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-16">
      {/* Background blob */}
      <div className="absolute top-0 right-0 w-96 h-96 rounded-full bg-brand-50 dark:bg-brand-950
                      blur-3xl opacity-60 -z-10" />

      <motion.div
        initial={{ opacity: 0, y: 32 }} animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg"
      >
        <button onClick={() => nav('/')}
          className="flex items-center gap-2 text-gray-400 hover:text-brand-500 transition-colors mb-8 text-sm"
        >
          <ArrowLeft size={16} /> Back to home
        </button>

        <div className="card p-8 md:p-10">
          <div className="mb-8">
            <h1 className="font-display text-3xl text-gray-900 dark:text-white mb-2">
              Analyze Your Idea
            </h1>
            <p className="text-gray-500 text-sm">
              Fill in the details and we'll generate a full market report in ~30 seconds.
            </p>
          </div>

          {/* Location */}
          <div className="mb-5">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              📍 Location
            </label>
            <div className="relative">
              <MapPin size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                className="input-field pl-10"
                placeholder="e.g. Anna Nagar, Chennai"
                value={form.location}
                onChange={e => set('location', e.target.value)}
              />
            </div>
            <p className="text-xs text-gray-400 mt-1.5">
              Be specific — neighbourhood + city works best.
            </p>
          </div>

          {/* Business Type with autocomplete */}
          <div className="mb-5 relative">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              🏪 Business Type
            </label>
            <div className="relative">
              <Store size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                className="input-field pl-10"
                placeholder="e.g. Salon, Medical Shop, Cloud Kitchen"
                value={form.business_type}
                onChange={e => { set('business_type', e.target.value); setBtQuery(e.target.value) }}
              />
            </div>
            <AnimatePresence>
              {filtered.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="absolute z-20 left-0 right-0 mt-1 card overflow-hidden shadow-float"
                >
                  {filtered.slice(0, 6).map(s => (
                    <button key={s} onClick={() => { set('business_type', s); setBtQuery('') }}
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-warm-100 dark:hover:bg-gray-800
                                 transition-colors text-gray-700 dark:text-gray-300"
                    >
                      {s}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
            {/* Quick pills */}
            <div className="flex flex-wrap gap-2 mt-3">
              {['Salon','Café','Restaurant','Gym','Pharmacy'].map(s => (
                <button key={s} onClick={() => { set('business_type', s); setBtQuery('') }}
                  className={`text-xs px-3 py-1 rounded-full border transition-all ${
                    form.business_type === s
                      ? 'bg-brand-500 text-white border-brand-500'
                      : 'border-warm-200 dark:border-gray-700 text-gray-500 hover:border-brand-400 hover:text-brand-500'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Advanced toggle */}
          <button onClick={() => setShowAdv(v => !v)}
            className="flex items-center gap-2 text-sm text-gray-400 hover:text-brand-500 transition-colors mb-4"
          >
            <ChevronDown size={14} className={`transition-transform ${showAdv ? 'rotate-180' : ''}`} />
            {showAdv ? 'Hide' : 'Add'} optional details
          </button>

          <AnimatePresence>
            {showAdv && (
              <motion.div
                initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }} className="overflow-hidden"
              >
                <div className="space-y-4 pb-2">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      💰 Budget Range
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {BUDGETS.map(b => (
                        <button key={b} onClick={() => set('budget_range', b)}
                          className={`text-sm py-2 px-3 rounded-xl border text-left transition-all ${
                            form.budget_range === b
                              ? 'bg-brand-50 dark:bg-brand-950 border-brand-400 text-brand-600 dark:text-brand-300'
                              : 'border-warm-200 dark:border-gray-700 text-gray-500 hover:border-brand-300'
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      🎯 Target Audience
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {AUDIENCES.map(a => (
                        <button key={a} onClick={() => set('target_audience', a)}
                          className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                            form.target_audience === a
                              ? 'bg-brand-500 text-white border-brand-500'
                              : 'border-warm-200 dark:border-gray-700 text-gray-500 hover:border-brand-400'
                          }`}
                        >
                          {a}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.button
            onClick={handleSubmit}
            disabled={loading}
            whileHover={{ scale: loading ? 1 : 1.01 }}
            whileTap={{ scale: 0.98 }}
            className="btn-primary w-full mt-6 flex items-center justify-center gap-3 text-base"
          >
            {loading ? (
              <><Loader2 size={18} className="animate-spin" /> Analyzing…</>
            ) : (
              '🚀 Generate Market Report'
            )}
          </motion.button>

          <p className="text-center text-xs text-gray-400 mt-4">
            Takes ~30 seconds · No sign-up required
          </p>
        </div>
      </motion.div>
    </div>
  )
}
