import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { MapPin, Store, ChevronDown, Loader2, ArrowLeft, Mic, Square, Sparkles } from 'lucide-react'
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

const EMPTY_FORM = {
  location: '',
  business_type: '',
  budget_range: '',
  target_audience: '',
  starting_capital: '',
  loan_amount: '',
  interest_rate: '',
  loan_tenure_months: '',
  expected_monthly_rent: '',
}

function moneyValue(v) {
  if (v === null || v === undefined || v === '') return ''
  return String(v)
}

export default function InputPage({ setReport }) {
  const nav = useNavigate()
  const [form, setForm] = useState(EMPTY_FORM)
  const [showAdv, setShowAdv] = useState(false)
  const [loading, setLoading] = useState(false)
  const [btQuery, setBtQuery] = useState('')
  const [nlText, setNlText] = useState('')
  const [parsing, setParsing] = useState(false)
  const [recording, setRecording] = useState(false)
  const [review, setReview] = useState(null)

  const mediaRef = useRef(null)
  const chunksRef = useRef([])
  const stopTimerRef = useRef(null)

  const filtered = BUSINESS_SUGGESTIONS.filter(s =>
    s.toLowerCase().includes(btQuery.toLowerCase()) && btQuery.length > 0
  )

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  function applyParsed(data) {
    const fin = data.financials || {}
    setForm(f => ({
      ...f,
      location: data.location || f.location,
      business_type: data.business_type || f.business_type,
      budget_range: data.budget_range || f.budget_range,
      target_audience: data.target_audience || f.target_audience,
      starting_capital: moneyValue(fin.starting_capital) || f.starting_capital,
      loan_amount: moneyValue(fin.loan_amount) || f.loan_amount,
      interest_rate: moneyValue(fin.interest_rate) || f.interest_rate,
      loan_tenure_months: moneyValue(fin.loan_tenure_months) || f.loan_tenure_months,
      expected_monthly_rent: moneyValue(fin.expected_monthly_rent) || f.expected_monthly_rent,
    }))
    if (data.business_type) setBtQuery('')
    const hasFin = ['starting_capital', 'loan_amount', 'interest_rate', 'loan_tenure_months', 'expected_monthly_rent']
      .some(k => fin[k] !== null && fin[k] !== undefined && fin[k] !== '')
    if (hasFin || data.budget_range || data.target_audience) setShowAdv(true)
    setReview({
      transcript: data.transcript || nlText,
      missing: data.missing_fields || [],
      notes: data.notes || '',
    })
  }

  async function parsePayload({ text, blob } = {}) {
    setParsing(true)
    try {
      let data
      if (blob) {
        const fd = new FormData()
        if (text) fd.append('text', text)
        fd.append('audio', blob, 'idea.webm')
        const res = await axios.post('/api/parse-input', fd, { timeout: 90000 })
        data = res.data
      } else {
        const res = await axios.post('/api/parse-input', { text }, { timeout: 60000 })
        data = res.data
      }
      applyParsed(data)
      if (data.missing_fields?.length) {
        toast('Check the highlighted fields before generating the report.')
      } else {
        toast.success('Details filled in. Review them before generating the report.')
      }
    } catch (err) {
      const msg = err.response?.data?.detail || 'Could not parse that. Please fill the form yourself.'
      toast.error(typeof msg === 'string' ? msg : 'Could not parse that. Please fill the form yourself.')
    } finally {
      setParsing(false)
    }
  }

  async function handleParseText() {
    if (!nlText.trim()) {
      toast.error('Describe your idea first, or fill the form below.')
      return
    }
    await parsePayload({ text: nlText.trim() })
  }

  async function toggleRecord() {
    if (recording) {
      mediaRef.current?.stop()
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      toast.error('Voice recording is not supported in this browser. Please type instead.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : ''
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = e => { if (e.data?.size) chunksRef.current.push(e.data) }
      recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop())
        setRecording(false)
        if (stopTimerRef.current) clearTimeout(stopTimerRef.current)
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        if (!blob.size) {
          toast.error('No audio captured. Please type your idea instead.')
          return
        }
        await parsePayload({ text: nlText.trim(), blob })
      }
      mediaRef.current = recorder
      recorder.start()
      setRecording(true)
      stopTimerRef.current = setTimeout(() => {
        if (mediaRef.current?.state === 'recording') mediaRef.current.stop()
      }, 30000)
    } catch {
      toast.error('Microphone permission is needed for voice input. Please type instead.')
    }
  }

  async function handleSubmit() {
    if (!form.location.trim()) { toast.error('Please enter a location'); return }
    if (!form.business_type.trim()) { toast.error('Please enter your business type'); return }

    setLoading(true)
    nav('/loading')

    const financials = {
      starting_capital: form.starting_capital === '' ? undefined : Number(form.starting_capital),
      loan_amount: form.loan_amount === '' ? undefined : Number(form.loan_amount),
      interest_rate: form.interest_rate === '' ? undefined : Number(form.interest_rate),
      loan_tenure_months: form.loan_tenure_months === '' ? undefined : Number(form.loan_tenure_months),
      expected_monthly_rent: form.expected_monthly_rent === '' ? undefined : Number(form.expected_monthly_rent),
    }
    const hasFinancials = Object.values(financials).some(v => v !== undefined && !Number.isNaN(v))

    try {
      const { data } = await axios.post('/api/analyze', {
        location: form.location,
        business_type: form.business_type,
        budget_range: form.budget_range || undefined,
        target_audience: form.target_audience || undefined,
        max_results: 20,
        financials: hasFinancials ? financials : undefined,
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
      <div className="absolute top-0 right-0 w-96 h-96 rounded-full bg-brand-50 dark:bg-brand-950
                      blur-3xl opacity-60 -z-10" />

      <motion.div
        initial={{ opacity: 0, y: 32 }} animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-xl"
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
              Speak or type in your own words, review the filled form, then generate the report.
            </p>
          </div>

          {/* Natural language intake */}
          <div className="mb-6 p-4 rounded-2xl bg-warm-50 dark:bg-gray-800 border border-warm-100 dark:border-gray-700">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Describe your idea in your own words
            </label>
            <textarea
              className="input-field min-h-[96px] resize-y"
              placeholder="e.g. I want to open a salon in Anna Nagar with 5L savings and a 10L loan at 12% for 3 years"
              value={nlText}
              onChange={e => setNlText(e.target.value)}
            />
            <div className="flex flex-wrap gap-2 mt-3">
              <button
                type="button"
                onClick={handleParseText}
                disabled={parsing || recording}
                className="btn-secondary text-sm flex items-center gap-2 disabled:opacity-50"
              >
                {parsing ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                Parse
              </button>
              <button
                type="button"
                onClick={toggleRecord}
                disabled={parsing}
                className={`text-sm px-4 py-2 rounded-2xl font-medium flex items-center gap-2 transition-all ${
                  recording
                    ? 'bg-red-500 text-white animate-pulse'
                    : 'bg-white dark:bg-gray-900 border border-warm-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-brand-400 hover:text-brand-500'
                }`}
              >
                {recording ? <Square size={14} /> : <Mic size={15} />}
                {recording ? 'Stop & parse' : 'Speak'}
              </button>
            </div>
            <p className="text-xs text-gray-400 mt-2">
              English, Hinglish, or Tanglish is fine. Parsing fills the form — it does not run the report.
            </p>
          </div>

          {review && (
            <div className="mb-6 rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-4">
              <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                Check these details before generating the report.
              </p>
              {review.transcript && (
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                  Transcript: {review.transcript}
                </p>
              )}
              {review.missing?.length > 0 && (
                <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                  Missing: {review.missing.join(', ')}
                </p>
              )}
              {review.notes && (
                <p className="text-xs text-gray-500 mt-1">{review.notes}</p>
              )}
            </div>
          )}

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

                  <div className="grid sm:grid-cols-2 gap-3 pt-1">
                    {[
                      ['starting_capital', 'Starting capital (₹)', 'e.g. 500000'],
                      ['loan_amount', 'Loan amount (₹)', 'e.g. 1000000'],
                      ['interest_rate', 'Interest rate %', 'e.g. 12'],
                      ['loan_tenure_months', 'Tenure (months)', 'e.g. 36'],
                      ['expected_monthly_rent', 'Expected monthly rent (₹)', 'e.g. 40000'],
                    ].map(([key, label, placeholder]) => (
                      <div key={key} className={key === 'expected_monthly_rent' ? 'sm:col-span-2' : ''}>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                          {label}
                        </label>
                        <input
                          type="number"
                          min="0"
                          className="input-field"
                          placeholder={placeholder}
                          value={form[key]}
                          onChange={e => set(key, e.target.value)}
                        />
                      </div>
                    ))}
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
