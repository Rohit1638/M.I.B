import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useState, useEffect } from 'react'
import Landing from './pages/Landing'
import InputPage from './pages/InputPage'
import Loading from './pages/Loading'
import Report from './pages/Report'
import DarkModeToggle from './components/DarkModeToggle'
import AIAssistant from './components/AIAssistant'

const REPORT_KEY = 'mib:report:v1'

function restoreReport() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(REPORT_KEY))
    return saved?.report_id && Array.isArray(saved.competitors) ? saved : null
  } catch {
    return null
  }
}

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  const [report, setReport] = useState(restoreReport)

  function saveReport(data) {
    setReport(data)
    try {
      // Don't restore an older report if the new one exceeds the storage quota.
      sessionStorage.removeItem(REPORT_KEY)
      sessionStorage.setItem(REPORT_KEY, JSON.stringify(data))
    } catch {
      // Keep the current report usable even when browser storage is unavailable.
    }
  }

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])

  return (
    <BrowserRouter>
      <div className="min-h-screen transition-colors duration-300">
        <DarkModeToggle dark={dark} toggle={() => setDark(d => !d)} />
        <Routes>
          <Route path="/"        element={<Landing />} />
          <Route path="/analyze" element={<InputPage setReport={saveReport} />} />
          <Route path="/loading" element={<Loading />} />
          <Route path="/report"  element={<Report report={report} />} />
        </Routes>
        {report && <AIAssistant reportId={report.report_id} />}
        <Toaster position="top-right" toastOptions={{
          style: { borderRadius: '16px', fontFamily: 'Plus Jakarta Sans' }
        }} />
      </div>
    </BrowserRouter>
  )
}
