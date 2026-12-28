import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useState, useEffect } from 'react'
import Landing from './pages/Landing'
import InputPage from './pages/InputPage'
import Loading from './pages/Loading'
import Report from './pages/Report'
import DarkModeToggle from './components/DarkModeToggle'
import AIAssistant from './components/AIAssistant'

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  const [report, setReport] = useState(null)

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
          <Route path="/analyze" element={<InputPage setReport={setReport} />} />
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
