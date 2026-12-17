"""Conservative contextual signals; scores are evidence, not diagnoses."""
import re
import unicodedata


def normalize(text):
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", text)).strip()


def language(text):
    scripts = []
    if re.search(r"[\u0d80-\u0dff]", text):
        scripts.append("si")
    if re.search(r"[\u0b80-\u0bff]", text):
        scripts.append("ta")
    if scripts and re.search(r"[a-zA-Z]{3,}", text):
        return "mixed"
    return scripts[0] if len(scripts) == 1 else "mixed" if scripts else "und"


def urgency_assessment(text):
    text = normalize(text).lower()
    indicators = []
    for pattern, name in [(r"gas\s+(?:leak|smell)|smell\s+(?:of\s+)?gas", "possible gas leak"),
                          (r"\b(?:fire|flames|smoke)\b", "fire or smoke"),
                          (r"\b(?:sparks?|sparking|exposed wires?|electric shock)\b", "electrical hazard"),
                          (r"\b(?:flooding|flood|burst pipe)\b", "uncontrolled water")]:
        for match in re.finditer(pattern, text):
            prefix = text[max(0, match.start()-45):match.start()]
            suffix = text[match.end():match.end()+35]
            if re.search(r"\b(?:no|not|without|never)\b[^.!?;,]{0,30}$", prefix):
                continue
            if re.search(r"\b(?:install|test|replace|inspect)\w*\b[^.!?;]{0,30}$", prefix) and re.search(r"alarm|detector|sensor|extinguisher", suffix):
                continue
            indicators.append(name)
    indicators = sorted(set(indicators))
    urgency = "emergency" if any(i in indicators for i in ["possible gas leak", "fire or smoke"]) else "high" if indicators else "medium"
    return {"suggestedUrgency": urgency, "riskIndicators": indicators,
            "urgencyReason": "Description mentions possible hazards; professional assessment is needed." if indicators else "No explicit active hazard identified; urgency remains uncertain.",
            "safetyTips": ["Keep away from the affected area if unsafe and contact an appropriate professional."] if indicators else []}


def clarification(text, candidates):
    if "water heater" in text.lower():
        return {"question": "Is the problem with electrical power, water supply, or are you unsure?",
                "options": ["Electrical power", "Water supply", "Unsure"]}
    return {"question": "What needs attention, and what problem are you observing?",
            "options": list(candidates[:3]) + ["Unsure"]}
