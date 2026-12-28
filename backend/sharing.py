"""Report delivery. Called from synchronous FastAPI routes (worker threads)."""
import json
import os
import re
import smtplib
import ssl
from email.message import EmailMessage

import httpx
from fastapi import HTTPException


def settings(*keys):
    values = [os.getenv(key, "").strip() for key in keys]
    if not all(values):
        raise HTTPException(503, f"Configure {', '.join(keys)} in backend/.env and restart.")
    return values


def summary(report):
    viability = report["business_viability"]
    pricing = report["pricing_analysis"]
    competitors = report.get("competitors", [])
    lines = [
        f"{report['business_type_display']} — {report['location']}",
        f"Viability: {viability['label']} ({viability['viability_score']}/100)",
        f"Competitors: {report['total_competitors']}",
        f"Median price: ₹{pricing['median_price']}",
    ]
    if any(c.get("data_source") == "mock" for c in competitors):
        lines.insert(0, "Sample report")
    if pricing.get("optimal_entry_price") is not None:
        lines.append(f"Suggested entry price: ₹{pricing['optimal_entry_price']}")
    lines.extend(c["name"] for c in competitors[:3])
    lines.extend(str(item) for item in report.get("final_suggestions", [])[:3])
    text = "\n".join(lines)
    return text if len(text) <= 1500 else text[:1499] + "…"


def deliver_email(report, recipient):
    user, password = settings("SMTP_USER", "SMTP_PASS")
    message = EmailMessage()
    message["Subject"] = "Your market intelligence report"
    message["From"] = user
    message["To"] = recipient
    message.set_content(summary(report))
    message.add_attachment(
        json.dumps(report, ensure_ascii=False, indent=2, default=str).encode(),
        maintype="application", subtype="json", filename="report.json",
    )
    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=15,
                              context=ssl.create_default_context()) as smtp:
            smtp.login(user, password.replace(" ", ""))
            smtp.send_message(message)
    except OSError:
        raise HTTPException(502, "Email not confirmed. Check the Gmail app password and recipient.") from None


def deliver_whatsapp(report, phone):
    phone = re.sub(r"[\s()-]", "", phone)
    if re.fullmatch(r"[0-9]{10}", phone):
        phone = "+91" + phone
    if not re.fullmatch(r"\+[1-9][0-9]{7,14}", phone):
        raise HTTPException(422, "Enter a valid number with country code, e.g. +919876543210.")
    sid, token, sender = settings("TWILIO_SID", "TWILIO_TOKEN", "TWILIO_WHATSAPP_FROM")
    try:
        result = httpx.post(
            f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
            auth=(sid, token), timeout=15,
            data={"From": sender, "To": "whatsapp:" + phone, "Body": summary(report)},
        )
        result.raise_for_status()
        if result.json().get("status") in {"accepted", "queued", "sending", "sent", "delivered", "read"}:
            return
    except (httpx.HTTPError, ValueError):
        pass
    raise HTTPException(502, "WhatsApp not confirmed. Check Twilio setup and recipient opt-in.")
