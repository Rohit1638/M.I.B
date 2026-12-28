import { motion } from 'framer-motion'
import { Sun, Moon } from 'lucide-react'

export default function DarkModeToggle({ dark, toggle }) {
  return (
    <motion.button
      onClick={toggle}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      className="fixed top-5 right-5 z-50 w-10 h-10 rounded-2xl card flex items-center justify-center
                 shadow-card hover:shadow-warm transition-shadow cursor-pointer"
      aria-label="Toggle dark mode"
    >
      <motion.div
        key={dark ? 'moon' : 'sun'}
        initial={{ rotate: -30, opacity: 0 }}
        animate={{ rotate: 0, opacity: 1 }}
        exit={{ rotate: 30, opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        {dark
          ? <Sun size={16} className="text-amber-400" />
          : <Moon size={16} className="text-gray-500" />
        }
      </motion.div>
    </motion.button>
  )
}
