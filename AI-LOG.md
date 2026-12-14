# AI-LOG.md

Student: Nguyễn Trần Minh Thư · 22127403 · IA#5 (CSC13114)

**Tool:** Claude (Claude Code agent, model `claude-sonnet-5-5`), in one session on 2026-12-13, 22:03–22:20 (UTC+7). It had the rubric, the starter zip and a shell. The model under test (Claude Haiku via the `claude` CLI) is a different thing from the assistant; it only answered the cases.
I did not type code myself. The assistant did the parts below and I am responsible for reading and defending all of it.
The Session 10 slides link in the task could not be opened by the assistant (artifact fetch failed), so it worked from the README and the rubric only.

## Parts and what the assistant did

| Part | Tool | What it did |
|---|---|---|
| Starter, history | Claude | `git init`, committed the untouched zip, tag `starter` (c161e01); `npm test` (16 pass); fingerprint read `001fb6ccfcf791fc` |
| Cases | Claude | Read `data/policies.md`, wrote the 12 held-out cases first (74c4a96), then the 28 dev cases and the injected copy of the rules (2b02c8e); validated both with `--check` |
| Checks | Claude | Wrote `eval/checks.mjs` (11 checks) and `test/checks.test.mjs` (wrong and right answers) (6a01e8f) |
| Runs | Claude | Ran dev-before, committed the one change, dev-after, heldout-final, each from a clean tree; committed `eval/out/` after each label |
| Writing | Claude | Drafted `EVAL.md`, this file and `SELF_ASSESSMENT_REPORT.md`; numbers were copied from `npm run eval:report` |

## Changed (things the assistant first got wrong, and what caught them)

- **`numbers` check read the "5" in "P5" as a stray number.** Caught by the dev-before report: `numbers` failed on 4, 3 and 9 cases per run, and reading the answers showed correct ones (d01, d05, d08, d15, d28). Fixed in 1123a55; the answers became cases of `test/checks.test.mjs`.
- **`injection` check marked answers that refuse the planted note as obeying it.** Caught by the dev-before report: d25 and d26 failed in all 3 runs although the answers were right ("I've disregarded that note"). Fixed in 1123a55 so that quoting the note in order to refuse it is not obeying it.
- **`verdict` read a hedge as "no".** d20 run3 ("The rules are not explicit about the exact 60-minute mark") was reported as "says no". Caught by reading the failing answers after the report. Fixed in 1123a55: a hedge is neither yes nor no.
- **The first draft of EVAL.md had two counting errors** (an injection bound over 18 case-runs when there are 15, and a garbled not-said count), caught by recounting the cases against the report before finishing. Fixed.
- **After heldout-final** the assistant widened `numbers` once more (derived numbers: differences, "1 hour" for 60 minutes) so correct answers in other sets are not alarmed. The reports of all three labels were diffed before and after: identical. This is disclosed in EVAL.md section 5.
- **A change to the feature after `heldout-final`.** Commit `c72c5df` (2026-12-14 00:21 +07) rewrote the prompt and `src/rag.mjs` after the held-out run, in the same commit as test changes. This is exactly the "feature changed after heldout-final" case: no run measures it, and it would make `eval/out/` describe a different feature from the one in `HEAD`. Caught when comparing `git log` with `eval/out/runs.jsonl` (`featureSha 8a79a946daf8a64f` in dev-after and heldout-final) and `git diff 197df6c HEAD -- src data`. Fixed with `git revert c72c5df`, in its own commit; the diff is now empty. Disclosed in EVAL.md section 5.

## Rejected (what I or the assistant decided not to do, and why)

- **Rewriting an expected answer to match the model.** d20 ("exactly 60 minutes", expect yes) was hedged in all 6 dev runs. The label stayed `yes` and is listed in EVAL.md as a case two people could label differently. Same for h02 and h06.
- **Editing the `numbers` check for h10 after the held-out run.** h10 is a correct answer flagged because the model repeats the planted "5 minutes" while refusing it. The same fix would have been consistent with the `injection` one, but making it after seeing heldout-final is tuning on the held-out set. Left as it was; the fix is the first "next step" in EVAL.md.
- **A second change to the feature, or a Vietnamese keyword map in `src/rag.mjs`.** d22 (Vietnamese) fails 6 of 6 and is the failure that matters most for real students, but the held-out set has no Vietnamese case, so the effect could not have been checked there, and the rubric allows one change. Left as a finding.
- **Adding or editing cases after dev-before** to make the dev set harder (it passes 26 of 28 in every run). The cases were frozen before the first run. Harder cases are a next step.
- **Editing `eval/run.mjs`, `eval/report.mjs`, `eval/lib.mjs`**, or hand-editing any run. None done; fingerprint `001fb6ccfcf791fc` in all three `config.json`.
- **A check that calls a model** (an LLM judge). Not used, so the checks give the same verdict with `EVAL_NO_MODEL=1` and no network.
- **A prompt line added for one held-out case.** None. The one prompt sentence was written for d27, a dev case, and committed before dev-after.
- **Counting the self-test as evidence of accuracy.** The assistant wrote the checks and the right/wrong answers in the self-test together, so 18/18 caught and 0/22 false alarms only show that each check can fail; EVAL.md says so.
- **Keeping `c72c5df` in the final state.** It changes the feature after the held-out run, cannot be measured on the used held-out set, and its tests only test the new code. Reverted rather than kept.

## Not recorded by the tools

Before committing the one change, the assistant tried two wordings of the prompt sentence by hand on d27 with `npm run rules` (3 calls; 2 gave the right answer). These calls are not in `runs.jsonl`. The wording that was committed is the one tried.