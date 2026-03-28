"""First-pass homeowner filing classifier for LAHI airflow."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any


DEDUCTIBLE_KEYWORDS = ["deductible", "wind", "hail", "hurricane", "named storm", "all peril"]
MITIGATION_KEYWORDS = ["fortified", "mitigation", "discount", "credit", "ibhs"]
UNDERWRITING_TIGHTENING_KEYWORDS = [
    "roof age",
    "ineligible",
    "ineligibility",
    "underwriting restriction",
    "restrict eligibility",
    "inspection required",
    "inspection requirement",
    "stricter",
]
UNDERWRITING_RELIEF_KEYWORDS = [
    "expanded eligibility",
    "broaden eligibility",
    "eligibility expansion",
    "inspection waiver",
    "relaxed underwriting",
    "underwriting relief",
]
COVERAGE_EXPANSION_KEYWORDS = [
    "expanded coverage",
    "coverage enhancement",
    "broadened coverage",
    "additional protection",
    "coverage expansion",
]
COVERAGE_RESTRICTION_KEYWORDS = [
    "exclusion",
    "actual cash value",
    "acv",
    "limitation",
    "restrict",
    "excluded",
    "sublimit",
    "actual cash settlement",
]


def parse_numeric_change(value: Any):
    if value in (None, ""):
        return None

    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def contains_any(text: str, keywords: list[str]) -> bool:
    return any(keyword in text for keyword in keywords)


def format_effective_date(value: Any):
    if value in (None, ""):
        return None

    if isinstance(value, datetime):
        parsed = value
    elif isinstance(value, date):
        parsed = datetime.combine(value, datetime.min.time())
    else:
        try:
            parsed = datetime.fromisoformat(str(value))
        except ValueError:
            return None

    return parsed.strftime("%b %-d, %Y")


def get_effective_date_label(row: dict[str, Any]):
    renewal_date = format_effective_date(row.get("effective_date_renewal"))
    new_date = format_effective_date(row.get("effective_date_new"))

    if renewal_date and new_date:
        if renewal_date == new_date:
            return f"Likely effective for new business and renewals on {renewal_date}."
        return f"Likely effective for new business on {new_date} and renewals on {renewal_date}."

    if renewal_date:
        return f"Likely affects renewals starting {renewal_date}."

    if new_date:
        return f"Likely affects new business starting {new_date}."

    return None


def dedupe_badges(badges: list[str]) -> list[str]:
    return list(dict.fromkeys(badges))


def detect_non_rate_signals(filing_text: str):
    signals: list[dict[str, Any]] = []

    if contains_any(filing_text, DEDUCTIBLE_KEYWORDS):
        signals.append(
            {
                "type": "deductible_change",
                "badges": ["Deductible"],
                "summary": "This filing appears to change deductible terms, which can raise out-of-pocket costs even if the headline rate looks flat.",
                "is_shadow_increase": True,
                "confidence_score": 0.84,
            }
        )

    if contains_any(filing_text, MITIGATION_KEYWORDS):
        signals.append(
            {
                "type": "mitigation_credit_change",
                "badges": ["Discounts"],
                "summary": "This filing appears to change mitigation or discount treatment, which may affect premium credits for some homeowners.",
                "is_shadow_increase": True,
                "confidence_score": 0.8,
            }
        )

    if contains_any(filing_text, UNDERWRITING_RELIEF_KEYWORDS):
        signals.append(
            {
                "type": "underwriting_relief",
                "badges": ["Eligibility"],
                "summary": "This filing appears to ease eligibility or underwriting rules for some homes.",
                "is_shadow_increase": False,
                "confidence_score": 0.74,
            }
        )
    elif contains_any(filing_text, UNDERWRITING_TIGHTENING_KEYWORDS) or contains_any(
        filing_text, ["underwriting", "eligibility", "inspection"]
    ):
        signals.append(
            {
                "type": "underwriting_tightening",
                "badges": ["Eligibility"],
                "summary": "This filing appears to tighten underwriting or eligibility rules for some homes.",
                "is_shadow_increase": True,
                "confidence_score": 0.76,
            }
        )

    if contains_any(filing_text, COVERAGE_EXPANSION_KEYWORDS):
        signals.append(
            {
                "type": "coverage_expansion",
                "badges": ["Coverage"],
                "summary": "This filing appears to expand or improve coverage terms for homeowners.",
                "is_shadow_increase": False,
                "confidence_score": 0.74,
            }
        )
    elif contains_any(filing_text, COVERAGE_RESTRICTION_KEYWORDS):
        signals.append(
            {
                "type": "coverage_restriction",
                "badges": ["Coverage"],
                "summary": "This filing appears to narrow coverage or add limitations that homeowners should review carefully.",
                "is_shadow_increase": True,
                "confidence_score": 0.8,
            }
        )

    return signals


def analyze_filing_impact(row: dict[str, Any]) -> dict[str, Any]:
    filing_text = " ".join(
        str(value)
        for value in [
            row.get("filing_type"),
            row.get("filing_provision"),
            row.get("description"),
            row.get("filing_status"),
        ]
        if value
    ).lower()

    final_change = parse_numeric_change(row.get("final_change_pct", row.get("final_pct")))
    requested_change = parse_numeric_change(row.get("requested_change_pct", row.get("requested_pct")))
    effective_date_label = get_effective_date_label(row)
    filing_status = str(row.get("filing_status") or "").lower()
    is_pending = "pending" in filing_status
    non_rate_signals = detect_non_rate_signals(filing_text)
    primary_non_rate_signal = non_rate_signals[0] if non_rate_signals else None
    non_rate_badges = [badge for signal in non_rate_signals for badge in signal["badges"]]
    has_negative_non_rate_signal = any(signal["is_shadow_increase"] for signal in non_rate_signals)

    if final_change is not None:
        if final_change > 0:
            return {
                "classification_type": "rate_increase",
                "primary_impact_type": "rate_increase",
                "impact_badges": dedupe_badges(["Price", *non_rate_badges]),
                "impact_summary": (
                    "This filing appears to increase homeowners pricing and may also worsen deductibles, coverage, or eligibility terms."
                    if has_negative_non_rate_signal
                    else "This filing appears to increase homeowners pricing for this carrier."
                ),
                "effective_date_label": effective_date_label,
                "change_direction": "increase",
                "is_rate_change": True,
                "is_shadow_increase": has_negative_non_rate_signal,
                "confidence_score": 0.95,
                "classifier_version": "rule-based-v2",
            }

        if final_change < 0:
            return {
                "classification_type": "rate_decrease",
                "primary_impact_type": "rate_decrease",
                "impact_badges": dedupe_badges(["Price", *non_rate_badges]),
                "impact_summary": (
                    "This filing appears to reduce pricing, but homeowners should still review related deductible, coverage, or eligibility changes."
                    if has_negative_non_rate_signal
                    else "This filing appears to reduce homeowners pricing for this carrier."
                ),
                "effective_date_label": effective_date_label,
                "change_direction": "decrease",
                "is_rate_change": True,
                "is_shadow_increase": has_negative_non_rate_signal,
                "confidence_score": 0.95,
                "classifier_version": "rule-based-v2",
            }

    if requested_change is not None:
        if requested_change > 0:
            return {
                "classification_type": "rate_increase",
                "primary_impact_type": "rate_increase",
                "impact_badges": dedupe_badges(["Price", "Monitor", *non_rate_badges]),
                "impact_summary": (
                    "This filing requests a price increase and may also change deductibles, coverage, or eligibility terms before final approval."
                    if has_negative_non_rate_signal
                    else "This filing requests a price increase, but it is still pending and could change before approval."
                    if is_pending
                    else "This filing requests a price increase, though the final approved outcome is not surfaced here yet."
                ),
                "effective_date_label": effective_date_label,
                "change_direction": "increase",
                "is_rate_change": True,
                "is_shadow_increase": has_negative_non_rate_signal,
                "confidence_score": 0.88,
                "classifier_version": "rule-based-v2",
            }

        if requested_change < 0:
            return {
                "classification_type": "rate_decrease",
                "primary_impact_type": "rate_decrease",
                "impact_badges": dedupe_badges(["Price", "Monitor", *non_rate_badges]),
                "impact_summary": (
                    "This filing requests a price decrease, but related deductible, coverage, or eligibility changes could still matter for homeowners."
                    if has_negative_non_rate_signal
                    else "This filing requests a price decrease, but it is still pending and could change before approval."
                    if is_pending
                    else "This filing requests a price decrease, though the final approved outcome is not surfaced here yet."
                ),
                "effective_date_label": effective_date_label,
                "change_direction": "decrease",
                "is_rate_change": True,
                "is_shadow_increase": has_negative_non_rate_signal,
                "confidence_score": 0.88,
                "classifier_version": "rule-based-v2",
            }

    if primary_non_rate_signal:
        return {
            "classification_type": primary_non_rate_signal["type"],
            "primary_impact_type": primary_non_rate_signal["type"],
            "impact_badges": dedupe_badges(primary_non_rate_signal["badges"]),
            "impact_summary": primary_non_rate_signal["summary"],
            "effective_date_label": effective_date_label,
            "change_direction": "unclear",
            "is_rate_change": False,
            "is_shadow_increase": primary_non_rate_signal["is_shadow_increase"],
            "confidence_score": primary_non_rate_signal["confidence_score"],
            "classifier_version": "rule-based-v2",
        }

    return {
        "classification_type": "informational_or_unclear",
        "primary_impact_type": "informational_or_unclear",
        "impact_badges": ["Monitor"],
        "impact_summary": "This filing does not surface a clear homeowner impact from the parsed snapshot, so it is best treated as something to monitor.",
        "effective_date_label": effective_date_label,
        "change_direction": "flat" if final_change == 0 or requested_change == 0 else "unclear",
        "is_rate_change": False,
        "is_shadow_increase": False,
        "confidence_score": 0.6,
        "classifier_version": "rule-based-v2",
    }
