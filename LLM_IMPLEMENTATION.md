# Market Intelligence AI — LLM Implementation Guide

This file is the source of truth for coding agents working on this repo.

Read it fully before changing code. Implement features in the order listed. After each feature is verified, update the status checkboxes in this file from `[ ]` to `[x]` and set the feature status to `DONE`.

Do not invent a new architecture. Extend the existing FastAPI + React app.

---

## 0. How to use this file

1. Read sections 1–4 to understand the current codebase.
2. Follow the workflow in section 5.
3. Implement the next incomplete feature using the oneshot plan in section 6.
4. Verify with the checks in that feature’s plan.
5. Mark the feature `DONE` in section 7.
6. Stop and report what was completed, what was verified, and what remains.

If a later chat is asked to continue, start from the first feature whose status is not `DONE`.

---

## 1. Product goal

Upgrade the current market-lookup app into a **personalized AI Business Feasibility Advisor** for Indian entrepreneurs.

The live demo angle is a **red-flag save**:

- Market score looks strong, for example `82/100`.
- The user’s high-interest loan drops Financial Readiness to about `38/100`.
- The blended score and strategy then warn against a high-rent launch.

That proves market data alone is not enough.

---

## 2. Current baseline (already built)

### 2.1 Stack

| Layer | Reality in this repo |
|---|---|
| Backend | FastAPI, Python 3.13, Uvicorn |
| Frontend | React 18, Vite, Tailwind CSS, Recharts, Framer Motion, Axios |
| Competitor data | SerpAPI Google Maps, with mock fallback inside `bi_system.py` |
| LLM | **Google Gemini** via REST (`GEMINI_API_KEY`). OpenAI was removed from the chat path. |
| Persistence | Optional MongoDB |
| Email / WhatsApp | Stub endpoints that POST to N8N webhooks. Not production-ready. |
| Voice today | Browser `SpeechRecognition` in the report chat widget only. No backend transcription. |

### 2.2 How to run

Backend, from `backend/`:

```bash
.\venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

Frontend, from `frontend/`:

```bash
npm run dev
```

- App: `http://localhost:5173`
- API docs: `http://localhost:8000/docs`
- Vite proxies `/api` to `http://localhost:8000`

### 2.3 Environment

File: `backend/.env`

Required for the current app:

- `SERPAPI_KEY`
- `GEMINI_API_KEY`
- `GEMINI_MODEL` (currently `gemini-3.5-flash`)

Optional / incomplete:

- `MONGO_URI`
- `N8N_EMAIL_WEBHOOK`
- `N8N_WHATSAPP_WEBHOOK`

Never commit `.env`. Never print API keys in logs, docs, or chat.

### 2.4 Repo map

```
SNUC Hacks/
├── README.md
├── LLM_IMPLEMENTATION.md          ← this file
├── backend/
│   ├── main.py                    ← FastAPI routes, Gemini chat helpers, in-memory report cache
│   ├── bi_system.py               ← 10-step BI pipeline
│   ├── requirements.txt
│   ├── .env
│   └── output/                    ← saved JSON reports
└── frontend/
    ├── vite.config.js             ← /api proxy
    └── src/
        ├── App.jsx                ← routes + report state + AIAssistant
        ├── pages/Landing.jsx
        ├── pages/InputPage.jsx    ← location + business type form
        ├── pages/Loading.jsx
        ├── pages/Report.jsx       ← dashboard
        └── components/
            ├── AIAssistant.jsx    ← Gemini chat + browser mic
            ├── ExportShare.jsx
            └── DarkModeToggle.jsx
```

Ignore `backend/venv/`, `frontend/node_modules/`, and `backend/output/` except when reading a sample report.

### 2.5 Current user flow

1. User opens `/analyze`.
2. `InputPage.jsx` posts `{ location, business_type, budget_range?, target_audience?, max_results }` to `POST /api/analyze`.
3. Backend normalizes the business type, runs `bi_system.run()`, caches the report in `_report_cache`, returns JSON.
4. Frontend stores the report in React state and navigates to `/report`.
5. `Report.jsx` renders market summary, competitors, pricing, gaps, location, strategy, radar chart, export.
6. `AIAssistant` posts to `POST /api/chat` using `report_id`.

Important limitation: report state lives in React memory and `_report_cache`. Refreshing `/report` loses the report. Keep this behavior unless a feature explicitly needs otherwise.

### 2.6 Current API

| Method | Path | Status | Notes |
|---|---|---|---|
| GET | `/api/health` | DONE | `{ status, timestamp }` |
| POST | `/api/analyze` | DONE | Market-only pipeline |
| POST | `/api/chat` | DONE | Gemini, needs cached `report_id` |
| POST | `/api/send-email` | INCOMPLETE | N8N webhook currently 404s |
| POST | `/api/send-whatsapp` | INCOMPLETE | Placeholder N8N URL |

### 2.7 BI pipeline in `bi_system.py`

`run(config)` currently does:

1. `fetch_shops()` — SerpAPI or mock
2. `score_competitors()`
3. `analyze_services()`
4. `analyze_pricing()`
5. `analyze_demand()`
6. `detect_gaps()`
7. `analyze_location()`
8. `predict_viability()` — market-only 0–100 score
9. `generate_strategy()` — **deterministic Python strings, not an LLM call**
10. Save JSON / optional Mongo

`predict_viability()` uses competitor density, average competitor quality, price tier, and location viability. Labels:

- `High` if score `>= 70`
- `Moderate` if score `>= 45`
- `Low` otherwise

`generate_strategy()` currently accepts:

```python
generate_strategy(shops, best_svc, worst_svc, gaps, pricing, viability, bt)
```

It does **not** receive financials yet.

### 2.8 Current analyze response shape

The frontend depends on these keys. Keep them.

```json
{
  "report_id": "abc123",
  "location": "Anna Nagar, Chennai",
  "business_type": "salon",
  "business_type_display": "Salon",
  "total_competitors": 20,
  "competitors": [],
  "best_services": [],
  "worst_services": [],
  "pricing_analysis": {
    "average_price": 0,
    "median_price": 0,
    "price_range": { "min": 0, "max": 0 },
    "price_tier": "Fair",
    "per_service_summary": {},
    "optimal_entry_price": 0,
    "recommendation": ""
  },
  "market_gaps": [],
  "demand_insights": [],
  "location_intelligence": {},
  "location_recommendation": "",
  "business_viability": {
    "viability_score": 61,
    "label": "Moderate",
    "explanation": "",
    "factors": {}
  },
  "final_suggestions": []
}
```

When adding fields, **add** keys. Do not rename or remove existing ones.

### 2.9 Gemini usage already in `main.py`

Reuse the existing helpers:

- `_gemini_models()`
- `_call_gemini(system_ctx, messages)`
- `_extract_gemini_text()`

Auth header: `x-goog-api-key`.

For structured extraction, add a new helper that requests JSON (`responseMimeType: application/json`) and validates with Pydantic. Do not switch the project back to OpenAI.

Gemini can transcribe audio. Prefer Gemini for Feature A speech so the app stays on one provider. The original brief mentioned Whisper; that is outdated for this repo because the OpenAI key was replaced.

### 2.10 UI conventions

- Cards: `.card`
- Primary buttons: `.btn-primary`
- Inputs: `.input-field`
- Brand orange: `brand-500` (`#f07a00`)
- Warm background: `warm-50`
- Display font: DM Serif Display
- Body font: Plus Jakarta Sans
- Dark mode: `class` strategy, already wired in `App.jsx`

Match this visual language. Do not introduce a second design system.

---

## 3. Features to add

Implement in this order: **A → B → C**.

Feature B depends on analyze/report contracts. Feature C can reuse Feature B math.

### Feature A — Voice and natural text intake with auto-fill

**Status:** `TODO`

Users can:

- Type freely, example: `I want to open a salon in Anna Nagar with 5L savings and a 10L loan at 12% for 3 years`
- Or speak in English, Hinglish, Tanglish, or other Indian languages

Backend:

- Add `POST /api/parse-input`
- Accept JSON `{ "text": "..." }` and/or multipart audio
- If audio is present, transcribe it first
- Use Gemini structured output + a Pydantic schema to extract:
  - `location`
  - `business_type`
  - optional financials: `starting_capital`, `loan_amount`, `interest_rate`, `loan_tenure_months`, `expected_monthly_rent`
  - optional `budget_range`, `target_audience`
  - `transcript`
  - `confidence` / missing-field notes

Frontend:

- Add a natural-language box and mic on `InputPage.jsx`
- Call `/api/parse-input`
- Auto-fill the form
- User **must review/edit** before Generate Report
- Never auto-run `/api/analyze` after parse

### Feature B — Personalized financial viability engine with fallback

**Status:** `TODO`

Extend `POST /api/analyze` with optional:

```json
{
  "financials": {
    "starting_capital": 500000,
    "loan_amount": 1000000,
    "interest_rate": 12,
    "loan_tenure_months": 36,
    "expected_monthly_rent": 40000
  }
}
```

Rules:

- If `financials` is missing or empty, keep the current market-only pipeline and set `mode: "market_only"`.
- If financials are present, set `mode: "financial"`.
- All money math is deterministic Python. Gemini must not invent EMI, burn, break-even, or runway.
- Blend scores: `final = 0.60 * market_score + 0.40 * financial_score`
- Pass financial risk flags into `generate_strategy()`
- Show market vs financial breakdown and a break-even chart on `Report.jsx`

### Feature C — AI financial what-if simulator

**Status:** `TODO`

Interactive simulator for new or existing businesses.

Users can:

- Enter investment, selling price, demand, rent, operating expenses
- Change one variable and instantly see revenue, expenses, profit, break-even
- Compare multiple saved scenarios
- Describe a scenario in natural language
- Get Gemini insights, risks, and recommendations

Math stays in Python or a shared deterministic frontend calculator that matches the backend formulas. Gemini explains; it does not calculate the official numbers.

---

## 4. Hard constraints

1. Keep the existing market-only analyze path working with no financials.
2. Do not break current `Report.jsx` fields.
3. Do not auto-submit analysis after voice/text parse.
4. Do not let the LLM compute EMI or viability scores.
5. Do not reintroduce OpenAI unless the user later provides a working OpenAI key and asks for Whisper specifically.
6. Do not implement Twilio/SMTP/N8N as part of A/B/C unless asked.
7. Do not commit secrets.
8. After UI changes, verify in the browser: landing → analyze → parse/autofill → report → chat, plus simulator if Feature C is in scope.
9. Update this file’s checkboxes when a feature is actually done.

---

## 5. Workflow

Use this loop for every feature:

1. **Read** this file and the files named in the feature plan.
2. **Implement backend first**, then frontend.
3. **Keep fallbacks**:
   - no financials → market-only report
   - Gemini parse failure → return a clear error and leave the form editable
   - audio failure → ask the user to type
4. **Verify**:
   - backend with curl/Invoke-RestMethod
   - frontend in the browser
   - market-only regression: analyze without financials still works
5. **Mark done** in section 7 only after verification.
6. **Do not start the next feature** until the current one is marked done, unless the user asked to oneshot all remaining features.

Oneshot of all remaining features is allowed if the user prompt says to implement everything in this file. Still implement A, then B, then C, and mark each one done as it lands.

---

## 6. Oneshot implementation plan

### Shared prep

- [ ] Add `python-multipart` is already present; use it for audio upload.
- [ ] Create `backend/finance.py` for deterministic money math so analyze, strategy, and simulator share one implementation.
- [ ] Create `backend/llm.py` or keep Gemini helpers in `main.py`. Prefer extracting Gemini helpers only if `main.py` becomes hard to follow.
- [ ] Add Pydantic models in `main.py` or `backend/schemas.py`.

Suggested `finance.py` public functions:

```python
def monthly_emi(principal: float, annual_rate_pct: float, tenure_months: int) -> float: ...
def compute_financials(financials: dict, median_price: float, business_type: str) -> dict: ...
def blend_viability(market_score: float, financial_score: float) -> dict: ...
def simulate_scenario(inputs: dict) -> dict: ...
```

### 6.1 Feature A plan — parse input and auto-fill

#### Backend

Add models:

```python
class Financials(BaseModel):
    starting_capital: Optional[float] = None
    loan_amount: Optional[float] = None
    interest_rate: Optional[float] = None          # annual percent, e.g. 12
    loan_tenure_months: Optional[int] = None
    expected_monthly_rent: Optional[float] = None

class ParseInputRequest(BaseModel):
    text: Optional[str] = None

class ParsedIntent(BaseModel):
    location: Optional[str] = None
    business_type: Optional[str] = None
    budget_range: Optional[str] = None
    target_audience: Optional[str] = None
    financials: Optional[Financials] = None
    transcript: str = ""
    missing_fields: list[str] = []
    notes: Optional[str] = None
```

Endpoint:

- `POST /api/parse-input`
- Support:
  - `application/json` with `{ "text": "..." }`
  - `multipart/form-data` with `audio` file and optional `text`
- If audio exists:
  - Read bytes
  - Send to Gemini as inline audio + instruction to transcribe in the original language and also produce an English gloss if needed
  - Put the transcript in `transcript`
- Then extract structured fields from the transcript/text
- Normalize Indian money phrases before or after the LLM:
  - `5L` / `5 lakh` / `5 lakhs` → `500000`
  - `10L` → `1000000`
  - `1.5 crore` → `15000000`
  - `12%` → `12`
  - `3 years` → `36` months
- Run `normalize()` on `business_type` but also return the user’s original phrase if useful
- If `location` or `business_type` is missing, still return 200 with `missing_fields` so the UI can ask the user to fill them

Gemini extraction prompt requirements:

- Return JSON only
- Use INR numbers, not lakh strings, in numeric fields
- Do not guess a location or business type that was not said
- Understand Hinglish/Tanglish examples:
  - `Anna Nagar la salon open pannanum`
  - `mere paas 5 lakh savings hai`

Audio transcription notes:

- Frontend should record `audio/webm` via `MediaRecorder`
- Backend accepts webm/wav/mp3
- Gemini inline audio limit: keep clips short, about 30 seconds
- If Gemini audio fails, return 422 with a message to type instead

#### Frontend (`InputPage.jsx`)

Add above the existing form:

- Textarea: “Describe your idea in your own words”
- Button: Parse
- Mic button: hold/click to record, send audio to `/api/parse-input`
- After success, fill:
  - `location`
  - `business_type`
  - financial fields (add these inputs now, even if Feature B UI on the report comes later)
  - optional budget/audience
- Show transcript and a review banner: “Check these details before generating the report.”
- Keep the existing Generate Market Report button as the only analyze trigger

Also add optional financial inputs on the form so Feature B has somewhere to send data:

- Starting capital
- Loan amount
- Interest rate %
- Tenure months
- Expected monthly rent

These can live under “Add optional details”.

#### Feature A verification

- [ ] `POST /api/parse-input` with the salon/Anna Nagar/5L/10L/12%/3 years sentence extracts location, salon, 500000, 1000000, 12, 36
- [ ] Empty parse does not call analyze
- [ ] Form remains editable after autofill
- [ ] Market-only analyze still works if the user ignores the natural-language box
- [ ] Browser: type sentence → parse → fields fill → user can edit → generate report

When all Feature A checks pass, mark Feature A `DONE`.

---

### 6.2 Feature B plan — financial viability engine

#### Deterministic formulas

Use reducing-balance EMI:

```text
P = loan_amount
annual_rate = interest_rate          # percent
n = loan_tenure_months
r = annual_rate / 12 / 100

if P <= 0 or n <= 0:
    EMI = 0
elif r == 0:
    EMI = P / n
else:
    EMI = P * r * (1+r)^n / ((1+r)^n - 1)
```

Monthly burn:

```text
ops = provided monthly_ops OR sector default
monthly_burn = EMI + expected_monthly_rent + ops
```

Sector default monthly ops, used only when the user did not provide ops:

| Sector | Default ops / month |
|---|---|
| salon, spa | 35000 |
| cafe, bakery | 40000 |
| restaurant, fast food | 70000 |
| gym | 50000 |
| pharmacy, grocery | 30000 |
| default | 40000 |

Break-even:

```text
price = pricing_analysis.median_price, fallback optimal_entry_price, fallback 1
variable_cost_ratio = 0.35 unless a sector override exists
contribution = max(price * (1 - variable_cost_ratio), 1)
operating_days = 26
customers_per_day = monthly_burn / (contribution * operating_days)
```

Runway:

```text
cash = starting_capital + loan_amount
# loan cash is available at start; EMI then drains it
runway_months = cash / monthly_burn     if monthly_burn > 0 else 999
```

Financial Readiness Score, 0–100, deterministic:

Start at 100 and subtract:

- EMI burden: `emi / max(starting_capital/12, 1)` high → subtract up to 30
- Runway `< 3` months → subtract 30; `< 6` → subtract 18; `< 12` → subtract 8
- Rent burden: `rent / max(monthly_burn, 1) > 0.45` → subtract 12
- Loan share: `loan_amount / max(starting_capital + loan_amount, 1) > 0.7` → subtract 15
- Interest `>= 16%` → subtract 10; `>= 12%` → subtract 5
- Break-even customers/day unrealistically high for the sector → subtract up to 15

Clamp to `[0, 100]`.

Risk flags, examples:

- `HIGH_EMI_BURDEN`
- `LOW_RUNWAY`
- `HIGH_RENT`
- `HIGH_INTEREST`
- `THIN_CASH_BUFFER`

Blended viability:

```text
market_score = existing predict_viability().viability_score
financial_score = financial readiness
final_score = round(0.60 * market_score + 0.40 * financial_score, 1)
label = High / Moderate / Low using the same 70 / 45 thresholds
```

Keep the original market score in the payload as `market_viability` so the UI can show both.

#### Pipeline integration

In `main.py` `analyze()`:

1. Run the existing `bi_run(config)` unchanged.
2. If no usable financials:
   - `report["mode"] = "market_only"`
   - `report["financials"] = None`
   - return the current report plus `mode`
3. If financials exist:
   - compute `financial_analysis` with `finance.compute_financials(...)`
   - compute blended viability
   - set `business_viability.viability_score` to the **final blended score** so the existing badge still works
   - also return:
     - `mode: "financial"`
     - `market_viability`
     - `financial_analysis`
     - `risk_flags`
   - regenerate strategy with financial context

Update `generate_strategy()` signature carefully. Add an optional last argument so CLI/demo calls still work:

```python
def generate_strategy(..., viability, bt, financial_analysis=None):
```

If financial risk flags exist, prepend/append strategy lines such as:

- `RISK: EMI is ₹X/month. High-interest debt will pressure cash flow.`
- `LEAN LAUNCH: Start home-based or chair-rental instead of a high-rent storefront.`
- `RUNWAY: Cash lasts about N months at the current burn.`

Do not delete the existing strategy tags (`LEAD WITH`, `QUICK WIN`, `ENTRY PRICE`, etc.). `Report.jsx` already splits on the first colon.

Also update `_report_id()` so two analyses of the same location/type with different financials do not overwrite each other. Include a short hash of financials when present.

Update `/api/chat` system context to include financial score, EMI, runway, and risk flags when `mode == "financial"`.

#### Frontend report

In `Report.jsx`, if `report.mode === "financial"`:

- Show three score cards: Market, Financial Readiness, Final blended
- Show EMI, monthly burn, break-even customers/day, runway
- Show risk flag chips
- Add a Recharts bar or line chart:
  - x: customers/day scenarios, e.g. 5, 10, 15, 20, 25, 30
  - bars: daily contribution vs daily burn
  - mark the break-even point
- Keep the existing market sections

If `mode === "market_only"` or `mode` is missing, render the current report exactly as today.

Landing/Input copy can mention financial feasibility, but do not require financials.

#### Demo fixture for the red-flag save

Use this as a manual test, not hardcoded production output:

- Location: a busy area that already scores well on market, e.g. `Anna Nagar, Chennai`
- Business: `salon`
- Financials chosen so EMI is painful, for example:
  - starting_capital: `200000`
  - loan_amount: `1500000`
  - interest_rate: `18`
  - loan_tenure_months: `24`
  - expected_monthly_rent: `80000`

Expected demo behavior:

- Market score stays relatively high
- Financial Readiness drops sharply
- Final score is pulled down
- Strategy recommends a lean launch

If live SerpAPI market score is not near 82, that is fine. The important proof is the **gap** between market score and financial score.

#### Feature B verification

- [ ] Analyze without financials returns `mode: "market_only"` and the old UI still works
- [ ] EMI for `P=1000000`, `12%`, `36` months is about `₹33214` (allow ₹1 rounding)
- [ ] Analyze with financials returns EMI, burn, break-even, runway, financial score, blended score
- [ ] Strategy includes at least one financial risk/lean-launch line when flags fire
- [ ] Report page shows side-by-side scores and break-even chart
- [ ] Chat can answer “Can I afford this loan?” using the cached financial report
- [ ] Browser regression: old market-only path still generates a report

When all Feature B checks pass, mark Feature B `DONE`.

---

### 6.3 Feature C plan — what-if simulator

#### Backend

Add:

- `POST /api/simulate`  
  Deterministic calculator. No Gemini required.

```json
{
  "mode": "new_business",
  "initial_investment": 800000,
  "selling_price": 750,
  "customers_per_day": 18,
  "operating_days": 26,
  "monthly_rent": 40000,
  "monthly_ops": 35000,
  "variable_cost_ratio": 0.35,
  "loan_amount": 0,
  "interest_rate": 0,
  "loan_tenure_months": 0
}
```

Return:

```json
{
  "monthly_revenue": 0,
  "monthly_expenses": 0,
  "monthly_profit": 0,
  "break_even_customers_per_day": 0,
  "runway_months": 0,
  "emi": 0
}
```

- `POST /api/simulate/insight`  
  Input: current scenario + optional natural language + optional `report_id`  
  Backend first recalculates numbers, then asks Gemini to explain risks and recommendations using those numbers.  
  Gemini must be told to use the provided figures and not invent new EMI/profit values.

Support `mode: "existing_business"` with historical monthly revenue/expenses if the user has them. If historicals are present, use them as the baseline and apply the user’s deltas.

Optional: `POST /api/simulate/parse` or reuse `/api/parse-input` plus a simulator-specific extractor for sentences like `what if rent goes up 20% and I cut price to 699`.

#### Frontend

Add route `/simulator` and a nav entry from Landing and Report.

UI blocks:

1. Mode toggle: New business / Existing business
2. Input sliders/fields for price, demand, rent, ops, investment
3. Instant result cards: revenue, expenses, profit, break-even
4. Scenario compare: save up to 3 scenarios in React state and show a grouped bar chart
5. Natural language box: “What if I raise price by 10%?”
6. Gemini insight panel

If the user arrived from a report, prefill:

- selling price ← median or entry price
- rent ← `financials.expected_monthly_rent` if present
- investment ← starting capital + loan

Keep calculations instant. Recalculate on every input change by calling `/api/simulate` or by duplicating the same formulas in a tiny frontend helper. If duplicated, the backend remains the source of truth for saved/compared results.

#### Feature C verification

- [ ] Changing price or demand updates profit without a page reload
- [ ] Two saved scenarios can be compared on a chart
- [ ] Natural language “increase rent by 10000” updates inputs or returns a recalculated scenario
- [ ] Gemini insight cites the computed profit/break-even, not unrelated numbers
- [ ] Existing-business mode works with historical revenue and expenses
- [ ] Browser: open simulator from report, tweak a slider, read insight

When all Feature C checks pass, mark Feature C `DONE`.

---

## 7. Status board

Update this board as work completes.

### Already done

- [x] Market-only BI pipeline
- [x] React report dashboard
- [x] Gemini report chat
- [x] Browser mic in the report chat widget (speech-to-text only)

### Expansion features

- [ ] **Feature A** — Voice/text intake + `/api/parse-input` + form auto-fill  
  Status: `TODO`
- [ ] **Feature B** — Financial viability engine + fallback + report charts + strategy flags  
  Status: `TODO`
- [ ] **Feature C** — What-if simulator + Gemini insights  
  Status: `TODO`

### Out of scope unless separately requested

- [ ] Production email sending
- [ ] Production WhatsApp sending
- [ ] Vapi phone agent
- [ ] Auth / user accounts

### Completion log

Add one line per finished feature:

```text
YYYY-MM-DD — Feature X DONE — short verification note
```

---

## 8. Suggested file changes

| File | Feature | Change |
|---|---|---|
| `backend/finance.py` | B, C | New deterministic finance module |
| `backend/main.py` | A, B, C | New routes, analyze extension, chat context |
| `backend/bi_system.py` | B | Optional financial-aware `generate_strategy()` |
| `backend/requirements.txt` | A | Only if a new package is truly needed |
| `frontend/src/pages/InputPage.jsx` | A, B | NL box, mic, financial fields, autofill |
| `frontend/src/pages/Report.jsx` | B | Score split, risk flags, break-even chart |
| `frontend/src/pages/Simulator.jsx` | C | New page |
| `frontend/src/App.jsx` | C | `/simulator` route |
| `frontend/src/pages/Landing.jsx` | A/C | Entry points |
| `LLM_IMPLEMENTATION.md` | all | Mark status done |

---

## 9. Prompt for a new chat

Copy everything inside the fence into a new agent chat:

```text
You are implementing the hackathon expansion for the Market Intelligence AI repo.

Read LLM_IMPLEMENTATION.md fully before editing any code. That file is the source of truth for architecture, constraints, formulas, API contracts, verification, and status.

Current facts:
- Backend is FastAPI in backend/main.py and backend/bi_system.py
- Frontend is React + Vite in frontend/
- LLM provider is Google Gemini via GEMINI_API_KEY, not OpenAI
- Existing analyze flow is market-only and must keep working
- generate_strategy() is deterministic Python today

Your job:
1. Implement every feature in LLM_IMPLEMENTATION.md whose status is not DONE.
2. Follow the order Feature A, then Feature B, then Feature C.
3. Use the oneshot plan, schemas, and formulas in that file. Do not invent a different design.
4. Keep market-only fallback when financials are absent.
5. Keep all EMI, burn, break-even, runway, and scores deterministic. Gemini may parse language and explain results, but must not calculate official financial metrics.
6. After voice or natural-language parse, auto-fill the form and wait for the user to review. Do not auto-run analysis.
7. Match the existing Tailwind UI.
8. Verify backend endpoints and the browser flow after each feature.
9. When a feature is verified, update LLM_IMPLEMENTATION.md: check its boxes, set Status to DONE, and add a completion-log line.
10. Do not commit secrets. Do not put API keys in source files.

Start by reading LLM_IMPLEMENTATION.md and the current backend/main.py, backend/bi_system.py, frontend/src/pages/InputPage.jsx, and frontend/src/pages/Report.jsx. Then implement the first TODO feature.
```

---

## 10. Definition of done for the whole expansion

The expansion is complete only when:

- Feature A, B, and C are all `DONE` in this file
- A user can speak or type a messy Indian-English idea, review the extracted form, and run analysis
- Analysis without money details still returns the original market report
- Analysis with money details shows market vs financial vs blended scores
- Strategy changes when financial risk is high
- The simulator can compare scenarios and explain them with Gemini
- The red-flag demo is possible: strong market score, weak financial readiness, blended warning
