# Hybrid AI implementation audit — 2026-12-17

Baseline: branch `dev_nayana`, commit `6178854`; remote branch matched HEAD.
Pre-existing edits to admin/login.php and backend/app/models/base.py are preserved.

## Audit

Lifecycle: request creation commits a request, invokes ClassificationService, logs
the result and queues unresolved/LLM outputs. Matching uses approved active providers.
Customer edits create a manual classification log. Existing admin APIs support
reviews, proposals and unmatched resolution; PHP has no AI pages yet.

The artifact exists locally at ml/models/service-category.joblib. Runtime loading
uses the correct repository path, but Docker does not copy artifacts. Existing
thresholds are confidence .6, margin .15, similarity .2. Similarity currently
recomputes the entire training matrix on every inference. Exceptions hide model
failure; model version is a constant. Keyword rules cover only four supported
categories. AI overwrites selected urgency and fabricates price/duration/root cause.
Exact-category mobile submission always sets manualReview=true. Retraining
automatically promotes candidates. Database already supports category parents and
provider-category associations. Dataset: 3,899 English rows, 23 service categories
plus other, 124 category/subcategory pairs; generated source labels are not
independent human evaluation evidence.

Initial selected regression suite: 30 passed. Baseline report:
ml/reports/hybrid-before (offline, existing synthetic fixtures, no external data).
No production DB or customer records were accessed. PHP is not on PATH.

## Prioritized phase checklist

- [ ] 1. Stabilize loading, manual category handling, preserve customer urgency.
- [ ] 2. Audit data, cache vectors, improve keyword fallback and evaluate thresholds.
- [ ] 3. Hierarchy and optional cached multilingual semantic retrieval.
- [ ] 4. Bounded clarification and contextual urgency.
- [ ] 5. Ranking profiles, eligibility and explanations.
- [ ] 6. Reviewed feedback, provenance and guarded model lifecycle.
- [ ] 7. Six PHP AI sections using authenticated backend APIs.
- [ ] 8. Regression comparison, deployment checks and documentation.

Completion evidence and limitations will be recorded here after validation.
