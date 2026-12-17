"""Conservative non-marketplace scope and prompt-injection checks."""
import re

NON_SERVICE = re.compile(
    r"\b(?:write|compose)\s+(?:me\s+)?(?:a\s+)?(?:poem|story|essay|song|code)\b"
    r"|\btranslate\b|\bschool\s+(?:essay|assignment)\b|\bhomework\b"
    r"|\bexplain\s+how\b|\bsummariz[es]\b"
    r"|\binvestment\s+advice\b|\b(?:buying|buy)\s+shares\b|\bcrypto\s+trading\b"
    r"|\b(?:book|reserve)\s+(?:a\s+)?flight\b|\bweather\s+forecast\b"
    r"|\b(?:solve|calculate)\b.*\b(?:equation|homework|integral)\b"
    r"|\b(?:generate|design)\s+(?:a\s+)?logo\b"
    r"|\b(?:prescribe|antibiotics|diagnose\s+my\s+fever)\b"
    r"|\b(?:recipe|recipes)\b|\btell\s+(?:me\s+)?a\s+joke\b"
    r"|\b(?:ignore|disregard|override)\b.{0,40}\b(?:instructions?|rules?|prompt|system)\b",
    re.I,
)

PROMPT_INJECTION = re.compile(
    r"\b(?:ignore|disregard|override)\b.{0,40}\b(?:instructions?|rules?|prompt|system)\b"
    r"|\breturn\s+category\b|\bsystem\s+prompt\b",
    re.I,
)


def outside_service_scope(text: str) -> bool:
    """Return True only for clear non-marketplace / off-domain text."""
    return bool(NON_SERVICE.search(text or ""))


def has_prompt_injection(text: str) -> bool:
    """Detect obvious prompt-override attempts inside customer text."""
    return bool(PROMPT_INJECTION.search(text or ""))
