import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageCircle, X, Send, Mic, MicOff, Loader2, Bot } from 'lucide-react'
import axios from 'axios'

const QUICK_QUESTIONS = [
  'What is the best service to launch first?',
  'How should I price against competitors?',
  'Which competitor is the biggest threat?',
  'What makes this market unique?',
]

export default function AIAssistant({ reportId }) {
  const [open,     setOpen]     = useState(false)
  const [input,    setInput]    = useState('')
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "Hi! I've read your market report. Ask me anything about your competitors, pricing strategy, or how to position your business. 🧠" }
  ])
  const [loading,  setLoading]  = useState(false)
  const [listening, setListening] = useState(false)
  const bottomRef  = useRef(null)
  const recognitionRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, open])

  // Build history in OpenAI format (exclude first greeting)
  const buildHistory = () =>
    messages.slice(1).map(m => ({ role: m.role, content: m.content }))

  async function send(text) {
    const q = (text || input).trim()
    if (!q || loading) return
    setInput('')
    setMessages(ms => [...ms, { role: 'user', content: q }])
    setLoading(true)

    try {
      const { data } = await axios.post('/api/chat', {
        report_id: reportId,
        message: q,
        history: buildHistory(),
      }, { timeout: 90000 })
      setMessages(ms => [...ms, { role: 'assistant', content: data.reply }])
    } catch {
      setMessages(ms => [...ms, {
        role: 'assistant',
        content: 'Sorry, I couldn\'t connect to the AI assistant. Make sure the backend is running and GEMINI_API_KEY is set.'
      }])
    } finally {
      setLoading(false)
    }
  }

  function toggleVoice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) {
      alert('Voice input is not supported in this browser. Try Chrome.')
      return
    }

    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }

    const recognition = new SR()
    recognition.lang = 'en-IN'
    recognition.continuous = false
    recognition.interimResults = false

    recognition.onstart  = () => setListening(true)
    recognition.onend    = () => setListening(false)
    recognition.onerror  = () => setListening(false)
    recognition.onresult = e => {
      const transcript = e.results[0][0].transcript
      setInput(transcript)
    }

    recognitionRef.current = recognition
    recognition.start()
  }

  return (
    <>
      {/* ── Floating button ── */}
      <motion.button
        onClick={() => setOpen(o => !o)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-500
                   to-amber-500 text-white shadow-float flex items-center justify-center"
        aria-label="Open AI Assistant"
      >
        <AnimatePresence mode="wait">
          {open
            ? <motion.div key="x" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }}>
                <X size={22} />
              </motion.div>
            : <motion.div key="chat" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }}>
                <MessageCircle size={22} />
              </motion.div>
          }
        </AnimatePresence>
        {/* Pulse ring */}
        {!open && (
          <span className="absolute inset-0 rounded-2xl animate-ping bg-brand-400 opacity-30" />
        )}
      </motion.button>

      {/* ── Chat panel ── */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 24 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="fixed bottom-24 right-6 z-50 w-[340px] sm:w-[380px] h-[520px] flex flex-col
                       card shadow-float overflow-hidden"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-brand-500 to-amber-500 px-5 py-4 flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
                <Bot size={16} className="text-white" />
              </div>
              <div>
                <div className="font-semibold text-white text-sm">Market AI Assistant</div>
                <div className="text-[10px] text-white/70">Powered by your report</div>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {messages.map((m, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-brand-500 text-white rounded-br-sm'
                      : 'bg-warm-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 rounded-bl-sm'
                  }`}>
                    {m.content}
                  </div>
                </motion.div>
              ))}

              {loading && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start">
                  <div className="bg-warm-100 dark:bg-gray-800 rounded-2xl rounded-bl-sm px-4 py-3 flex gap-1">
                    {[0, 0.2, 0.4].map(d => (
                      <motion.div key={d}
                        animate={{ y: [0, -4, 0] }}
                        transition={{ duration: 0.6, repeat: Infinity, delay: d }}
                        className="w-1.5 h-1.5 rounded-full bg-brand-400"
                      />
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Quick question chips (only at start) */}
              {messages.length === 1 && (
                <div className="space-y-2 mt-2">
                  <p className="text-xs text-gray-400 text-center">Try asking…</p>
                  {QUICK_QUESTIONS.map(q => (
                    <button key={q} onClick={() => send(q)}
                      className="w-full text-left text-xs px-3 py-2 rounded-xl bg-warm-50 dark:bg-gray-800
                                 border border-warm-200 dark:border-gray-700 text-gray-600 dark:text-gray-400
                                 hover:border-brand-400 hover:text-brand-600 transition-all"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              <div ref={bottomRef} />
            </div>

            {/* Input bar */}
            <div className="px-4 py-3 border-t border-warm-100 dark:border-gray-800 bg-white dark:bg-gray-900">
              <div className="flex items-center gap-2">
                <button
                  onClick={toggleVoice}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-all ${
                    listening
                      ? 'bg-red-500 text-white animate-pulse'
                      : 'bg-warm-100 dark:bg-gray-800 text-gray-500 hover:text-brand-500'
                  }`}
                  aria-label="Voice input"
                >
                  {listening ? <MicOff size={15} /> : <Mic size={15} />}
                </button>

                <input
                  className="flex-1 bg-warm-50 dark:bg-gray-800 rounded-xl px-3 py-2 text-sm
                             text-gray-800 dark:text-gray-100 placeholder-gray-400
                             focus:outline-none focus:ring-2 focus:ring-brand-300 transition-all"
                  placeholder="Ask about your market…"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && send()}
                  disabled={loading}
                />

                <motion.button
                  onClick={() => send()}
                  disabled={!input.trim() || loading}
                  whileTap={{ scale: 0.9 }}
                  className="w-9 h-9 rounded-xl bg-brand-500 text-white flex items-center justify-center
                             disabled:opacity-40 disabled:cursor-not-allowed hover:bg-brand-600 transition-colors flex-shrink-0"
                >
                  {loading ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                </motion.button>
              </div>

              {listening && (
                <motion.p
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  className="text-[10px] text-red-500 text-center mt-1.5"
                >
                  🎙 Listening… speak now
                </motion.p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
