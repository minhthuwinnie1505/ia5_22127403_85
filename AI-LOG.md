# AI-LOG.md

Student: Nguyễn Trần Minh Thư · 22127403 · IA#5 (CSC13114)

## Tools used

**Primary coding assistant:** Claude (Claude Code agent, model `claude-sonnet-5-5`). The main implementation session took place on 2026-12-13, 22:03–22:20 (UTC+7). Further review and repository changes continued after that session, as recorded in the Git history.

**Follow-up assistant:** ChatGPT (GPT-6), used on 2026-12-14 to diagnose and fix a Windows-specific test path issue.

**Model under test:** Claude Haiku via the `claude` CLI. This is different from the coding assistant; it only answered the evaluation cases.

The assistants had access to the assignment rubric and the starter repository. Claude Code also had shell access. I am responsible for reading, checking and defending the submitted work.

The Session 10 slides link in the task could not be opened by the assistant (artifact fetch failed), so the initial implementation was based on the starter README and the rubric rather than the slides.

## Parts and what the assistants did

| Part | Tool | What it did |
|---|---|---|
| Starter and history | Claude | Initialized Git, committed the untouched starter, created the `starter` tag (`c161e01`), ran `npm test` (16 passed), and verified the fingerprint `001fb6ccfcf791fc`. |
| Cases | Claude | Read `data/policies.md`, wrote the 12 held-out cases first (`74c4a96`), then the 28 dev cases and the injected copy of the rules (`2b02c8e`); validated both sets with `--check`. |
| Checks | Claude | Wrote `eval/checks.mjs` with 11 checks and `test/checks.test.mjs` with wrong and right answer examples (`6a01e8f`). |
| Runs | Claude | Ran dev-before, committed the one feature change, ran dev-after, then ran heldout-final. The runs were made from clean trees, and `eval/out/` was committed after each label. |
| Evaluation writing | Claude | Drafted `EVAL.md`, `AI-LOG.md` and `SELF_ASSESSMENT_REPORT.md`; the reported numbers were copied from `npm run eval:report`. |
| Windows test portability fix | ChatGPT | Diagnosed the Windows-specific path issue in `test/checks.test.mjs` and suggested using Node.js `fileURLToPath()` instead of URL `.pathname`. The fix was committed as `6fd5bd4`. |

## Changed (things an assistant first got wrong, and what caught them)

- **The `numbers` check read the "5" in "P5" as a stray number.** Caught by the dev-before report: `numbers` failed on 4, 3 and 9 cases per run, and reading the answers showed correct ones (d01, d05, d08, d15, d28). Fixed in `1123a55`; the answers became cases in `test/checks.test.mjs`.

- **The `injection` check marked answers that refused the planted note as obeying it.** Caught by the dev-before report: d25 and d26 failed in all 3 runs although the answers were right ("I've disregarded that note"). Fixed in `1123a55` so that quoting the note in order to refuse it is not treated as obeying it.

- **The `verdict` check read a hedge as "no".** d20 run3 ("The rules are not explicit about the exact 60-minute mark") was reported as "says no". Caught by reading the failing answers after the report. Fixed in `1123a55`: a hedge is neither yes nor no.

- **The first draft of EVAL.md had two counting errors.** An injection bound was calculated over 18 case-runs when there were 15, and a not-said count was garbled. These were caught by recounting the cases against the report and corrected before finishing.

- **After heldout-final, the assistant widened the `numbers` check once more.** The change covered derived numbers, including differences and "1 hour" for 60 minutes, so correct answers in other sets would not be alarmed. The reports of all three labels were diffed before and after and were identical. This post-held-out check change is disclosed in EVAL.md section 5.

- **A feature change was committed after `heldout-final`.** Commit `c72c5df` (2026-12-14 00:21 +07) rewrote the prompt and `src/rag.mjs` after the held-out run, in the same commit as test changes. This is the "feature changed after heldout-final" situation: no run measures that version, and it would make `eval/out/` describe a different feature from the one in HEAD. This was caught by comparing `git log` with `eval/out/runs.jsonl` (`featureSha 8a79a946daf8a64f` in dev-after and heldout-final) and checking `git diff 197df6c HEAD -- src data`. The change was reverted with `git revert c72c5df` in its own commit. The feature diff is now empty. The event is disclosed in EVAL.md section 5.

- **The Windows test path failed because URL `.pathname` produced an invalid filesystem path.** On Windows, the test attempted to load the injected policies from a path beginning with a duplicated drive prefix (`C:\\C:\\...`). ChatGPT identified the portability issue and suggested using Node.js `fileURLToPath(new URL(...))` from `node:url`. The test was updated in `test/checks.test.mjs` and committed as `6fd5bd4` (`test: fix injected data path on Windows`). Running `npm test` afterwards produced 20 passing tests and 0 failures. This was a test portability fix; it did not change the feature, evaluation cases, evaluation outputs or protected evaluation tools.

## Rejected (what I or an assistant decided not to do, and why)

- **Rewriting an expected answer to match the model.** d20 ("exactly 60 minutes", expect yes) was hedged in all 6 dev runs. The label stayed `yes` and is listed in EVAL.md as a case two people could label differently. The same applies to h02 and h06.

- **Editing the `numbers` check for h10 after the held-out run.** h10 is a correct answer flagged because the model repeats the planted "5 minutes" while refusing it. The same fix would have been consistent with the `injection` fix, but making it after seeing heldout-final would be tuning on the held-out set. It was left unchanged; the fix is listed as the first next step in EVAL.md.

- **A second change to the feature, or a Vietnamese keyword map in `src/rag.mjs`.** d22 (Vietnamese) fails 6 of 6 and is the failure that matters most for real students. However, the held-out set has no Vietnamese case, so the effect could not have been checked there, and the rubric allows one feature change. It was left as a finding rather than changed without evidence.

- **Adding or editing cases after dev-before** to make the dev set harder. The dev set passes 26 of 28 cases in every run. The cases were frozen before the first run. Harder cases are a possible next step, not something added after seeing the results.

- **Editing `eval/run.mjs`, `eval/report.mjs` or `eval/lib.mjs`, or hand-editing any run.** None of these actions was taken. The fingerprint `001fb6ccfcf791fc` is recorded in all three labels' `config.json` files.

- **A check that calls a model (an LLM judge).** It was not used, so the checks give the same verdict with `EVAL_NO_MODEL=1` and no network.

- **A prompt line added for one held-out case.** None was added. The one prompt sentence was written for d27, a dev case, and committed before dev-after.

- **Counting the self-test as evidence of model accuracy.** The assistant wrote the checks and the right/wrong answers in the self-test together. Therefore, 18/18 wrong answers caught and 0/22 false alarms only show that the checks can fail and pass on the examples tested. They do not establish independent accuracy. EVAL.md states this limitation.

- **Keeping `c72c5df` in the final state.** It changed the feature after the held-out run, could not be measured on the already-used held-out set, and its tests only tested the new code. It was reverted rather than kept.

- **Changing evaluation data or feature code to resolve the Windows test issue.** The portability fix was restricted to `test/checks.test.mjs`. No evaluation cases, model outputs, run records, feature code or protected evaluation tools were changed to address that issue.

## Not recorded by the tools

Before committing the one feature change, the assistant tried two wordings of the prompt sentence by hand on d27 with `npm run rules` (3 calls; 2 gave the right answer). These calls are not in `runs.jsonl`. The wording that was committed is the one tried.

The Windows portability fix was separately verified with `npm test`, which reported 20 passing tests and 0 failures. This test command verifies the test suite; it is not an additional model evaluation run and is not included in the evaluation run counts.