"""
Deterministic money math for analyze and strategy.

Gemini may explain these numbers. It must not compute the official EMI,
burn, break-even, runway, or scores.
"""
from __future__ import annotations

from typing import Any, Optional


SECTOR_OPS = {
    "salon": 35000,
    "spa": 35000,
    "cafe": 40000,
    "bakery": 40000,
    "restaurant": 70000,
    "fast food": 70000,
    "gym": 50000,
    "pharmacy": 30000,
    "grocery": 30000,
}

SECTOR_DAILY_CAPACITY = {
    "salon": 22,
    "spa": 16,
    "cafe": 90,
    "bakery": 80,
    "restaurant": 110,
    "fast food": 120,
    "gym": 45,
    "pharmacy": 140,
    "grocery": 150,
}

VARIABLE_COST_RATIO = 0.35
OPERATING_DAYS = 26


def _num(value: Any, default: float = 0.0) -> float:
    if value is None or value == "":
        return default
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def monthly_emi(principal: float, annual_rate_pct: float, tenure_months: int) -> float:
    p = _num(principal)
    n = int(_num(tenure_months))
    annual_rate = _num(annual_rate_pct)
    if p <= 0 or n <= 0:
        return 0.0
    r = annual_rate / 12 / 100
    if r == 0:
        return p / n
    growth = (1 + r) ** n
    return p * r * growth / (growth - 1)


def sector_ops(business_type: str) -> float:
    return float(SECTOR_OPS.get((business_type or "").strip().lower(), 40000))


def sector_capacity(business_type: str) -> float:
    return float(SECTOR_DAILY_CAPACITY.get((business_type or "").strip().lower(), 40))


def financials_are_usable(financials: Optional[dict]) -> bool:
    if not financials:
        return False
    keys = (
        "starting_capital",
        "loan_amount",
        "interest_rate",
        "loan_tenure_months",
        "expected_monthly_rent",
        "monthly_ops",
    )
    return any(financials.get(k) not in (None, "") for k in keys)


def _readiness_score(
    *,
    emi: float,
    starting_capital: float,
    loan_amount: float,
    interest_rate: float,
    rent: float,
    monthly_burn: float,
    runway_months: float,
    customers_per_day: float,
    business_type: str,
) -> tuple[float, list[str]]:
    score = 100.0
    flags: list[str] = []

    emi_ratio = emi / max(starting_capital / 12.0, 1.0)
    emi_penalty = min(30.0, max(0.0, emi_ratio * 15.0))
    score -= emi_penalty
    if emi_ratio >= 0.5 or emi_penalty >= 15:
        flags.append("HIGH_EMI_BURDEN")

    if runway_months < 3:
        score -= 30
        flags.append("LOW_RUNWAY")
        flags.append("THIN_CASH_BUFFER")
    elif runway_months < 6:
        score -= 18
        flags.append("LOW_RUNWAY")
        flags.append("THIN_CASH_BUFFER")
    elif runway_months < 12:
        score -= 8
        flags.append("THIN_CASH_BUFFER")

    if monthly_burn > 0 and (rent / monthly_burn) > 0.45:
        score -= 12
        flags.append("HIGH_RENT")

    total_cash = starting_capital + loan_amount
    if total_cash > 0 and (loan_amount / total_cash) > 0.7:
        score -= 15
        if "HIGH_EMI_BURDEN" not in flags and loan_amount > 0:
            flags.append("HIGH_EMI_BURDEN")

    if interest_rate >= 16:
        score -= 10
        flags.append("HIGH_INTEREST")
    elif interest_rate >= 12:
        score -= 5
        flags.append("HIGH_INTEREST")

    capacity = sector_capacity(business_type)
    if customers_per_day > capacity:
        overload = min(15.0, ((customers_per_day / capacity) - 1.0) * 15.0)
        score -= max(0.0, overload)

    # Unique flags, stable order
    ordered = []
    for flag in flags:
        if flag not in ordered:
            ordered.append(flag)

    return max(0.0, min(100.0, round(score, 1))), ordered


def compute_financials(financials: dict, median_price: float, business_type: str) -> dict:
    starting_capital = _num(financials.get("starting_capital"))
    loan_amount = _num(financials.get("loan_amount"))
    interest_rate = _num(financials.get("interest_rate"))
    tenure = int(_num(financials.get("loan_tenure_months")))
    rent = _num(financials.get("expected_monthly_rent"))
    ops = financials.get("monthly_ops")
    monthly_ops = _num(ops) if ops not in (None, "") else sector_ops(business_type)

    emi = monthly_emi(loan_amount, interest_rate, tenure)
    monthly_burn = emi + rent + monthly_ops

    price = _num(median_price)
    if price <= 0:
        price = _num(financials.get("optimal_entry_price"), 1.0) or 1.0
    vcr = _num(financials.get("variable_cost_ratio"), VARIABLE_COST_RATIO) or VARIABLE_COST_RATIO
    contribution = max(price * (1 - vcr), 1.0)
    customers_per_day = monthly_burn / (contribution * OPERATING_DAYS) if contribution > 0 else 0.0

    cash = starting_capital + loan_amount
    runway = cash / monthly_burn if monthly_burn > 0 else 999.0

    readiness, flags = _readiness_score(
        emi=emi,
        starting_capital=starting_capital,
        loan_amount=loan_amount,
        interest_rate=interest_rate,
        rent=rent,
        monthly_burn=monthly_burn,
        runway_months=runway,
        customers_per_day=customers_per_day,
        business_type=business_type,
    )

    return {
        "starting_capital": round(starting_capital, 2),
        "loan_amount": round(loan_amount, 2),
        "interest_rate": round(interest_rate, 2),
        "loan_tenure_months": tenure,
        "expected_monthly_rent": round(rent, 2),
        "monthly_ops": round(monthly_ops, 2),
        "emi": round(emi, 2),
        "monthly_burn": round(monthly_burn, 2),
        "daily_burn": round(monthly_burn / OPERATING_DAYS, 2),
        "price_used": round(price, 2),
        "variable_cost_ratio": vcr,
        "unit_contribution": round(contribution, 2),
        "operating_days": OPERATING_DAYS,
        "break_even_customers_per_day": round(customers_per_day, 2),
        "cash_available": round(cash, 2),
        "runway_months": round(runway, 2),
        "financial_score": readiness,
        "risk_flags": flags,
    }


def blend_viability(market_score: float, financial_score: float) -> dict:
    final = round(0.60 * float(market_score) + 0.40 * float(financial_score), 1)
    label = "High" if final >= 70 else ("Moderate" if final >= 45 else "Low")
    return {
        "market_score": round(float(market_score), 1),
        "financial_score": round(float(financial_score), 1),
        "final_score": final,
        "label": label,
    }
