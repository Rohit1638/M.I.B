import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { BarChart2, MapPin, Zap, TrendingUp, ArrowRight, Sparkles } from 'lucide-react'

const fade = { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0 } }
const stagger = { show: { transition: { staggerChildren: 0.12 } } }

const features = [
  {
    icon: BarChart2,
    title: 'Competitor Insights',
    desc: 'Deep-dive into every competitor — ratings, pricing, services, and weaknesses.',
    color: 'bg-orange-50 text-orange-500 dark:bg-orange-950',
  },
  {
    icon: Zap,
    title: 'Market Gaps',
    desc: 'Discover underserved niches your rivals are ignoring — your entry wedge.',
    color: 'bg-amber-50 text-amber-500 dark:bg-amber-950',
  },
  {
    icon: TrendingUp,
    title: 'AI Strategy',
    desc: 'Get a personalized launch playbook: pricing, differentiation, location.',
    color: 'bg-yellow-50 text-yellow-600 dark:bg-yellow-950',
  },
]

const steps = ['Enter your location', 'Tell us your business idea', 'Get AI-powered insights in 30 seconds']

export default function Landing() {
  const nav = useNavigate()

  return (
    <div className="overflow-x-hidden">
      {/* ── Hero ── */}
      <section className="relative min-h-screen flex items-center justify-center px-6">
        {/* Warm radial background */}
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute top-[-20%] left-[-10%] w-[70vw] h-[70vw] rounded-full
                          bg-gradient-radial from-brand-100 via-warm-100 to-transparent opacity-70" />
          <div className="absolute bottom-[-10%] right-[-5%] w-[50vw] h-[50vw] rounded-full
                          bg-gradient-radial from-amber-50 to-transparent opacity-60" />
          {/* Subtle grid */}
          <div className="absolute inset-0 opacity-[0.03]"
               style={{ backgroundImage: 'linear-gradient(#000 1px,transparent 1px),linear-gradient(90deg,#000 1px,transparent 1px)', backgroundSize: '40px 40px' }} />
        </div>

        <motion.div
          variants={stagger}
          initial="hidden"
          animate="show"
          className="max-w-3xl mx-auto text-center"
        >
          <motion.div variants={fade}
            className="inline-flex items-center gap-2 bg-brand-50 dark:bg-brand-950 border border-brand-200
                       dark:border-brand-800 rounded-full px-4 py-2 text-sm font-medium text-brand-600
                       dark:text-brand-300 mb-6"
          >
            <Sparkles size={14} />
            AI-Powered Market Intelligence
          </motion.div>

          <motion.h1 variants={fade}
            className="font-display text-5xl md:text-7xl text-gray-900 dark:text-white leading-tight mb-6"
          >
            Start Your Business
            <span className="block text-brand-500 italic"> Smarter.</span>
          </motion.h1>

          <motion.p variants={fade}
            className="text-lg md:text-xl text-gray-500 dark:text-gray-400 mb-10 max-w-xl mx-auto"
          >
            Instant competitor analysis, market gap detection, and AI strategy — before you spend a single rupee.
          </motion.p>

          <motion.div variants={fade} className="flex flex-col sm:flex-row gap-4 justify-center">
            <button onClick={() => nav('/analyze')}
              className="btn-primary flex items-center gap-2 text-base justify-center group"
            >
              Analyze My Idea
              <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </button>
            <button onClick={() => document.getElementById('how').scrollIntoView({ behavior: 'smooth' })}
              className="btn-secondary text-base"
            >
              See How It Works
            </button>
          </motion.div>

          {/* Floating stats */}
          <motion.div variants={fade}
            className="mt-16 grid grid-cols-3 gap-4 max-w-lg mx-auto"
          >
            {[['60+', 'Business sectors'], ['Live', 'Google Maps data'], ['30s', 'Analysis time']].map(([val, lbl]) => (
              <div key={lbl} className="card p-4 text-center">
                <div className="font-display text-2xl text-brand-500">{val}</div>
                <div className="text-xs text-gray-500 mt-1">{lbl}</div>
              </div>
            ))}
          </motion.div>
        </motion.div>
      </section>

      {/* ── How it works ── */}
      <section id="how" className="py-24 px-6 bg-warm-100 dark:bg-gray-950">
        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="section-title mb-3">How It Works</h2>
            <p className="text-gray-500">Three steps to market clarity</p>
          </motion.div>

          <div className="flex flex-col md:flex-row items-start gap-8">
            {steps.map((step, i) => (
              <motion.div key={i}
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: i * 0.15 }}
                className="flex-1 flex flex-col items-center text-center"
              >
                <div className="w-12 h-12 rounded-2xl bg-brand-500 text-white font-bold text-xl
                                flex items-center justify-center mb-4 shadow-warm">
                  {i + 1}
                </div>
                <p className="text-gray-700 dark:text-gray-300 font-medium">{step}</p>
                {i < steps.length - 1 && (
                  <div className="hidden md:block absolute" />
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Feature cards ── */}
      <section className="py-24 px-6">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="section-title mb-3">Everything You Need</h2>
            <p className="text-gray-500">Built for first-time and experienced entrepreneurs alike</p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6">
            {features.map((f, i) => (
              <motion.div key={f.title}
                initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: i * 0.1 }}
                whileHover={{ y: -4 }}
                className="card p-8 cursor-default"
              >
                <div className={`w-12 h-12 rounded-2xl ${f.color} flex items-center justify-center mb-5`}>
                  <f.icon size={22} />
                </div>
                <h3 className="font-semibold text-gray-900 dark:text-white text-lg mb-2">{f.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA Banner ── */}
      <section className="py-20 px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }} whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="max-w-3xl mx-auto card p-12 text-center bg-gradient-to-br from-brand-500 to-amber-500
                     border-0 text-white shadow-float"
        >
          <h2 className="font-display text-4xl mb-4">Ready to find your edge?</h2>
          <p className="mb-8 opacity-90">No sign-up required. Just your location and idea.</p>
          <button onClick={() => nav('/analyze')}
            className="bg-white text-brand-600 font-semibold px-8 py-4 rounded-2xl hover:shadow-lg
                       hover:-translate-y-0.5 transition-all duration-200"
          >
            Start Free Analysis →
          </button>
        </motion.div>
      </section>

      {/* ── Footer ── */}
      <footer className="py-8 text-center text-gray-400 text-sm border-t border-warm-100 dark:border-gray-800">
        <div className="flex items-center justify-center gap-2">
          <MapPin size={14} className="text-brand-400" />
          Market Intelligence AI — Built for Indian entrepreneurs
        </div>
      </footer>
    </div>
  )
}
