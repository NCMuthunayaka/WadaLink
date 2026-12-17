"""Conservative lexical/keyword fallback with negation and multilingual support."""
import re

from app.models.service_request import UrgencyLevel
from app.ai.context import normalize, urgency_assessment

CATEGORY_RULES = {
    "Electrical": ["electrical", "electrician", "breaker", "circuit", "wiring", "socket", "outlet", "power", "spark", "fuse", "light", "bulb", "switch", "flicker", "ceiling light", "light switch"],
    "Plumbing": ["plumb", "leak", "pipe", "drain", "faucet", "water heater", "toilet", "flood"],
    "HVAC": ["ac", "air condition", "hvac", "thermostat", "heating", "cooling", "ventilation", "furnace"],
    "Carpentry": ["carpentry", "woodwork", "cabinet", "furniture", "shelf"],
    "Painting": ["painting", "repaint", "wall paint"],
    "Masonry Tiling": ["masonry", "brickwork", "tile", "grout"],
    "Roofing Waterproofing": ["roof", "waterproof", "gutter"],
    "Cleaning": ["cleaning", "deep clean", "housekeeping"],
    "Pest Control": ["pest", "termite", "cockroach", "rats", "bedbug"],
    "Gardening Landscaping": ["garden", "landscap", "lawn", "tree pruning"],
    "Appliance Repair": ["washing machine", "dishwasher", "microwave", "oven"],
    "Welding Metalwork": ["welding", "metalwork", "metal gate"],
    "Aluminium Glass": ["aluminium", "aluminum", "glass window", "glass door"],
    "Cctv Security": ["cctv", "security camera", "burglar alarm"],
    "Locksmith": ["locksmith", "door lock", "lost key", "locked out"],
    "It Computer Repair": ["computer", "laptop", "printer", "software"],
    "Networking Internet": ["wifi", "wi-fi", "router", "internet", "network cable"],
    "Solar Power": ["solar", "inverter"],
    "Moving Transport": ["moving house", "movers", "transport", "haul"],
    "Vehicle Repair": ["car", "vehicle", "motorcycle", "tyre", "brake"],
    "Event Services": ["event", "wedding", "catering", "party setup"],
    "Construction Renovation": ["renovation", "construction", "house extension"],
    "Interior Finishing": ["false ceiling", "drywall", "wallpaper", "interior finishing"],
    "General Maintenance": ["repair", "maintenance", "install", "broken", "fix"],
}

# Verified domain synonyms in Sinhala, Tamil, and Singlish kept separate from CATEGORY_RULES
MULTILINGUAL_RULES = {
    "Electrical": ["විදුලි", "ලයිට්", "වයර්", "மின்சாரம்", "வயர்", "லைட்", "widuli", "karant"],
    "Plumbing": ["වතුර", "පයිප්ප", "ටැප්", "කාන්දු", "தண்ணீர்", "குழாய்", "கசிவு", "watura", "vatura", "pipa"],
    "HVAC": ["ඒසී", "ஏசி", "aircon"],
    "Carpentry": ["වඩු", "ලී", "தச்சு", "மர"],
    "Painting": ["තීන්ත", "பெயிண்ட்"],
    "Roofing Waterproofing": ["වහල", "கூரை", "wahala"],
    "Cleaning": ["පිරිසිදු", "சுத்தம்"],
    "Locksmith": ["යතුර", "අගුල", "சாவி", "பூட்டு", "yathura", "dorak"],
    "Vehicle Repair": ["මෝටර් රථ", "වාහන", "வாகனம்"],
}

# Ambiguous words that often appear in multiple categories or off-topic text if alone
WEAK_OR_AMBIGUOUS_SINGLE_TERMS = {"power", "light", "leak", "water", "door", "event", "haul", "car", "software"}
HAZARDS = {"fire", "smoke", "gas", "spark", "flood", "explosion", "exposed wire", "shock"}

_NEGATION_CLAUSES = re.compile(
    r"\b(?:no|not|without|never|don't\s+need|do\s+not\s+need|doesn't\s+need|already\s+fixed)\b[^.!?;,]{0,60}",
    re.I,
)


def _match_term(text: str, term: str) -> bool:
    is_ascii = term.isascii()
    if not is_ascii:
        return term.lower() in text
    if " " in term or "-" in term:
        return bool(re.search(r"\b" + re.escape(term) + r"\w*\b", text))
    suffix = r"\b" if len(term) <= 3 else r"\w*\b"
    return bool(re.search(r"\b" + re.escape(term) + suffix, text))


def _strip_negations(text: str) -> str:
    return _NEGATION_CLAUSES.sub(" ", text)


def analyze_keywords(text: str) -> dict:
    """Inspect keyword evidence without making an automatic final decision."""
    normalized = normalize(text).lower()
    positive_text = _strip_negations(normalized)
    evidence_by_category: dict[str, list[str]] = {}
    weights_by_category: dict[str, int] = {}

    for category, terms in CATEGORY_RULES.items():
        if category == "General Maintenance":
            continue
        matched: list[str] = []
        weight = 0
        for term in terms + MULTILINGUAL_RULES.get(category, []):
            if _match_term(positive_text, term) and term not in matched:
                matched.append(term)
                weight += 2 if (" " in term or not term.isascii() or len(term) >= 7) else 1
        if matched:
            evidence_by_category[category] = matched
            weights_by_category[category] = weight

    ranked = sorted(
        weights_by_category.items(),
        key=lambda item: (item[1], len(evidence_by_category[item[0]])),
        reverse=True,
    )
    top_weight = ranked[0][1] if ranked else 0
    tied = [name for name, value in ranked if value == top_weight and value > 0]
    distinct_categories = [name for name, value in ranked if value >= 2 or (len(evidence_by_category[name]) == 1 and evidence_by_category[name][0] not in WEAK_OR_AMBIGUOUS_SINGLE_TERMS)]

    if not ranked:
        strength = "none"
    elif len(tied) > 1:
        strength = "ambiguous"
    else:
        top_cat = ranked[0][0]
        matched_terms = evidence_by_category[top_cat]
        second_weight = ranked[1][1] if len(ranked) > 1 else 0
        if len(matched_terms) >= 2 or (top_weight >= 2 and second_weight == 0):
            strength = "strong"
        elif len(matched_terms) == 1 and matched_terms[0] in WEAK_OR_AMBIGUOUS_SINGLE_TERMS:
            strength = "weak"
        elif second_weight > 0:
            strength = "ambiguous"
        else:
            strength = "moderate"

    return {
        "ranked": ranked,
        "evidence": evidence_by_category,
        "tied": tied,
        "distinctCategories": distinct_categories,
        "strength": strength,
    }


def classify_text(text: str) -> dict:
    """Conservative lexical classifier returning category, heuristic score, and hazard assessment."""
    analysis = analyze_keywords(text)
    ranked = analysis["ranked"]
    tied = analysis["tied"]

    if not ranked:
        category, confidence = "General Maintenance", 0.35
    elif len(tied) > 1:
        category, confidence = "General Maintenance", 0.0
    else:
        category = ranked[0][0]
        matched_terms = analysis["evidence"][category]
        if analysis["strength"] == "weak":
            confidence = 0.45
        else:
            confidence = min(0.97, 0.55 + (len(matched_terms) * 0.10))

    details = urgency_assessment(text)
    urgency = UrgencyLevel(details["suggestedUrgency"])
    details.update(
        costRange=None,
        durationHours=None,
        currency="LKR",
        estimateStatus="unavailable",
        estimateReason="Insufficient verified historical evidence; request a provider quotation.",
        keywordCandidates=tied if len(tied) > 1 else [c for c, _ in ranked[:3]],
        keywordEvidence=analysis["evidence"],
        evidenceStrength=analysis["strength"],
        confidenceKind="heuristic_keyword_uncalibrated",
    )
    return {
        "category": category,
        "confidence": round(confidence, 4),
        "urgency": urgency,
        "details": details,
    }
