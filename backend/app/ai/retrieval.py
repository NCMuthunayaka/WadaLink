"""Cached local retrieval and taxonomy canonicalization."""
import csv
import hashlib
import logging
import os
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
logger = logging.getLogger(__name__)

_CANONICAL_ALIASES = {
    "ac_refrigeration": "hvac",
    "ac_repair": "hvac",
    "air_conditioning": "hvac",
    "hvac": "hvac",
    "electrical": "electrical",
    "electrician": "electrical",
    "masonry": "masonry",
    "masonry_tiling": "masonry",
    "roofing": "roofing_waterproofing",
    "roofing_waterproofing": "roofing_waterproofing",
    "gardening": "gardening_landscaping",
    "gardening_landscaping": "gardening_landscaping",
    "welding": "welding_metalwork",
    "welding_metalwork": "welding_metalwork",
    "cctv": "cctv_security",
    "cctv_security": "cctv_security",
    "it_computer_repair": "it_computer_repair",
    "networking_internet": "networking_internet",
    "aluminium_glass": "aluminium_glass",
}


def canonical(value: str | None) -> str:
    key = re_sub_key(value or "")
    return _CANONICAL_ALIASES.get(key, key)


def re_sub_key(value: str) -> str:
    cleaned = " ".join(value.strip().casefold().replace("&", " ").split())
    return cleaned.replace(" ", "_").replace("-", "_")


def resolve_category_name(candidate: str | None, active_categories: list[str] | None) -> str | None:
    """Resolve a model/keyword/semantic category label to an active DB category name."""
    if not candidate:
        return None
    if not active_categories:
        return candidate
    exact_map = {cat.casefold(): cat for cat in active_categories}
    if candidate.casefold() in exact_map:
        return exact_map[candidate.casefold()]
    cand_canon = canonical(candidate)
    for cat in active_categories:
        if canonical(cat) == cand_canon:
            return cat
    return None


@lru_cache(maxsize=1)
def examples() -> list[dict]:
    path = ROOT / "ml/data/raw/data_clean.csv"
    if not path.exists():
        return []
    try:
        with path.open(encoding="utf-8-sig", newline="") as source:
            return [r for r in csv.DictReader(source) if r.get("text") and r.get("subcategory") and r.get("category") != "other"]
    except Exception as exc:
        logger.warning("Failed reading retrieval examples CSV: %s", type(exc).__name__)
        return []


class Retrieval:
    def __init__(self):
        self.rows = examples()
        self.vectorizer = None
        self.vectors = None
        self.semantic = None
        self.embeddings = None
        self.lexical_error = None
        self.semantic_error = None
        self.index_version = self._compute_version()

        if self.rows:
            try:
                from sklearn.feature_extraction.text import TfidfVectorizer
                self.vectorizer = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5))
                self.vectors = self.vectorizer.fit_transform([r["text"] for r in self.rows])
            except Exception as exc:
                self.vectorizer = None
                self.vectors = None
                self.lexical_error = type(exc).__name__
                logger.warning("Lexical retrieval unavailable: %s", self.lexical_error)

        model_path = os.getenv("AI_EMBEDDING_MODEL_PATH")
        if model_path and self.rows:
            try:
                from sentence_transformers import SentenceTransformer
                self.semantic = SentenceTransformer(
                    model_path,
                    device="cpu",
                    local_files_only=True,
                    trust_remote_code=False,
                )
                self.embeddings = self.semantic.encode(
                    [r["text"] for r in self.rows],
                    batch_size=32,
                    normalize_embeddings=True,
                    show_progress_bar=False,
                )
            except Exception as exc:
                self.semantic = None
                self.embeddings = None
                self.semantic_error = type(exc).__name__
                logger.warning("Semantic retrieval unavailable: %s", self.semantic_error)

    def _compute_version(self) -> str:
        digest = hashlib.sha256(f"rows={len(self.rows)}".encode("utf-8")).hexdigest()[:12]
        return f"ret-{digest}"

    def health(self) -> dict:
        return {
            "indexVersion": self.index_version,
            "exampleCount": len(self.rows),
            "lexicalAvailable": self.vectorizer is not None and self.vectors is not None,
            "lexicalError": self.lexical_error,
            "semanticAvailable": self.semantic is not None and self.embeddings is not None,
            "semanticError": self.semantic_error,
        }

    def lexical_candidates(self, text: str, top_k: int = 5) -> list[dict]:
        """Char n-gram lexical similarity over category examples (explicitly NOT semantic embeddings)."""
        if self.vectorizer is None or self.vectors is None or not text.strip():
            return []
        try:
            from sklearn.metrics.pairwise import cosine_similarity
            scores = cosine_similarity(self.vectorizer.transform([text]), self.vectors)[0]
            best: dict[str, float] = {}
            for row, score in zip(self.rows, scores):
                label = canonical(row["category"])
                best[label] = max(best.get(label, -1.0), float(score))
            return [
                {"category": key, "similarity": round(value, 4), "kind": "lexical_similarity"}
                for key, value in sorted(best.items(), key=lambda x: x[1], reverse=True)[:top_k]
            ]
        except Exception as exc:
            logger.warning("Lexical candidate retrieval failed: %s", type(exc).__name__)
            return []

    def candidates(self, text: str, top_k: int = 5) -> list[dict]:
        """Embedding-based semantic candidate retrieval (returns [] when embeddings are unavailable)."""
        if self.semantic is None or self.embeddings is None or not text.strip():
            return []
        try:
            query = self.semantic.encode([text], normalize_embeddings=True, show_progress_bar=False)[0]
            scores = self.embeddings @ query
            best: dict[str, float] = {}
            for row, score in zip(self.rows, scores):
                label = canonical(row["category"])
                best[label] = max(best.get(label, -1.0), float(score))
            return [
                {"category": key, "similarity": round(value, 4), "kind": "semantic_embedding_similarity"}
                for key, value in sorted(best.items(), key=lambda x: x[1], reverse=True)[:top_k]
            ]
        except Exception as exc:
            logger.warning("Semantic inference failed: %s", type(exc).__name__)
            return []

    def subcategory(self, text: str, category: str) -> dict | None:
        if self.vectorizer is None or self.vectors is None or not text.strip() or not category:
            return None
        try:
            from sklearn.metrics.pairwise import cosine_similarity
            scores = cosine_similarity(self.vectorizer.transform([text]), self.vectors)[0]
            best: dict[str, float] = {}
            target = canonical(category)
            for row, score in zip(self.rows, scores):
                if canonical(row["category"]) == target:
                    best[row["subcategory"]] = max(best.get(row["subcategory"], 0.0), float(score))
            ordered = sorted(best.items(), key=lambda x: x[1], reverse=True)
            if not ordered:
                return None
            label, score = ordered[0]
            margin = score - (ordered[1][1] if len(ordered) > 1 else 0.0)
            # Conservative exact/near-exact evidence only, not a calibrated probability.
            if score < 0.75 or margin < 0.15:
                return None
            return {
                "name": label.replace("_", " ").capitalize(),
                "confidence": round(score, 4),
                "confidenceKind": "lexical_similarity",
                "margin": round(margin, 4),
            }
        except Exception as exc:
            logger.warning("Subcategory retrieval failed: %s", type(exc).__name__)
            return None


@lru_cache(maxsize=1)
def retrieval() -> Retrieval:
    return Retrieval()


def invalidate_retrieval_cache() -> None:
    examples.cache_clear()
    retrieval.cache_clear()
