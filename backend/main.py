
from __future__ import annotations

import base64
import io
import json
import os
import re
import sys
from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))
from contextlib import redirect_stdout
from datetime import datetime
from typing import Optional

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from sharing import deliver_email, deliver_whatsapp
from pydantic import EmailStr, BaseModel, Field

from bi_system import run as bi_run, normalize, display_name, generate_strategy
from parse_input import merge_financials, financials_present
from finance import compute_financials, blend_viability, financials_are_usable

# ── Gemini chat ───────────────────────────────────────────────────────────────
GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta"
GEMINI_MODEL_FALLBACKS = (
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
)

# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(title="Market Intelligence API", version="3.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_report_cache: dict[str, dict] = {}


# ════════════════════════════════════════════════════════════════════════════
# REQUEST MODELS
# ════════════════════════════════════════════════════════════════════════════

class Financials(BaseModel):
    starting_capital: Optional[float] = None
    loan_amount: Optional[float] = None
    interest_rate: Optional[float] = None          # annual percent, e.g. 12
    loan_tenure_months: Optional[int] = None
    expected_monthly_rent: Optional[float] = None


class AnalyzeRequest(BaseModel):
    location: str
    business_type: str
    budget_range: Optional[str] = None
    target_audience: Optional[str] = None
    max_results: Optional[int] = 20
    serpapi_key: Optional[str] = None
    financials: Optional[Financials] = None


class EmailRequest(BaseModel):
    report_id: str
    recipient_email: EmailStr
    recipient_name: Optional[str] = "Entrepreneur"


class WhatsAppRequest(BaseModel):
    report_id: str
    phone_number: str          # E.164: +91XXXXXXXXXX


class ChatRequest(BaseModel):
    report_id: str
    message: str
    history: Optional[list[dict]] = []


class ParseInputRequest(BaseModel):
    text: Optional[str] = None


class ParsedIntent(BaseModel):
    location: Optional[str] = None
    business_type: Optional[str] = None
    budget_range: Optional[str] = None
    target_audience: Optional[str] = None
    financials: Optional[Financials] = None
    transcript: str = ""
    missing_fields: list[str] = Field(default_factory=list)
    notes: Optional[str] = None
    business_type_normalized: Optional[str] = None


# ════════════════════════════════════════════════════════════════════════════
# HELPERS
# ════════════════════════════════════════════════════════════════════════════

def _report_id(location: str, btype: str, financials: Optional[dict] = None) -> str:
    import hashlib
    raw = f"{location.lower().strip()}:{btype.lower().strip()}"
    if financials:
        raw += ":" + json.dumps(financials, sort_keys=True, default=str)
    return hashlib.md5(raw.encode()).hexdigest()[:12]


def _usable_financial_dict(financials: Optional[Financials]) -> Optional[dict]:
    if financials is None:
        return None
    data = financials.model_dump()
    if not financials_are_usable(data):
        return None
    return data



def _gemini_models() -> list[str]:
    preferred = (os.getenv("GEMINI_MODEL") or "").strip()
    models: list[str] = []
    if preferred:
        models.append(preferred)
    for name in GEMINI_MODEL_FALLBACKS:
        if name not in models:
            models.append(name)
    return models


def _to_gemini_contents(messages: list[dict]) -> list[dict]:
    """Convert OpenAI-style chat history into Gemini contents."""
    contents: list[dict] = []
    for msg in messages:
        text = (msg.get("content") or "").strip()
        if not text:
            continue
        role = "model" if msg.get("role") in {"assistant", "model"} else "user"
        if contents and contents[-1]["role"] == role:
            contents[-1]["parts"][0]["text"] += f"\n{text}"
        else:
            contents.append({"role": role, "parts": [{"text": text}]})
    if contents and contents[0]["role"] != "user":
        contents.insert(0, {"role": "user", "parts": [{"text": "Continue from the previous context."}]})
    return contents


def _extract_gemini_text(data: dict) -> str:
    candidates = data.get("candidates") or []
    if not candidates:
        raise ValueError(data.get("promptFeedback") or "Gemini returned no candidates")
    parts = ((candidates[0].get("content") or {}).get("parts")) or []
    texts = [
        part.get("text", "")
        for part in parts
        if part.get("text") and not part.get("thought")
    ]
    reply = "".join(texts).strip()
    if not reply:
        raise ValueError("Gemini returned an empty reply")
    return reply


def _call_gemini(system_ctx: str, messages: list[dict]) -> str:
    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not set")

    payload = {
        "systemInstruction": {"parts": [{"text": system_ctx}]},
        "contents": _to_gemini_contents(messages),
        "generationConfig": {
            "maxOutputTokens": 2048,
            "temperature": 0.7,
            "thinkingConfig": {"thinkingLevel": "LOW"},
        },
    }
    headers = {
        "x-goog-api-key": api_key,
        "Content-Type": "application/json",
    }

    last_error = "Gemini request failed"
    with httpx.Client(timeout=45) as client:
        for model in _gemini_models():
            url = f"{GEMINI_API_BASE}/models/{model}:generateContent"
            try:
                resp = client.post(url, headers=headers, json=payload)
                if resp.status_code >= 400 and "thinkingConfig" in (resp.text or ""):
                    retry_payload = dict(payload)
                    retry_payload["generationConfig"] = {
                        "maxOutputTokens": 2048,
                        "temperature": 0.7,
                    }
                    resp = client.post(url, headers=headers, json=retry_payload)
                if resp.status_code >= 400:
                    last_error = f"{model} HTTP {resp.status_code}: {resp.text[:300]}"
                    continue
                return _extract_gemini_text(resp.json())
            except Exception as exc:
                last_error = f"{model}: {exc}"
                continue
    raise RuntimeError(last_error)


def _strip_json_fence(text: str) -> str:
    cleaned = (text or "").strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def _call_gemini_json(system_ctx: str, user_text: str) -> dict:
    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not set")

    payload = {
        "systemInstruction": {"parts": [{"text": system_ctx}]},
        "contents": [{"role": "user", "parts": [{"text": user_text}]}],
        "generationConfig": {
            "maxOutputTokens": 2048,
            "temperature": 0.1,
            "responseMimeType": "application/json",
            "thinkingConfig": {"thinkingLevel": "LOW"},
        },
    }
    headers = {
        "x-goog-api-key": api_key,
        "Content-Type": "application/json",
    }

    last_error = "Gemini JSON request failed"
    with httpx.Client(timeout=45) as client:
        for model in _gemini_models():
            url = f"{GEMINI_API_BASE}/models/{model}:generateContent"
            try:
                resp = client.post(url, headers=headers, json=payload)
                if resp.status_code >= 400 and (
                    "thinkingConfig" in (resp.text or "") or "responseMimeType" in (resp.text or "")
                ):
                    retry_payload = dict(payload)
                    retry_payload["generationConfig"] = {
                        "maxOutputTokens": 2048,
                        "temperature": 0.1,
                        "responseMimeType": "application/json",
                    }
                    resp = client.post(url, headers=headers, json=retry_payload)
                if resp.status_code >= 400:
                    last_error = f"{model} HTTP {resp.status_code}: {resp.text[:300]}"
                    continue
                raw = _extract_gemini_text(resp.json())
                return json.loads(_strip_json_fence(raw))
            except Exception as exc:
                last_error = f"{model}: {exc}"
                continue
    raise RuntimeError(last_error)


def _guess_audio_mime(filename: str, content_type: Optional[str]) -> str:
    ctype = (content_type or "").split(";")[0].strip().lower()
    if ctype in {"audio/webm", "audio/wav", "audio/x-wav", "audio/mpeg", "audio/mp3", "audio/ogg", "audio/mp4"}:
        return "audio/wav" if ctype == "audio/x-wav" else ("audio/mpeg" if ctype == "audio/mp3" else ctype)
    name = (filename or "").lower()
    if name.endswith(".wav"):
        return "audio/wav"
    if name.endswith(".mp3"):
        return "audio/mpeg"
    if name.endswith(".ogg"):
        return "audio/ogg"
    if name.endswith(".m4a") or name.endswith(".mp4"):
        return "audio/mp4"
    return "audio/webm"


def _transcribe_audio(audio_bytes: bytes, mime_type: str) -> str:
    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not set")
    if not audio_bytes:
        raise ValueError("Empty audio clip")
    if len(audio_bytes) > 8_000_000:
        raise ValueError("Audio clip is too large. Keep recordings under about 30 seconds.")

    payload = {
        "contents": [{
            "role": "user",
            "parts": [
                {
                    "text": (
                        "Transcribe this audio clip exactly. Keep the original language "
                        "(English, Hindi, Tamil, Hinglish, Tanglish, or mixed). "
                        "If the speech is not English, also add a short English gloss in parentheses. "
                        "Return only the transcript text, no extra commentary."
                    )
                },
                {
                    "inlineData": {
                        "mimeType": mime_type,
                        "data": base64.b64encode(audio_bytes).decode("ascii"),
                    }
                },
            ],
        }],
        "generationConfig": {
            "maxOutputTokens": 1024,
            "temperature": 0.1,
            "thinkingConfig": {"thinkingLevel": "LOW"},
        },
    }
    headers = {
        "x-goog-api-key": api_key,
        "Content-Type": "application/json",
    }

    last_error = "Gemini audio transcription failed"
    with httpx.Client(timeout=60) as client:
        for model in _gemini_models():
            url = f"{GEMINI_API_BASE}/models/{model}:generateContent"
            try:
                resp = client.post(url, headers=headers, json=payload)
                if resp.status_code >= 400 and "thinkingConfig" in (resp.text or ""):
                    retry_payload = dict(payload)
                    retry_payload["generationConfig"] = {
                        "maxOutputTokens": 1024,
                        "temperature": 0.1,
                    }
                    resp = client.post(url, headers=headers, json=retry_payload)
                if resp.status_code >= 400:
                    last_error = f"{model} HTTP {resp.status_code}: {resp.text[:300]}"
                    continue
                return _extract_gemini_text(resp.json())
            except Exception as exc:
                last_error = f"{model}: {exc}"
                continue
    raise RuntimeError(last_error)


_PARSE_SYSTEM = """You extract structured business-intent fields from messy Indian entrepreneur speech or text.
Return JSON only with this shape:
{
  "location": string or null,
  "business_type": string or null,
  "budget_range": string or null,
  "target_audience": string or null,
  "financials": {
    "starting_capital": number or null,
    "loan_amount": number or null,
    "interest_rate": number or null,
    "loan_tenure_months": number or null,
    "expected_monthly_rent": number or null
  },
  "notes": string or null
}
Rules:
- Use INR numbers, not lakh/crore strings. 5L / 5 lakh = 500000. 1.5 crore = 15000000.
- interest_rate is an annual percent number, e.g. 12 for 12%.
- Convert years to months: 3 years = 36.
- Do not guess a location or business type that was not said.
- Understand Hinglish and Tanglish, e.g. "Anna Nagar la salon open pannanum", "mere paas 5 lakh savings hai".
- If a field was not mentioned, use null.
- notes should briefly mention missing or uncertain fields.
"""


def _build_parsed_intent(transcript: str, extracted: dict) -> ParsedIntent:
    location = (extracted.get("location") or None)
    if isinstance(location, str):
        location = location.strip() or None

    raw_type = extracted.get("business_type")
    if isinstance(raw_type, str):
        raw_type = raw_type.strip() or None
    else:
        raw_type = None

    financials_raw = extracted.get("financials") if isinstance(extracted.get("financials"), dict) else {}
    merged = merge_financials(financials_raw, transcript)
    financials = Financials(**merged) if financials_present(merged) else None

    missing: list[str] = []
    if not location:
        missing.append("location")
    if not raw_type:
        missing.append("business_type")

    notes = extracted.get("notes")
    if missing and not notes:
        notes = "Please fill in: " + ", ".join(missing)

    return ParsedIntent(
        location=location,
        business_type=raw_type,
        budget_range=(extracted.get("budget_range") or None),
        target_audience=(extracted.get("target_audience") or None),
        financials=financials,
        transcript=transcript,
        missing_fields=missing,
        notes=notes,
        business_type_normalized=normalize(raw_type) if raw_type else None,
    )


# ════════════════════════════════════════════════════════════════════════════
# ENDPOINTS
# ════════════════════════════════════════════════════════════════════════════

@app.get("/api/health")
def health():
    return {"status": "ok", "timestamp": datetime.utcnow().isoformat()}


# ── 1. ANALYZE ────────────────────────────────────────────────────────────────
@app.post("/api/analyze")
def analyze(req: AnalyzeRequest):
    """
    Run full BI pipeline.
    FIX: sys.exit() calls inside bi_system are caught as SystemExit;
         print noise is swallowed so it doesn't pollute uvicorn logs.
    """
    canonical = normalize(req.business_type)

    config = {
        "location":        req.location.strip(),
        "business_type":   canonical,
        "raw_type":        req.business_type,
        "serpapi_key":     req.serpapi_key or os.getenv("SERPAPI_KEY"),
        "mongo_uri":       os.getenv("MONGO_URI"),
        "max_results":     min(req.max_results or 20, 50),
        "output_dir":      "/tmp/output" if os.getenv("VERCEL") else "output",
        "budget_range":    req.budget_range,
        "target_audience": req.target_audience,
    }

    # ── FIX 1: suppress print() noise from bi_system ──────────────────────
    buf = io.StringIO()
    try:
        with redirect_stdout(buf):
            report = bi_run(config)
    except SystemExit as e:
        # ── FIX 2: bi_system calls sys.exit(1) when no data found ─────────
        raise HTTPException(
            status_code=422,
            detail="No competitor data found for this query. Try a different location or business type."
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))

    fin = _usable_financial_dict(req.financials)
    market_viability = dict(report.get("business_viability") or {})

    if not fin:
        report["mode"] = "market_only"
        report["financials"] = None
        rid = _report_id(req.location, canonical)
        _report_cache[rid] = report
        report["report_id"] = rid
        return report

    pricing = report.get("pricing_analysis") or {}
    median_price = pricing.get("median_price") or pricing.get("optimal_entry_price") or 1
    analysis = compute_financials(fin, median_price, canonical)
    blended = blend_viability(market_viability.get("viability_score") or 0, analysis["financial_score"])

    report["mode"] = "financial"
    report["financials"] = fin
    report["market_viability"] = market_viability
    report["financial_analysis"] = analysis
    report["risk_flags"] = analysis.get("risk_flags") or []
    report["business_viability"] = {
        **market_viability,
        "viability_score": blended["final_score"],
        "label": blended["label"],
        "explanation": (
            f"Blended score {blended['final_score']}/100 from market "
            f"{blended['market_score']} and financial readiness {blended['financial_score']}."
        ),
        "market_score": blended["market_score"],
        "financial_score": blended["financial_score"],
    }
    report["final_suggestions"] = generate_strategy(
        report.get("competitors") or [],
        report.get("best_services") or [],
        report.get("worst_services") or [],
        report.get("market_gaps") or [],
        pricing,
        report["business_viability"],
        canonical,
        analysis,
    )

    rid = _report_id(req.location, canonical, fin)
    _report_cache[rid] = report
    report["report_id"] = rid
    return report


# ── 1b. PARSE NATURAL LANGUAGE / VOICE INPUT ─────────────────────────────────
@app.post("/api/parse-input")
async def parse_input(request: Request):
    """
    Extract location, business type, and optional financials from free text or audio.
    Does not run market analysis.
    """
    content_type = (request.headers.get("content-type") or "").lower()
    text = ""
    audio_bytes = b""
    audio_name = ""
    audio_ctype = None

    if "multipart/form-data" in content_type:
        form = await request.form()
        text = str(form.get("text") or "").strip()
        audio = form.get("audio")
        if audio is not None and hasattr(audio, "read"):
            audio_bytes = await audio.read()
            audio_name = getattr(audio, "filename", "") or "clip.webm"
            audio_ctype = getattr(audio, "content_type", None)
    else:
        try:
            body = await request.json()
        except Exception:
            raise HTTPException(status_code=422, detail="Send JSON {\"text\": \"...\"} or multipart audio.")
        text = str((body or {}).get("text") or "").strip()

    transcript = text
    if audio_bytes:
        try:
            spoken = _transcribe_audio(audio_bytes, _guess_audio_mime(audio_name, audio_ctype))
        except Exception as exc:
            raise HTTPException(
                status_code=422,
                detail=f"Could not transcribe audio. Please type your idea instead. ({exc})",
            )
        transcript = spoken.strip()
        if text:
            transcript = f"{text}\n{transcript}".strip()

    if not transcript:
        raise HTTPException(status_code=422, detail="Provide text or a short audio clip to parse.")

    if not (os.getenv("GEMINI_API_KEY") or "").strip():
        raise HTTPException(status_code=503, detail="GEMINI_API_KEY is not set. Type the form fields manually.")

    try:
        extracted = _call_gemini_json(_PARSE_SYSTEM, f"Extract fields from this user message:\n{transcript}")
        if not isinstance(extracted, dict):
            raise ValueError("Gemini did not return a JSON object")
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not parse that description. Please edit the form manually. ({exc})",
        )

    parsed = _build_parsed_intent(transcript, extracted)
    return parsed.model_dump()


def _shared_report(report_id: str) -> dict:
    report = _report_cache.get(report_id)
    if not report:
        raise HTTPException(404, "Report unavailable. Run the analysis again.")
    return report


@app.post("/api/send-email")
def send_email(req: EmailRequest):
    deliver_email(_shared_report(req.report_id), req.recipient_email)
    return {"status": "accepted"}


@app.post("/api/send-whatsapp")
def send_whatsapp(req: WhatsAppRequest):
    deliver_whatsapp(_shared_report(req.report_id), req.phone_number)
    return {"status": "accepted"}


# ── 4. AI CHAT ────────────────────────────────────────────────────────────────
@app.post("/api/chat")
def chat(req: ChatRequest):
    """
    AI assistant powered by Google Gemini.
    """
    report = _report_cache.get(req.report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")

    v   = report["business_viability"]
    pr  = report["pricing_analysis"]
    system_ctx = (
        f"You are a market intelligence assistant. The user is analysing a "
        f"{report.get('business_type_display')} business in {report.get('location')}.\n"
        f"Key facts:\n"
        f"- Viability: {v['label']} ({v['viability_score']}/100)\n"
        f"- Competitors: {report['total_competitors']}\n"
        f"- Median market price: ₹{pr['median_price']}\n"
        f"- Optimal entry price: ₹{pr.get('optimal_entry_price', 0)}\n"
        f"- Market gaps: {'; '.join(report.get('market_gaps', [])[:3])}\n"
        f"- Strategy: {'; '.join(report.get('final_suggestions', [])[:3])}\n"
    )
    if report.get("mode") == "financial":
        fa = report.get("financial_analysis") or {}
        system_ctx += (
            f"- Mode: financial\n"
            f"- Market score: {(report.get('market_viability') or {}).get('viability_score')}\n"
            f"- Financial readiness: {fa.get('financial_score')}/100\n"
            f"- EMI: ₹{fa.get('emi')}\n"
            f"- Monthly burn: ₹{fa.get('monthly_burn')}\n"
            f"- Break-even customers/day: {fa.get('break_even_customers_per_day')}\n"
            f"- Runway: {fa.get('runway_months')} months\n"
            f"- Risk flags: {', '.join(report.get('risk_flags') or []) or 'none'}\n"
            f"Use these official figures. Do not invent a different EMI, profit, or score.\n"
        )
    system_ctx += (
        "Answer concisely and helpfully in plain sentences. Do not use markdown. Be honest about uncertainty."
    )

    messages = req.history[-10:] + [{"role": "user", "content": req.message}]

    if not (os.getenv("GEMINI_API_KEY") or "").strip():
        return {
            "reply": "AI assistant is offline. Set GEMINI_API_KEY in your .env file.",
            "provider": "none",
        }

    try:
        reply = _call_gemini(system_ctx, messages)
        return {"reply": reply, "provider": "gemini"}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Gemini chat failed: {exc}")
