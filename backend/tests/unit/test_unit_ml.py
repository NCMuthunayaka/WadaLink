import csv
import sys
from pathlib import Path

import pytest

ML_SRC = Path(__file__).resolve().parents[3] / "ml" / "src"
if str(ML_SRC) not in sys.path:
    sys.path.insert(0, str(ML_SRC))

import evaluate as ml_evaluate  # noqa: E402
import preprocess as ml_preprocess  # noqa: E402
import ranking_evaluation as ml_ranking_eval  # noqa: E402


def test_preprocess_quality_report_counts_duplicates_empties_and_breakdowns(tmp_path):
    csv_path = tmp_path / "sample.csv"
    with csv_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=["text", "category", "language", "source"])
        writer.writeheader()
        writer.writerows(
            [
                {"text": "Fix leaking sink", "category": "Plumbing", "language": "en", "source": "s1"},
                {"text": "  fix leaking sink  ", "category": "Plumbing", "language": "en", "source": "s2"},
                {"text": "", "category": "Electrical", "language": "en", "source": "s1"},
                {"text": "Install fan", "category": "Electrical", "language": "si", "source": "s2"},
            ]
        )

    report = ml_preprocess.quality_report(csv_path)
    assert report["rows"] == 4
    assert report["duplicate_texts"] == 1
    assert report["empty_texts"] == 1
    assert report["categories"] == {"Plumbing": 2, "Electrical": 2}
    assert report["languages"] == {"en": 3, "si": 1}
    assert report["sources"] == {"s1": 2, "s2": 2}


def test_ranking_evaluation_metrics_and_evaluate(tmp_path):
    # Perfect ranking order: relevance 3, 2, 0
    perfect = [
        {"relevance": "3", "category": "Plumbing"},
        {"relevance": "2", "category": "Electrical"},
        {"relevance": "0", "category": "HVAC"},
    ]
    m_perfect = ml_ranking_eval.metrics(perfect)
    assert m_perfect["ndcg@5"] == pytest.approx(1.0)
    assert m_perfect["ndcg@10"] == pytest.approx(1.0)
    assert m_perfect["mrr"] == pytest.approx(1.0)
    assert m_perfect["diversity@10"] == pytest.approx(1.0)

    # Empty and all-zero relevance edge cases
    assert ml_ranking_eval.metrics([]) == {"ndcg@5": 0, "ndcg@10": 0, "mrr": 0, "diversity@10": 0}
    zero_rel = [{"relevance": "0", "category": "Plumbing"}, {"relevance": "0", "category": "Plumbing"}]
    m_zero = ml_ranking_eval.metrics(zero_rel)
    assert m_zero["ndcg@5"] == 0
    assert m_zero["mrr"] == 0
    assert m_zero["diversity@10"] == pytest.approx(0.5)

    # Full CSV evaluation where weighted ranking beats price-only ranking
    judgements = tmp_path / "judgements.csv"
    with judgements.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(
            handle, fieldnames=["request_id", "provider_id", "relevance", "score", "price", "category"]
        )
        writer.writeheader()
        writer.writerows(
            [
                {"request_id": "1", "provider_id": "p1", "relevance": "3", "score": "0.95", "price": "3000", "category": "Plumbing"},
                {"request_id": "1", "provider_id": "p2", "relevance": "0", "score": "0.20", "price": "500", "category": "Plumbing"},
            ]
        )

    report = ml_ranking_eval.evaluate(judgements)
    assert report["weighted"]["ndcg@10"] == pytest.approx(1.0)
    assert report["price_only"]["ndcg@10"] < 1.0
    assert report["weighted_beats_price"] is True

    # Empty CSV raises ValueError
    empty = tmp_path / "empty.csv"
    empty.write_text("request_id,provider_id,relevance,score,price,category\n", encoding="utf-8")
    with pytest.raises(ValueError, match="empty"):
        ml_ranking_eval.evaluate(empty)


def test_ml_evaluate_leave_one_source_out_and_worst_predictions():
    data = [
        {"text": "leaking kitchen pipe water faucet", "category": "Plumbing", "source": "a"},
        {"text": "broken toilet drain pipe leak", "category": "Plumbing", "source": "b"},
        {"text": "bathroom shower tap leaking water", "category": "Plumbing", "source": "a"},
        {"text": "sink drain clogged with water backup", "category": "Plumbing", "source": "b"},
        {"text": "water heater pipe dripping overnight", "category": "Plumbing", "source": "a"},
        {"text": "tripping circuit breaker electrical socket", "category": "Electrical", "source": "a"},
        {"text": "sparking electrical outlet wire fuse", "category": "Electrical", "source": "b"},
        {"text": "ceiling light switch stopped working", "category": "Electrical", "source": "a"},
        {"text": "wiring fault in main distribution breaker", "category": "Electrical", "source": "b"},
        {"text": "power socket flickering near living room", "category": "Electrical", "source": "a"},
    ]
    loso = ml_evaluate.leave_one_source_out(data)
    assert [row["source"] for row in loso] == ["a", "b"]
    assert all(0.0 <= row["accuracy"] <= 1.0 for row in loso)

    worst = ml_evaluate.worst_predictions(data)
    assert len(worst) == 2
    confidences = [item["confidence"] for item in worst]
    assert confidences == sorted(confidences)
