# 📊 Market Intelligence AI — Full Stack App

An AI-powered market analysis tool built with **FastAPI** (backend) + **React + Vite** (frontend).

---

## 📁 Project Structure

```
market-intel/
├── backend/
│   ├── bi_system.py          ← Core BI pipeline (SerpAPI, scoring, analysis)
│   ├── main.py               ← FastAPI server (API endpoints)
│   ├── requirements.txt      ← Python dependencies
│   ├── .env.example          ← Copy this to .env and fill in your keys
│   └── output/               ← JSON reports saved here (auto-created)
│
└── frontend/
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    ├── package.json
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── pages/
        │   ├── Landing.jsx      ← Hero + features
        │   ├── InputPage.jsx    ← Form with location + business type
        │   ├── Loading.jsx      ← Animated progress screen
        │   └── Report.jsx       ← Full dashboard with charts
        └── components/
            ├── AIAssistant.jsx  ← Floating chat widget + voice input
            ├── ExportShare.jsx  ← Email / WhatsApp / Download
            └── DarkModeToggle.jsx
```

---

## ⚙️ API Keys You'll Need

| Key | Where to get | Required for |
|---|---|---|
| `SERPAPI_KEY` | [serpapi.com](https://serpapi.com) (100 free/month) | Live Google Maps competitor data |
| `SMTP_USER` + `SMTP_PASS` | Gmail App Password (not regular password) | Email sending |
| `TWILIO_SID` + `TWILIO_TOKEN` | [twilio.com](https://twilio.com) free trial | WhatsApp |
| `GEMINI_API_KEY` | [aistudio.google.com](https://aistudio.google.com/apikey) | AI chat assistant |
| `MONGO_URI` | MongoDB Atlas free tier | Optional: report persistence |

---

## 🚀 Setup — Step by Step

### Step 1 — Backend

```bash
cd market-intel/backend

# 1. Copy and fill in your API keys
cp .env.example .env
# Edit .env with your keys

# 2. Install dependencies
pip install -r requirements.txt

# 3. Start the FastAPI server
uvicorn main:app --reload --port 8000
```

Open **http://localhost:8000/docs** — you'll see the interactive Swagger UI.

---

### Step 2 — Frontend

```bash
cd market-intel/frontend

# 1. Install Node dependencies
npm install

# 2. Start the dev server
npm run dev
```

Open **http://localhost:5173** — the app loads in the browser.

> The Vite proxy (`vite.config.js`) forwards `/api` calls to `http://localhost:8000` automatically.

---

### Step 3 — Email via Gmail

1. Go to your Google Account → **Security**
2. Enable **2-Step Verification**
3. Go to **App Passwords** → generate a password for "Mail"
4. Put the 16-character password in `.env` as `SMTP_PASS`

```env
SMTP_USER=yourname@gmail.com
SMTP_PASS=abcd efgh ijkl mnop   ← paste without spaces
```

---

### Step 4 — WhatsApp via Twilio

1. Sign up at [twilio.com](https://twilio.com)
2. Go to **Messaging → Try it out → WhatsApp sandbox**
3. Users must message the sandbox number once to opt in
4. Fill `TWILIO_SID`, `TWILIO_TOKEN` in `.env`

```env
TWILIO_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_TOKEN=your_auth_token
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
```

---

### Step 5 — MongoDB (Optional)

For reports to persist across server restarts:

**Option A — Local:**
```bash
brew install mongodb-community   # macOS
mongod --dbpath /data/db
```

**Option B — Cloud (free):**
1. Go to [mongodb.com/atlas](https://cloud.mongodb.com)
2. Create a free cluster → get your connection string
3. Add to `.env`: `MONGO_URI=mongodb+srv://user:pass@cluster.mongodb.net/`

---

### Step 6 — AI Phone Call (Vapi.ai)

For the "Call AI" feature (future):
1. Sign up at [vapi.ai](https://vapi.ai)
2. Create an assistant with your report context as system prompt
3. Use the Vapi React SDK:
   ```bash
   npm install @vapi-ai/web
   ```
4. Add a "📞 Call AI" button in `AIAssistant.jsx` using `useVapi()` hook

---

## 🌐 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/analyze` | Run full BI pipeline |
| POST | `/api/send-email` | Send report by email |
| POST | `/api/send-whatsapp` | Send report via WhatsApp |
| POST | `/api/chat` | AI assistant Q&A |

### Example: Analyze

```bash
curl -X POST http://localhost:8000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "location": "Anna Nagar, Chennai",
    "business_type": "salon",
    "max_results": 10
  }'
```

---

## 🧠 How the BI Pipeline Works

```
User Input (location + business type)
         ↓
   [bi_system.py]
         ↓
1. normalize()        ← fuzzy match to 60+ canonical sectors
2. fetch_shops()      ← SerpAPI live / mock fallback
3. score_competitors()← rating × reviews × diversity × price
4. analyze_services() ← top/bottom services by demand
5. analyze_pricing()  ← market median, tier, entry price
6. analyze_demand()   ← review keyword analysis
7. detect_gaps()      ← services missing from market
8. analyze_location() ← hotspot scoring
9. predict_viability()← composite 0–100 score
10.generate_strategy()← personalized action plan
         ↓
   JSON report → cached in memory → optionally saved to MongoDB
```

---

## 💡 Ideas to Add Next

- [ ] PDF export with `weasyprint` or `reportlab`
- [ ] Competitor location heatmap with `leaflet.js`
- [ ] AI phone call integration with `vapi.ai`
- [ ] Side-by-side business type comparison
- [ ] User accounts + report history (MongoDB)
- [ ] Multi-language support (Tamil, Hindi)

---

## 🛠 Tech Stack

**Backend:** Python 3.11+, FastAPI, Uvicorn, SerpAPI, Twilio, Gemini, pymongo  
**Frontend:** React 18, Vite, Tailwind CSS 3, Framer Motion, Recharts, Axios

---

Built with ❤️ for Indian entrepreneurs.
