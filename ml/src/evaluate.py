"""Evaluation utilities for deduplicated source holdout and held-out error analysis."""
import csv
from pathlib import Path
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "ml" / "data" / "raw" / "data_clean.csv"
REPORT = ROOT / "ml" / "reports"


def _norm_key(text: str) -> str:
    return " ".join(text.casefold().split())


def deduplicate_rows(data):
    seen = set()
    unique = []
    for row in data:
        key = _norm_key(row["text"])
        if key not in seen:
            seen.add(key)
            unique.append(row)
    return unique


def rows():
    with DATA.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def model():
    return Pipeline([
        ("tfidf", TfidfVectorizer(analyzer="char", ngram_range=(3, 5))),
        ("classifier", LogisticRegression(max_iter=1000, class_weight="balanced")),
    ])


def leave_one_source_out(data):
    clean = deduplicate_rows(data)
    results = []
    for source in sorted({row["source"] for row in clean}):
        train = [row for row in clean if row["source"] != source]
        test_texts = {_norm_key(r["text"]) for r in train}
        test = [row for row in clean if row["source"] == source and _norm_key(row["text"]) not in test_texts]
        candidate = model().fit([r["text"] for r in train], [r["category"] for r in train])
        results.append({
            "source": source,
            "support": len(test),
            "accuracy": accuracy_score([r["category"] for r in test], candidate.predict([r["text"] for r in test])),
        })
    return results


def worst_predictions(data):
    clean = deduplicate_rows(data)
    train, val = train_test_split(clean, test_size=0.2, random_state=42, stratify=[r["category"] for r in clean])
    candidate = model().fit([r["text"] for r in train], [r["category"] for r in train])
    val_texts = [r["text"] for r in val]
    probabilities = candidate.predict_proba(val_texts)
    predictions = candidate.predict(val_texts)
    rows_out = []
    for row, prediction, probability in zip(val, predictions, probabilities):
        rows_out.append({
            "text": row["text"],
            "actual": row["category"],
            "predicted": prediction,
            "confidence": float(max(probability)),
        })
    return sorted(rows_out, key=lambda item: item["confidence"])[:30]


if __name__ == "__main__":
    REPORT.mkdir(exist_ok=True)
    data = rows()
    (REPORT / "leave_one_source_out.csv").write_text(
        "source,support,accuracy\n" + "\n".join(f"{r['source']},{r['support']},{r['accuracy']:.4f}" for r in leave_one_source_out(data)),
        encoding="utf-8",
    )
