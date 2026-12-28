"""
Deterministic helpers for natural-language / voice intake.

Gemini extracts structured fields. This module normalizes Indian money
phrases and fills gaps the model may leave as lakh/crore strings.
"""
from __future__ import annotations

import re
from typing import Any, Optional


_NUM = r"(\d+(?:\.\d+)?)"


def parse_inr_amount(value: Any) -> Optional[float]:
    """Convert a number or Indian-money phrase into rupees."""
    if value is None or value == "":
        return None
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)

    text = str(value).strip().lower()
    text = text.replace(",", "").replace("₹", "").replace("rs.", "").replace("rs", "")
    text = text.replace("inr", "").replace("/-", "").strip()
    if not text:
        return None

    crore = re.search(rf"{_NUM}\s*(?:crores?|cr)\b", text)
    if crore:
        return float(crore.group(1)) * 10_000_000

    lakh = re.search(rf"{_NUM}\s*(?:lakhs?|lacs?|l)\b", text)
    if lakh:
        return float(lakh.group(1)) * 100_000

    thousand = re.search(rf"{_NUM}\s*(?:k|thousand)\b", text)
    if thousand:
        return float(thousand.group(1)) * 1_000

    plain = re.search(rf"{_NUM}", text)
    if plain:
        return float(plain.group(1))
    return None


def parse_percent(value: Any) -> Optional[float]:
    if value is None or value == "":
        return None
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return float(value)
    match = re.search(rf"{_NUM}\s*%?", str(value))
    return float(match.group(1)) if match else None


def parse_tenure_months(value: Any) -> Optional[int]:
    if value is None or value == "":
        return None
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return int(round(float(value)))
    text = str(value).strip().lower()
    years = re.search(rf"{_NUM}\s*(?:years?|yrs?)\b", text)
    if years:
        return int(round(float(years.group(1)) * 12))
    months = re.search(rf"{_NUM}\s*(?:months?|mos?)\b", text)
    if months:
        return int(round(float(months.group(1))))
    plain = re.search(rf"{_NUM}", text)
    return int(round(float(plain.group(1)))) if plain else None


def extract_money_hints(text: str) -> dict[str, Optional[float]]:
    """Pull common Indian money phrases out of free text as a backup."""
    raw = text or ""
    lower = raw.lower()
    hints: dict[str, Optional[float]] = {
        "starting_capital": None,
        "loan_amount": None,
        "interest_rate": None,
        "loan_tenure_months": None,
        "expected_monthly_rent": None,
    }

    savings = re.search(
        rf"{_NUM}\s*(?:lakhs?|lacs?|l|crores?|cr)?\s*(?:savings|saved|capital|own\s+money)",
        lower,
    )
    if not savings:
        savings = re.search(
            rf"(?:savings|saved|capital|have)\s*(?:of\s*)?{_NUM}\s*(?:lakhs?|lacs?|l|crores?|cr)?",
            lower,
        )
    if savings:
        span = savings.group(0)
        hints["starting_capital"] = parse_inr_amount(span)

    loan = re.search(
        rf"{_NUM}\s*(?:lakhs?|lacs?|l|crores?|cr)?\s*(?:loan|borrow)",
        lower,
    )
    if not loan:
        loan = re.search(
            rf"(?:loan|borrow(?:ing)?)\s*(?:of\s*)?{_NUM}\s*(?:lakhs?|lacs?|l|crores?|cr)?",
            lower,
        )
    if loan:
        hints["loan_amount"] = parse_inr_amount(loan.group(0))

    rate = re.search(rf"{_NUM}\s*%", lower)
    if not rate:
        rate = re.search(rf"(?:interest|rate)\s*(?:of\s*)?{_NUM}", lower)
    if rate:
        hints["interest_rate"] = float(rate.group(1))

    years = re.search(rf"(?:for\s*)?{_NUM}\s*(?:years?|yrs?)\b", lower)
    months = re.search(rf"(?:for\s*)?{_NUM}\s*(?:months?|mos?)\b", lower)
    if years:
        hints["loan_tenure_months"] = int(round(float(years.group(1)) * 12))
    elif months:
        hints["loan_tenure_months"] = int(round(float(months.group(1))))

    rent = re.search(
        rf"(?:rent|kiraya)\s*(?:of\s*|is\s*)?(?:₹|rs\.?)?\s*{_NUM}\s*(?:lakhs?|lacs?|l|k|thousand)?",
        lower,
    )
    if not rent:
        rent = re.search(
            rf"{_NUM}\s*(?:lakhs?|lacs?|l|k|thousand)?\s*(?:rent|kiraya)",
            lower,
        )
    if rent:
        hints["expected_monthly_rent"] = parse_inr_amount(rent.group(0))

    return hints


def merge_financials(extracted: Optional[dict], transcript: str) -> dict[str, Optional[float]]:
    extracted = extracted or {}
    hints = extract_money_hints(transcript)

    capital = parse_inr_amount(extracted.get("starting_capital"))
    loan = parse_inr_amount(extracted.get("loan_amount"))
    rate = parse_percent(extracted.get("interest_rate"))
    tenure = parse_tenure_months(extracted.get("loan_tenure_months"))
    rent = parse_inr_amount(extracted.get("expected_monthly_rent"))

    return {
        "starting_capital": capital if capital is not None else hints["starting_capital"],
        "loan_amount": loan if loan is not None else hints["loan_amount"],
        "interest_rate": rate if rate is not None else hints["interest_rate"],
        "loan_tenure_months": tenure if tenure is not None else hints["loan_tenure_months"],
        "expected_monthly_rent": rent if rent is not None else hints["expected_monthly_rent"],
    }


def financials_present(financials: Optional[dict]) -> bool:
    if not financials:
        return False
    return any(v is not None and v != "" for v in financials.values())
