# Hybrid AI implementation audit — 2026-12-17

Target branch: `develop`

## Phase 1 Audit Summary (Verified Against Code)
- Pipeline orchestration issues fixed: retrieval moved safely inside `try/except`, explicit `decisionState` values (`classified`, `needs_clarification`, `unsupported_service`, `out_of_scope`, `manual_selection`, `temporarily_unavailable`), category-dependent guidance generated strictly after final resolution, accurate per-mechanism attribution (`model_name`, `model_version`, `mechanism`, `layers_attempted`), independent hazard detection across all outcomes, multi-service clause detection, and Groq `unclear`/`new_service` respect without keyword overrides.
- Taxonomy mapping fixed across seeded DB names (`Electrician`, `AC Repair`, `Masonry`) and model/keyword/retrieval canonical keys (`Electrical`, `HVAC`/`ac_refrigeration`, `Masonry Tiling`).
- Provider matching fixed: stale `ranked_rating` loop variable removed, deterministic tie-breakers added, `GET ?sort=price` no longer corrupts persisted `ProviderScore.rank_position`, stale scores cleaned up, and explainability reasons backed strictly by database facts.
- Mobile AI/matching integration fixed: all request/clarify/confirm/popular calls routed through `RequestsGateway`, `mockRequestsGateway` parity implemented, null-safe distance/response formatting, non-destructive refresh error handling, and explicit UI states for unsupported vs unclear vs out-of-scope vs temporary AI unavailability.
- PHP Admin governance consolidated in `admin/ai.php` with unified sidebar links across `admin/pages/*.php`, role verification in `requireAdminAuth()`, structured conflict resolution, unmatched-to-proposal conversion, subcategory review, and live Groq probe control.

## Checklist Status
- [x] 1. Stabilize loading, manual category handling, preserve customer urgency, and separate category-dependent info.
- [x] 2. Cache retrieval vectors, deduplicate ML evaluations, improve keyword fallback & negation, and preserve versioned thresholds.
- [x] 3. Hierarchy aliases, safe cached retrieval error handling, and multilingual Unicode/Sinhala/Tamil/Singlish support.
- [x] 4. Bounded non-repeating clarification, multi-service detection, Groq circuit breaker, and independent hazard warnings.
- [x] 5. Deterministic ranking profiles (`balanced`, `nearest`, `affordable`, `urgent`, `fastest`, `quality`, `highest_rated`), eligibility guards, and fact-backed explanations.
- [x] 6. Reviewed feedback conflict resolution, duplicate log suppression (`input_hash`), Alembic attribution migration (`m734ij56kl78`), and atomic rollback lifecycle with `ModelRegistry` sync.
- [x] 7. Consolidated PHP AI management (`admin/ai.php`) after React dashboard removal, with unified admin navigation.
- [x] 8. Expanded unit/integration/PHP HTTP test suite, deduplicated offline evaluation, and deployment config verification.

## Remaining Limitations (Honest Scope)
- Real-world customer accuracy on independent human-labelled requests is **not yet established**: `ml/data/evaluation/human_test_template.csv` remains unlabelled and no real-world production relevance judgments exist for NDCG/MRR.
- Pre-provisioned local multilingual embedding directory (`AI_EMBEDDING_MODEL_PATH`) is optional and disabled by default (`semanticAvailable: false`), falling back safely to local TF-IDF + lexical retrieval + optional Groq LLM when authorized (`AI_ALLOW_EXTERNAL=true`).
- Pending Alembic migrations (`l623hi45jk67` and `m734ij56kl78`) have not been applied to the remote Neon DB without explicit operator approval (`alembic current` is `k512gh34ij56`).
