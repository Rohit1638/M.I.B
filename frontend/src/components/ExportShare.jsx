import { useState } from 'react'
import { motion } from 'framer-motion'
import { Download, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { downloadReportPdf } from '../utils/downloadReportPdf'

export default function ExportShare({ report }) {
  const [downloading, setDownloading] = useState(false)

  async function handleDownload() {
    if (downloading) return
    setDownloading(true)
    try {
      await downloadReportPdf(report)
      toast.success('PDF downloaded')
    } catch (err) {
      console.error(err)
      toast.error('Failed to generate the PDF.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
      className="card p-8"
    >
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-2xl bg-brand-50 dark:bg-brand-950 flex items-center justify-center text-lg">
          📤
        </div>
        <h2 className="font-display text-2xl text-gray-900 dark:text-white">Export</h2>
      </div>

      <button
        onClick={handleDownload}
        disabled={downloading}
        className="flex items-center gap-3 px-6 py-4 rounded-2xl border-2 transition-all duration-200 font-medium text-sm
                   border-warm-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200
                   hover:border-brand-400 hover:text-brand-600 hover:shadow-warm"
      >
        {downloading
          ? <><Loader2 size={18} className="animate-spin text-brand-500" /> Preparing PDF…</>
          : <><Download size={18} className="text-brand-500" /> Download PDF</>
        }
      </button>
    </motion.section>
  )
}
