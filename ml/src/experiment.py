"""Reproducible dataset audit and candidate experiment; never replaces active artifacts."""
import argparse
import csv
import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path
import joblib
import sklearn
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, confusion_matrix

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'ml/data/raw/data_clean.csv'


def experiment(output, approved=None):
    output = Path(output)
    output.mkdir(parents=True, exist_ok=False)
    with DATA.open(encoding='utf-8-sig', newline='') as handle:
        raw = list(csv.DictReader(handle))
    groups = defaultdict(list)
    missing = 0
    for row in raw:
        if not all(row.get(key, '').strip() for key in ['text', 'category', 'subcategory']):
            missing += 1
            continue
        groups[' '.join(row['text'].casefold().split())].append(row)
    conflicts = [key for key, values in groups.items() if len({(r['category'], r['subcategory']) for r in values}) > 1]
    rows = [values[0] for key, values in groups.items() if key not in conflicts]
    audit = {'rows': len(raw), 'missing': missing, 'duplicateRows': sum(len(v)-1 for v in groups.values()),
             'conflictingTextHashes': [hashlib.sha256(k.encode()).hexdigest() for k in conflicts],
             'categoryCounts': dict(Counter(r['category'] for r in rows)), 'languageCounts': dict(Counter(r['language'] for r in rows)),
             'sourceCounts': dict(Counter(r['source'] for r in rows)), 'cleanRows': len(rows),
             'datasetSha256': hashlib.sha256(DATA.read_bytes()).hexdigest()}
    (output / 'audit.json').write_text(json.dumps(audit, indent=2), encoding='utf-8')
    train, holdout = train_test_split(rows, test_size=.30, stratify=[r['category'] for r in rows], random_state=42)
    validation, test = train_test_split(holdout, test_size=.5, stratify=[r['category'] for r in holdout], random_state=43)
    reviewed_validation = []
    reviewed_training = []
    if approved:
        with Path(approved).open(encoding='utf-8-sig', newline='') as handle:
            feedback = list(csv.DictReader(handle))
        known = set(groups)
        unique = {}
        for row in feedback:
            if row.get('status') != 'approved' or not row.get('text') or row.get('category') not in audit['categoryCounts']:
                continue
            key = ' '.join(row['text'].casefold().split())
            if key in known:
                continue
            if key in unique and unique[key]['category'] != row['category']:
                raise ValueError('Approved feedback has conflicting labels')
            unique[key] = dict(row, source='admin_reviewed', language=row.get('language', 'und'), subcategory=row.get('subcategory', ''))
        # Reserve reviewed records deterministically before training. No held-out
        # feedback is ever used for tuning or hierarchy training.
        for key, row in sorted(unique.items()):
            (reviewed_validation if int(hashlib.sha256(key.encode()).hexdigest(), 16) % 3 == 0 else reviewed_training).append(row)
        train += reviewed_training
    def fit(c):
        return Pipeline([('tfidf', TfidfVectorizer(analyzer='char_wb', ngram_range=(3, 5), sublinear_tf=True)), ('classifier', LogisticRegression(C=c, max_iter=1000, class_weight='balanced', random_state=42))]).fit([r['text'] for r in train], [r['category'] for r in train])
    def metrics(model, data):
        actual = [r['category'] for r in data]
        predicted = model.predict([r['text'] for r in data])
        return classification_report(actual, predicted, output_dict=True, zero_division=0)
    candidates = []
    best = None
    best_score = -1
    for c in [.5, 1.0, 2.0]:
        model = fit(c)
        report = metrics(model, validation)
        score = report['macro avg']['f1-score']
        candidates.append({'C': c, 'validation': report})
        if score > best_score:
            best, best_score = model, score
    texts = [r['text'] for r in train]
    artifact = output / 'candidate.joblib'
    joblib.dump({'model': best, 'vectorizer': best.named_steps['tfidf'], 'examples': texts, 'sklearnVersion': sklearn.__version__}, artifact)
    # Separate hierarchical models, trained only on training partition.
    children = {}
    sub_reports = {}
    for category in sorted({r['category'] for r in train} - {'other'}):
        subset = [r for r in train if r['category'] == category and r.get('subcategory')]
        if len({r['subcategory'] for r in subset}) < 2:
            continue
        child = Pipeline([('tfidf', TfidfVectorizer(analyzer='char_wb', ngram_range=(3, 5))), ('classifier', LogisticRegression(max_iter=1000, random_state=42))]).fit([r['text'] for r in subset], [r['subcategory'] for r in subset])
        children[category] = child
        child_test = [r for r in test if r['category'] == category]
        sub_reports[category] = classification_report([r['subcategory'] for r in child_test], child.predict([r['text'] for r in child_test]), output_dict=True, zero_division=0)
    joblib.dump(children, output / 'subcategory-candidates.joblib')
    from sklearn.metrics.pairwise import cosine_similarity
    probabilities = best.predict_proba([r['text'] for r in validation])
    similarities = cosine_similarity(best.named_steps['tfidf'].transform([r['text'] for r in validation]), best.named_steps['tfidf'].transform(texts)).max(axis=1)
    gates = []
    for confidence in [.4, .5, .6, .7]:
        accepted = correct = unsupported = 0
        for row, probs, similarity in zip(validation, probabilities, similarities):
            ordered = sorted(probs, reverse=True)
            predicted = str(best.classes_[probs.argmax()])
            gate = ordered[0] >= confidence and ordered[0]-ordered[1] >= .15 and similarity >= .2 and predicted != 'other'
            accepted += int(gate)
            correct += int(gate and predicted == row['category'])
            unsupported += int(gate and row['category'] == 'other')
        gates.append({'confidence': confidence, 'margin': .15, 'similarity': .2, 'accepted': accepted, 'acceptedAccuracy': correct/accepted if accepted else None, 'unsupportedAccepted': unsupported, 'coverage': accepted/len(validation)})
    baseline = joblib.load(ROOT / 'ml/models/service-category.joblib') if (ROOT / 'ml/models/service-category.joblib').exists() else None
    result = {'evidenceType': 'internal_generated_source_holdout', 'eligible': False, 'promoted': False,
              'limitations': 'Source data is generated English. Incumbent may have trained on internal holdout. Independent validation is required before promotion. No multilingual accuracy claim.',
              'seed': [42, 43], 'splitSizes': [len(train), len(validation), len(test)], 'sklearnVersion': sklearn.__version__,
              'artifactSha256': hashlib.sha256(artifact.read_bytes()).hexdigest(), 'candidates': candidates,
              'test': metrics(best, test), 'subcategoryTest': sub_reports, 'thresholdSweep': gates,
              'incumbentInternalTestLeaky': metrics(baseline['model'], test) if baseline else None,
              'confusionLabels': list(best.classes_), 'confusionMatrix': confusion_matrix([r['category'] for r in test], best.predict([r['text'] for r in test]), labels=best.classes_).tolist()}
    result['reviewedTrainingRows'] = len(reviewed_training)
    result['reviewedValidationRows'] = len(reviewed_validation)
    if reviewed_validation and baseline:
        new_reviewed = metrics(best, reviewed_validation)
        old_reviewed = metrics(baseline['model'], reviewed_validation)
        # Incumbent overlap is checked from its artifact examples, not assumed.
        incumbent_texts = {' '.join(t.casefold().split()) for t in baseline.get('examples', [])}
        overlap = any(' '.join(r['text'].casefold().split()) in incumbent_texts for r in reviewed_validation)
        def unsupported_acceptance(model):
            unknown = [r['text'] for r in reviewed_validation if r['category'] == 'other']
            return sum(p != 'other' for p in model.predict(unknown))/len(unknown) if unknown else 1.0
        eligible = len(reviewed_validation) >= 100 and set(r['category'] for r in reviewed_validation) == set(audit['categoryCounts']) and not overlap
        eligible = eligible and new_reviewed['macro avg']['f1-score'] >= old_reviewed['macro avg']['f1-score'] and unsupported_acceptance(best) <= unsupported_acceptance(baseline['model'])
        result.update(eligible=eligible, reviewedValidation={'candidate': new_reviewed, 'incumbent': old_reviewed, 'incumbentOverlap': overlap, 'candidateUnsupportedAcceptance': unsupported_acceptance(best), 'incumbentUnsupportedAcceptance': unsupported_acceptance(baseline['model'])})
    (output / 'evaluation.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', required=True)
    parser.add_argument('--approved')
    args = parser.parse_args()
    experiment(args.output, args.approved)
