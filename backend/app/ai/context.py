"""Conservative contextual signals, hazard checks, language detection, and clarifications."""
import re
import unicodedata

SINGLISH_MARKERS = re.compile(
    r"\b(?:watura|vatura|naha|nah|wenawa|karanna|kadalai|ganna|widuli|karant|gedara|pipa|wahala|dorak|yathura|eka|ekak|hari|onna|machan)\b",
    re.I,
)

_HAZARD_PATTERNS = (
    (r"gas\s+(?:leak|smell)|smell\s+(?:of\s+)?gas|ගෑස්\s*(?:කාන්දු|ගඳ)|வாயு\s*கசிவு", "possible gas leak", "Move people away from the area, avoid switches or open flames, ventilate if safe, and contact a qualified gas technician or emergency services."),
    (r"\b(?:fire|flames|smoke)\b|ගින්න|දුම|தீ|புகை", "fire or smoke", "Evacuate the immediate area if smoke or fire is present and contact emergency services before requesting repairs."),
    (r"\b(?:sparks?|sparking|exposed\s+wires?|electric\s+shock|short\s+circuit|burning\s+wire)\b|විදුලි\s*(?:කම්පන|ස්පාක්)|மின்\s*(?:அதிர்ச்சி|தீப்பொறி)", "electrical hazard", "Do not touch exposed wiring or sparking fittings; keep clear and switch off the main breaker only if it is safe to reach."),
    (r"\b(?:flooding|flood|burst\s+pipe|water\s+gushing)\b|වතුර\s*පිරෙනවා|வெள்ளம்", "uncontrolled water", "Keep electrical appliances away from standing water and shut off the main water valve if safely accessible."),
    (r"\b(?:roof\s+collapse|ceiling\s+collaps\w*|falling\s+wall|structural\s+collapse)\b", "structural instability", "Keep people out of the affected room or beneath the unstable structure until a qualified specialist inspects it."),
)


def normalize(text: str | None) -> str:
    """Normalize whitespace while preserving Sinhala, Tamil, and Latin Unicode characters."""
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", text or "")).strip()


def significant_char_count(text: str | None) -> int:
    """Count Unicode letter and digit characters without stripping combining vowel marks."""
    normalized = normalize(text)
    return sum(1 for ch in normalized if unicodedata.category(ch)[:1] in ("L", "N"))


def language(text: str | None) -> str:
    """Identify script/language conservatively without inventing translations."""
    value = normalize(text)
    if not value:
        return "und"
    has_si = bool(re.search(r"[\u0d80-\u0dff]", value))
    has_ta = bool(re.search(r"[\u0b80-\u0bff]", value))
    latin_words = re.findall(r"[A-Za-z]+", value)
    if (has_si and has_ta) or ((has_si or has_ta) and len(latin_words) > 0 and any(len(w) >= 3 for w in latin_words)):
        return "mixed"
    if has_si:
        return "si"
    if has_ta:
        return "ta"
    if latin_words:
        if SINGLISH_MARKERS.search(value):
            return "singlish"
        return "en"
    return "und"


def urgency_assessment(text: str | None) -> dict:
    """Independent hazard detection that runs regardless of category prediction or failure."""
    normalized = normalize(text).lower()
    indicators: list[str] = []
    safety_tips: list[str] = []
    for pattern, name, tip in _HAZARD_PATTERNS:
        for match in re.finditer(pattern, normalized):
            prefix = normalized[max(0, match.start() - 45):match.start()]
            suffix = normalized[match.end():match.end() + 35]
            if re.search(r"\b(?:no|not|without|never)\b[^.!?;,]{0,30}$", prefix):
                continue
            if re.search(r"\b(?:install|test|replace|inspect)\w*\b[^.!?;,]{0,30}$", prefix) and re.search(r"alarm|detector|sensor|extinguisher", suffix):
                continue
            if name not in indicators:
                indicators.append(name)
                safety_tips.append(tip)
    indicators = sorted(indicators)
    if any(i in indicators for i in ("possible gas leak", "fire or smoke")):
        urgency = "emergency"
    elif indicators:
        urgency = "high"
    else:
        urgency = "medium"

    if indicators:
        safety_tips.append("This automated check does not replace an on-site inspection by a qualified professional.")
        reason = "Description mentions possible hazards; professional assessment is needed."
    else:
        reason = "No explicit active hazard identified; urgency remains an estimate until a provider inspects."
    return {
        "suggestedUrgency": urgency,
        "riskIndicators": indicators,
        "urgencyReason": reason,
        "safetyTips": safety_tips,
    }


def clarification(
    text: str | None,
    candidates: list[str],
    *,
    multiple_services: list[str] | None = None,
    previous_questions: list[str] | None = None,
    reason_hint: str | None = None,
) -> dict:
    """Generate a relevant clarification question while avoiding repeated prompts."""
    asked = {q.strip().casefold() for q in (previous_questions or []) if q}
    lowered = normalize(text).lower()

    if multiple_services and len(multiple_services) >= 2:
        joined = " and ".join(multiple_services[:3])
        return {
            "question": f"Your description mentions multiple services ({joined}). Which primary service should we match first? (You can create a separate request for the others.)",
            "options": list(multiple_services[:4]),
            "focus": "primary_service",
            "multipleServices": list(multiple_services[:4]),
        }

    templates: list[tuple[str, str, list[str]]] = []
    if "water heater" in lowered or "geyser" in lowered:
        templates.append((
            "equipment_issue",
            "Is the water heater problem with electrical power, water supply, or are you unsure?",
            ["Electrical power", "Water supply", "Unsure"],
        ))
    elif any(term in lowered for term in ("ac", "air condition", "a/c", "cooling")):
        templates.append((
            "equipment_issue",
            "Is the air conditioner leaking water, not cooling, or having an electrical power issue?",
            ["Not cooling / HVAC", "Water leaking", "Electrical power", "Unsure"],
        ))
    elif len(candidates) >= 2:
        templates.append((
            "category_disambiguation",
            f"Which service best matches what you need right now: {', '.join(candidates[:3])}?",
            list(candidates[:3]) + ["Service not listed"],
        ))

    if not any(verb in lowered for verb in ("install", "repair", "fix", "replace", "clean", "service", "inspect", "maintain")):
        templates.append((
            "work_type",
            "Do you need a repair, a new installation, or routine maintenance/cleaning, and what item or room is affected?",
            ["Repair", "New installation", "Maintenance / cleaning", "Unsure"],
        ))

    templates.append((
        "problem_details",
        "Which equipment, fixture, or area needs attention, and what symptom are you seeing?",
        list(candidates[:3]) + ["Unsure"],
    ))
    templates.append((
        "location_environment",
        "Is this indoors, outdoors, or for a vehicle/appliance, and what exactly stopped working?",
        list(candidates[:3]) + ["Choose category manually"],
    ))

    for focus, question, options in templates:
        if question.strip().casefold() not in asked:
            return {"question": question, "options": options, "focus": focus}

    return {
        "question": reason_hint or "Could you share one more concrete detail (item, symptom, and whether it is a repair or installation)?",
        "options": list(candidates[:3]) + ["Choose category manually"],
        "focus": "fallback",
    }
