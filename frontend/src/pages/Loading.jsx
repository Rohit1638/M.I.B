import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const STEPS = [
  { icon: '🗺️', label: 'Locating competitors on Google Maps…' },
  { icon: '💰', label: 'Analysing pricing across the market…' },
  { icon: '⚡', label: 'Detecting underserved market gaps…' },
  { icon: '🏆', label: 'Scoring competitor strengths…' },
  { icon: '🧠', label: 'Generating your AI strategy…' },
  { icon: '📊', label: 'Assembling the final report…' },
]

export default function Loading() {
  const [current, setCurrent] = useState(0)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const stepTime = 4800 / STEPS.length  // spread over ~4.8 s display
    const interval = setInterval(() => {
      setCurrent(c => {
        if (c >= STEPS.length - 1) { clearInterval(interval); return c }
        return c + 1
      })
    }, stepTime)

    const prog = setInterval(() => {
      setProgress(p => Math.min(p + 1.2, 95))
    }, 100)

    return () => { clearInterval(interval); clearInterval(prog) }
  }, [])

  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      {/* Ambient blobs */}
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <motion.div
          animate={{ scale: [1, 1.15, 1], opacity: [0.4, 0.6, 0.4] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-brand-100 dark:bg-brand-950 blur-3xl"
        />
        <motion.div
          animate={{ scale: [1.1, 1, 1.1], opacity: [0.3, 0.5, 0.3] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
          className="absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full bg-amber-100 dark:bg-amber-950 blur-3xl"
        />
      </div>

      <div className="w-full max-w-md text-center">
        {/* Pulsing icon */}
        <motion.div
          animate={{ scale: [1, 1.05, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="text-6xl mb-8"
        >
          {STEPS[current]?.icon}
        </motion.div>

        <h2 className="font-display text-3xl text-gray-900 dark:text-white mb-2">
          Analysing your market…
        </h2>
        <p className="text-gray-400 text-sm mb-10">This usually takes 20–40 seconds</p>

        {/* Progress bar */}
        <div className="bg-warm-200 dark:bg-gray-800 rounded-full h-2 mb-8 overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-brand-400 to-amber-400 rounded-full"
            style={{ width: `${progress}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>

        {/* Step list */}
        <div className="space-y-3 text-left">
          {STEPS.map((step, i) => {
            const done = i < current
            const active = i === current
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: i <= current ? 1 : 0.3, x: 0 }}
                transition={{ delay: i * 0.08 }}
                className={`flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-300 ${
                  active
                    ? 'bg-brand-50 dark:bg-brand-950 border border-brand-200 dark:border-brand-800'
                    : done
                    ? 'opacity-60'
                    : 'opacity-25'
                }`}
              >
                <span className="text-lg">{step.icon}</span>
                <span className={`text-sm flex-1 ${active ? 'text-brand-700 dark:text-brand-300 font-medium' : 'text-gray-500'}`}>
                  {step.label}
                </span>
                <AnimatePresence>
                  {done && (
                    <motion.span
                      initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
                      className="text-green-500 text-xs font-bold"
                    >
                      ✓
                    </motion.span>
                  )}
                  {active && (
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                      className="w-3 h-3 border-2 border-brand-400 border-t-transparent rounded-full"
                    />
                  )}
                </AnimatePresence>
              </motion.div>
            )
          })}
        </div>

        <p className="text-xs text-gray-400 mt-8">
          Powered by SerpAPI · Real Google Maps data
        </p>
      </div>
    </div>
  )
}
