# Market Intelligence AI

An AI-powered local market and competitor analysis application built with **FastAPI** (backend) and **React + Vite** (frontend).

---

## Features

- **Universal Sector Normalization**: Fuzzy-matches user input across 60 canonical business sectors (plus dynamic fallback for any custom sector).
- **Live Competitor Data with Mock Fallback**: Fetches Google Maps listings via SerpAPI when `SERPAPI_KEY` is configured, or generates realistic mock competitor data when running without a key.
- **10-Step BI & Financial Pipeline**: Scores competitors, analyzes services and pricing, extracts review demand keywords, detects market gaps, evaluates location hotspots, models financial viability (`finance.py`), computes a 0–100 viability score, and generates an actionable strategy.
- **Natural Language & Voice Input**: Parses free-text or voice descriptions into structured form fields via `/api/parse-input`.
- **Interactive Dashboard & 3D Competitor Map**: Visualizes competitor scores, pricing tiers, demand insights, strategic recommendations, and an interactive 3D competitor map powered by MapLibre GL, with dark mode support.
- **AI Chat Assistant**: Context-aware Q&A powered by Google Gemini (`/api/chat`) with browser voice input (`SpeechRecognition`).
- **Export & Share**: Download reports as PDF (`jspdf` + `html2canvas`) or `.txt`, or send summaries via Gmail SMTP (`/api/send-email`) and Twilio WhatsApp (`/api/send-whatsapp`).
- **Standalone CLI**: Run `backend/bi_system.py` directly from the terminal with interactive prompts or `--demo` mode.

---

## Project Structure

```text
M.I.B/
├── LLM_IMPLEMENTATION.md              # Architecture & implementation guide
├── README.md
├── vercel.json                        # Vercel deployment configuration
├── backend/
│   ├── .env.example                   # Environment variable template (copy to .env)
│   ├── bi_system.py                   # Core BI pipeline & standalone CLI
│   ├── finance.py                     # Financial viability & unit economics modeling
│   ├── main.py                        # FastAPI server & API endpoints
│   ├── parse_input.py                 # Natural language & voice input parser
│   ├── sharing.py                     # Gmail SMTP & Twilio WhatsApp delivery
│   ├── test_sharing.py                # Sharing module unit tests
│   ├── requirements.txt               # Python dependencies
│   └── output/                        # Generated JSON reports (auto-created)
└── frontend/
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vite.config.js                 # Proxies /api requests to http://localhost:8000
    ├── tests/
    │   └── businesses.test.js         # Frontend unit tests
    └── src/
        ├── App.jsx                    # Routes, theme state, global AI assistant
        ├── index.css
        ├── main.jsx
        ├── components/
        │   ├── AIAssistant.jsx        # Floating chat widget + voice input
        │   ├── DarkModeToggle.jsx     # Light/dark theme toggle
        │   ├── ExportShare.jsx        # PDF/TXT download, Email & WhatsApp share
        │   ├── StrategySuggestions.jsx
        │   ├── competitor-map/        # Interactive 3D MapLibre competitor map
        │   └── strategy/              # Strategy UI cards & chips
        ├── pages/
        │   ├── Landing.jsx            # Landing page
        │   ├── InputPage.jsx          # Analysis input form + smart input parser
        │   ├── Loading.jsx            # Analysis progress screen
        │   └── Report.jsx             # Full BI dashboard, charts & map
        └── utils/
            ├── downloadReportPdf.js   # Client-side PDF report generator
            └── parseStrategy.js       # Strategy text parser
```

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and configure the keys you need. All variables are optional to start the app, though specific features require their corresponding keys:

| Variable | Purpose | Notes |
|---|---|---|
| `SERPAPI_KEY` | Live Google Maps competitor data | From [serpapi.com](https://serpapi.com). Without it, the pipeline uses mock data. |
| `GEMINI_API_KEY` | AI chat assistant & input parsing | From [aistudio.google.com/apikey](https://aistudio.google.com/apikey). |
| `GEMINI_MODEL` | Preferred Gemini model | Defaults to `gemini-3.5-flash` (fallbacks: `gemini-3.5-flash-lite`, `gemini-3.8-flash`). |
| `SMTP_USER` | Gmail sender address | Gmail account used for `/api/send-email`. |
| `SMTP_PASS` | Gmail App Password | 16-character Google App Password (requires 2-Step Verification). |
| `TWILIO_SID` | Twilio Account SID | From [twilio.com](https://twilio.com) for `/api/send-whatsapp`. |
| `TWILIO_TOKEN` | Twilio Auth Token | Auth token matching `TWILIO_SID`. |
| `TWILIO_WHATSAPP_FROM` | Twilio WhatsApp sender | Defaults to `whatsapp:+14155238886` (sandbox). |
| `MONGO_URI` | Persist JSON reports to MongoDB | Optional MongoDB connection string (local or Atlas). |

---

## Quick Start

### 1. Backend (FastAPI)

```bash
cd backend

# Create and edit your environment file
cp .env.example .env

# Install Python dependencies
pip install -r requirements.txt

# Start the API server
uvicorn main:app --reload --port 8000
```

- API server: `http://localhost:8000`
- Interactive Swagger docs: `http://localhost:8000/docs`

### 2. Frontend (React + Vite)

```bash
cd frontend

# Install Node dependencies
npm install

# Start the Vite dev server
npm run dev
```

- App URL: `http://localhost:5173`
- Vite automatically proxies `/api/*` requests to `http://localhost:8000` (configured in `frontend/vite.config.js`).

### 3. Standalone CLI (Optional)

You can also run the BI pipeline directly without starting the web server:

```bash
cd backend

# Quick demo (Anna Nagar, Chennai — salon, mock data)
python bi_system.py --demo

# Interactive mode
python bi_system.py

# Direct query
python bi_system.py --location "MG Road, Pune" --type "drug store" --max-results 15
```

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Health check with UTC timestamp |
| `POST` | `/api/analyze` | Run the full BI & financial pipeline and cache the report |
| `POST` | `/api/parse-input` | Parse natural language / voice input into structured form fields |
| `POST` | `/api/send-email` | Send cached report summary via Gmail SMTP |
| `POST` | `/api/send-whatsapp` | Send cached report summary via Twilio WhatsApp |
| `POST` | `/api/chat` | Ask questions about a cached report via Gemini |

### Example: Run Analysis

```bash
curl -X POST http://localhost:8000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "location": "Anna Nagar, Chennai",
    "business_type": "salon",
    "max_results": 10
  }'
```

Optional fields supported by `/api/analyze`: `budget_range`, `target_audience`, and `serpapi_key`.

---

## How the BI Pipeline Works

```text
User Input (location + business_type)
         │
         ▼
   [bi_system.py]
    1. normalize()         ──► Fuzzy-match to 60 canonical sectors
    2. fetch_shops()       ──► SerpAPI Google Maps or mock fallback
    3. score_competitors() ──► Composite score (rating, reviews, diversity, price)
    4. analyze_services()  ──► Top & bottom performing services
    5. analyze_pricing()   ──► Median price, price tier, optimal entry price
    6. analyze_demand()    ──► Review keyword frequency & demand insights
    7. detect_gaps()       ──► Underserved services in the local market
    8. analyze_location()  ──► Hotspot scoring & area recommendation
    9. predict_viability() ──► Composite 0–100 viability score & label
   10. generate_strategy() ──► Tailored launch & positioning suggestions
         │
         ▼
JSON Report ──► Saved to backend/output/ (+ MongoDB if MONGO_URI is set)
            ──► Enriched with financial modeling (finance.py) & cached in memory
```

---

## Tech Stack

- **Backend**: Python 3, FastAPI, Uvicorn, Pydantic, HTTPX, Requests, Twilio, PyMongo, python-dotenv
- **Frontend**: React 18, Vite 5, React Router 6, Tailwind CSS 3, Framer Motion, Recharts, MapLibre GL, jsPDF, html2canvas, Axios, Lucide React, React Hot Toast

---

## Future Ideas

- Side-by-side business type comparison
- User accounts and persistent report history UI
- Multi-language support (Tamil, Hindi)
