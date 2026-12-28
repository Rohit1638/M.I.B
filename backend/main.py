
from __future__ import annotations

import io
import json
import os
import sys
from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))
from contextlib import redirect_stdout
from datetime import datetime
from typing import Optional

import httpx
from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from bi_system import run as bi_run, normalize, display_name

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

class AnalyzeRequest(BaseModel):
    location: str
    business_type: str
    budget_range: Optional[str] = None
    target_audience: Optional[str] = None
    max_results: Optional[int] = 20
    serpapi_key: Optional[str] = None


class EmailRequest(BaseModel):
    report_id: str
    recipient_email: str
    recipient_name: Optional[str] = "Entrepreneur"


class WhatsAppRequest(BaseModel):
    report_id: str
    phone_number: str          # E.164: +91XXXXXXXXXX


class ChatRequest(BaseModel):
    report_id: str
    message: str
    history: Optional[list[dict]] = []


# ════════════════════════════════════════════════════════════════════════════
# HELPERS
# ════════════════════════════════════════════════════════════════════════════

def _report_id(location: str, btype: str) -> str:
    import hashlib
    raw = f"{location.lower().strip()}:{btype.lower().strip()}"
    return hashlib.md5(raw.encode()).hexdigest()[:12]


def _build_report_payload(report: dict) -> dict:
    """
    Build a clean, structured payload for N8N to use in email / WhatsApp templates.
    All raw data is included so N8N can format it however you like.
    """
    v  = report["business_viability"]
    pr = report["pricing_analysis"]
    return {
        "report_id":          report.get("report_id"),
        "business":           report.get("business_type_display"),
        "location":           report.get("location"),
        "viability_label":    v["label"],
        "viability_score":    v["viability_score"],
        "viability_explain":  v.get("explanation", ""),
        "median_price":       pr["median_price"],
        "entry_price":        pr.get("optimal_entry_price", 0),
        "price_tier":         pr.get("price_tier", ""),
        "total_competitors":  report["total_competitors"],
        "market_gaps":        report.get("market_gaps", [])[:5],
        "strategy":           report.get("final_suggestions", [])[:5],
        "top_competitors":    [
            {
                "name":         c["name"],
                "rating":       c["rating"],
                "review_count": c["review_count"],
                "score":        c["score"],
                "strengths":    c.get("strengths", [])[:2],
                "weaknesses":   c.get("weaknesses", [])[:2],
            }
            for c in report.get("competitors", [])[:5]
        ],
        "generated_at": datetime.now().strftime("%d %b %Y %H:%M"),
    }


async def _call_n8n(webhook_url: str, payload: dict) -> dict:
    """Fire a POST to an N8N webhook and return its response."""
    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.post(webhook_url, json=payload)
        resp.raise_for_status()
        return resp.json() if resp.text else {"status": "ok"}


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
        "output_dir":      "output",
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

    rid = _report_id(req.location, canonical)
    _report_cache[rid] = report
    report["report_id"] = rid
    return report


# ── 2. SEND EMAIL via N8N ─────────────────────────────────────────────────────
@app.post("/api/send-email")
async def send_email(req: EmailRequest, background_tasks: BackgroundTasks):
    """
    Trigger N8N email workflow.
    Set N8N_EMAIL_WEBHOOK in your .env to the webhook URL from N8N.
    """
    report = _report_cache.get(req.report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found. Run /api/analyze first.")

    webhook_url = os.getenv("N8N_EMAIL_WEBHOOK", "")
    if not webhook_url:
        raise HTTPException(
            status_code=503,
            detail="N8N_EMAIL_WEBHOOK not configured in .env"
        )

    payload = {
        "recipient_email": req.recipient_email,
        "recipient_name":  req.recipient_name or "Entrepreneur",
        "report":          _build_report_payload(report),
    }

    background_tasks.add_task(_call_n8n, webhook_url, payload)
    return {"status": "queued", "message": f"Email will be sent to {req.recipient_email} via N8N"}


# ── 3. SEND WHATSAPP via N8N ──────────────────────────────────────────────────
@app.post("/api/send-whatsapp")
async def send_whatsapp(req: WhatsAppRequest):
    """
    Trigger N8N WhatsApp workflow.
    Set N8N_WHATSAPP_WEBHOOK in your .env to the webhook URL from N8N.
    """
    report = _report_cache.get(req.report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")

    webhook_url = os.getenv("N8N_WHATSAPP_WEBHOOK", "")
    if not webhook_url:
        raise HTTPException(
            status_code=503,
            detail="N8N_WHATSAPP_WEBHOOK not configured in .env"
        )

    normalized_phone = req.phone_number if req.phone_number.startswith("+") else f"+91{req.phone_number}"

    payload = {
        "phone_number": normalized_phone,
        "report":       _build_report_payload(report),
    }

    result = await _call_n8n(webhook_url, payload)
    return {"status": "sent", "n8n_response": result}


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
        f"Answer concisely and helpfully in plain sentences. Do not use markdown. Be honest about uncertainty."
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
