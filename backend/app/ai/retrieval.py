"""Cached local retrieval. Semantic models are explicitly provisioned, never downloaded in requests."""
import csv
import logging
import os
from pathlib import Path
from functools import lru_cache

ROOT = Path(__file__).resolve().parents[3]


def canonical(value):
    key = value.strip().casefold().replace(" ", "_")
    return "hvac" if key in {"ac_refrigeration", "hvac"} else key


@lru_cache(maxsize=1)
def examples():
    path = ROOT / "ml/data/raw/data_clean.csv"
    if not path.exists():
        return []
    with path.open(encoding="utf-8-sig", newline="") as source:
        return [r for r in csv.DictReader(source) if r.get("text") and r.get("subcategory") and r.get("category") != "other"]


class Retrieval:
    def __init__(self):
        self.rows = examples()
        self.vectorizer = self.vectors = self.semantic = self.embeddings = None
        self.semantic_error = None
        if self.rows:
            try:
                from sklearn.feature_extraction.text import TfidfVectorizer
                self.vectorizer = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5))
                self.vectors = self.vectorizer.fit_transform([r['text'] for r in self.rows])
            except ImportError:
                pass
        model_path = os.getenv("AI_EMBEDDING_MODEL_PATH")
        if model_path and self.rows:
            try:
                from sentence_transformers import SentenceTransformer
                self.semantic = SentenceTransformer(model_path, device="cpu", local_files_only=True, trust_remote_code=False)
                self.embeddings = self.semantic.encode([r['text'] for r in self.rows], batch_size=32, normalize_embeddings=True, show_progress_bar=False)
            except Exception as exc:
                self.semantic = None
                self.semantic_error = type(exc).__name__
                logging.getLogger(__name__).warning("Semantic retrieval unavailable: %s", self.semantic_error)

    def candidates(self, text, top_k=5):
        if self.semantic is None:
            return []
        try:
            query = self.semantic.encode([text], normalize_embeddings=True, show_progress_bar=False)[0]
            scores = self.embeddings @ query
            best = {}
            for row, score in zip(self.rows, scores):
                label = canonical(row['category'])
                best[label] = max(best.get(label, -1), float(score))
            return [{"category": key, "similarity": round(value, 4)} for key, value in sorted(best.items(), key=lambda x: x[1], reverse=True)[:top_k]]
        except Exception:
            logging.getLogger(__name__).warning("Semantic inference failed")
            return []

    def subcategory(self, text, category):
        if self.vectorizer is None:
            return None
        from sklearn.metrics.pairwise import cosine_similarity
        scores = cosine_similarity(self.vectorizer.transform([text]), self.vectors)[0]
        best = {}
        for row, score in zip(self.rows, scores):
            if canonical(row['category']) == canonical(category):
                best[row['subcategory']] = max(best.get(row['subcategory'], 0), float(score))
        ordered = sorted(best.items(), key=lambda x: x[1], reverse=True)
        if not ordered:
            return None
        label, score = ordered[0]
        margin = score - (ordered[1][1] if len(ordered) > 1 else 0)
        # Conservative exact/near-exact evidence only, not a calibrated probability.
        if score < .75 or margin < .15:
            return None
        return {"name": label.replace('_', ' ').capitalize(), "confidence": round(score, 4), "confidenceKind": "lexical_similarity", "margin": round(margin, 4)}


@lru_cache(maxsize=1)
def retrieval():
    return Retrieval()
