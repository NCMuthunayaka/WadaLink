import re

from app.models.service_request import UrgencyLevel
from app.ai.context import normalize, urgency_assessment


CATEGORY_RULES = {
    "Electrical": ["electrical", "breaker", "circuit", "wiring", "socket", "outlet", "power", "spark", "fuse", "light"],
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
HAZARDS = {"fire", "smoke", "gas", "spark", "flood", "explosion", "exposed wire", "shock"}


def classify_text(text: str) -> dict:
    normalized = normalize(text).lower()
    evidence_text = re.sub(r"\b(?:no|not|without)\s+(?:\w+\s+){0,2}(?:problem|issue|leak|repair)\b", "", normalized)
    scores = {category: sum(bool(re.search(r'\b' + re.escape(term) + (r'\b' if len(term) <= 3 else r'\w*\b'), evidence_text)) for term in terms) for category, terms in CATEGORY_RULES.items() if category != "General Maintenance"}
    category, score = max(scores.items(), key=lambda item: item[1])
    if score == 0:
        category, confidence = "General Maintenance", 0.35
    else:
        confidence = min(0.97, 0.55 + (score * 0.10))

    tied = [name for name, value in scores.items() if value == score and value > 0]
    if len(tied) > 1:
        category, confidence = "General Maintenance", 0.0
    details = urgency_assessment(text)
    urgency = UrgencyLevel(details["suggestedUrgency"])
    details.update(costRange=None, durationHours=None, currency="LKR",
                   estimateStatus="unavailable", estimateReason="Insufficient verified historical evidence; request a provider quotation.",
                   keywordCandidates=tied, confidenceKind="heuristic_evidence")
    return {"category": category, "confidence": round(confidence, 4), "urgency": urgency, "details": details}

