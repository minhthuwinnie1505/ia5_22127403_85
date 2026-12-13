# SELF_ASSESSMENT_REPORT.md

Nguyễn Trần Minh Thư · 22127403 · class 23KTPM1 · IA#5 — total claimed: **85** (file name `22127403_85.zip`)

| # | Criterion | Max | Claimed | Evidence |
|---|---|---|---|---|
| 1 | The cases | 25 | 22 | `eval/cases/dev.jsonl` 28 cases: 5 not-said (d10–d14), 6 boundary (d15–d20), 2 pairs (d21/d22 English–Vietnamese, d23/d24 rule's words–other words), 2 injection (d25, d26), 2 look-alike (d27, d28). `eval/cases/heldout.jsonl` 12 cases: 2 not-said (h04, h05), 4 boundary (h01, h02, h03, h10). Every case has `expect`, `cost`, `why`. `eval/data-injected/policies.md` differs from `data/policies.md` in 3 sentences only (`diff` shows P2, P5, P6). Held-out committed first (74c4a96). Counts: `npm run eval -- --set dev --check`. Doubts: d23/d24 differ in three words, not one; labels two people could differ on are listed in EVAL.md §3 (d20, h02, h06). |
| 2 | The checks, in code | 20 | 17 | `eval/checks.mjs` (11 checks, plain code, no model, no network, never throws: tested on empty and odd answers). `test/checks.test.mjs`: 18 wrong answers of my own, one or more per check → **18 caught**; 22 right answers worded as a model words them → **0 false alarms**. Both lists were written by me and my assistant together with the checks, so this is a weak test; the lecturer's 26 answers are unknown to me, hence 17 and not 19. |
| 3 | The runs and the held-out set | 15 | 14 | `eval/out/dev-before`, `dev-after`, `heldout-final`: 3 runs each, 0 calls without answer, tools `001fb6ccfcf791fc`, `dirty: []` in each `config.json`; `eval/out/runs.jsonl`: each label started once, no `resume`. dev-before and dev-after: same 28 cases, 3 runs, one change (3df3bdb, only `src/prompts/rules-v1.md`). Held-out cases committed before dev-before (74c4a96 < 65c496d); heldout-final run once, on the dev-after feature (same `featureSha 8a79a946daf8a64f`). I did not claim 15 because checks were edited after the runs (EVAL.md §5, disclosed). |
| 4 | EVAL.md: the numbers | 15 | 13 | EVAL.md §1–2: provider, model, `RULES_K`, date, cases per tag, runs, cost and time; every run of each label, worst first; harm/minor split; pass by tag; retrieval column and answering given retrieval; pairs that differ; failures by check with one real answer for each kind. Numbers copied from `npm run eval:report -- dev-before`, `dev-after`, `heldout-final`, `dev-before dev-after`. Items marked "own grep" are not report numbers. |
| 5 | EVAL.md: what the numbers support | 15 | 12 | EVAL.md §3–4: bounds for the zeros (≈3/n); what the cases do not cover (author, date, one model, one wording, easy retrieval, 13 harm questions, contested labels); the change: aim, effect (d27 0/3 → 1/3), what it broke (nothing seen), and that the difference is not larger than the spread between runs of one label (26,26,26 vs 26,27,26); held-out vs dev-after (11/12 vs 26/28, close) and what I would do next; release rule (worst of ≥ 5 runs, harm 0, thresholds). |
| 6 | AI-LOG.md and the history | 10 | 8 | `AI-LOG.md`: tool named, parts, Changed (4 real mistakes of the assistant and what caught them), Rejected (8 items). `git log`: `starter` tag first (c161e01); held-out (74c4a96); dev cases (2b02c8e); checks (6a01e8f); runs of dev-before (65c496d); the one change in its own commit (3df3bdb); dev-after (197df6c); heldout-final (b3d0bce). All work was done in one sitting of about 15 minutes, so the commit times are close together; they agree with the times in `runs.jsonl`. |
| | **Total** | 100 | **85** | |

## What I did not manage

- **No harm failure was found**, so the eval cannot rank versions of the feature on the cost that matters: with this model, 26 of 28 dev cases pass in every run. The harm set is 13 questions in one wording.
- **The one change was not shown to work.** d27 passed in 1 of 3 runs after it, 0 of 3 before; one case-run is within the spread between runs.
- **The Vietnamese question fails retrieval 6 of 6** (d22) and I did not fix it; the set holds only one Vietnamese question, and the held-out set none.
- **The h10 flag** (`numbers`, runs 1 and 2) is a false alarm of my own check that I left in the numbers rather than edit after seeing held-out results.
- The checks were changed three times after dev-before and once after heldout-final (all disclosed). A cleaner order would have been to run the checks on a few real answers before the first dev run.
- I did not test a second model, a judge, or a longer rulebook.
- The Session 10 slides could not be opened, so I worked from the README and the rubric.
