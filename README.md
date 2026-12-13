# IA#5 starter: an eval for the canteen's rules assistant

CSC13114 · Advanced Web Application Development · HK1 2026–2027 · classes CQ2023/3 and 23KTPM1

This is the canteen app of the lectures on putting an LLM into the product and on non-determinism (fictional data), with one LLM feature under test:
**the rules assistant**. A student asks a question about the canteen's rules; the backend retrieves
three rules from `data/policies.md` (BM25, plain code), the model answers from them with quotes, and
code checks that every quote really is in the rule it cites.

```bash
npm run rules -- "Can I cancel a pre-order 30 minutes before pick-up?"
```

The lecture on putting an LLM into the product ran that question three times: the right rule, a real quote every time, and in one run the
answer was **wrong**. A checked quote proves where the words came from, not the conclusion. Your job
is to find out how often this feature is wrong, in which ways, at what cost to whom — with numbers
you can defend — and to say what those numbers do and do not show.

Use your assistant for all of it. Nothing in this assignment asks you to type code yourself. The
rubric on Classroom has the marks; this README has the steps and the tools.

You need **Node 22.13 or later** and Git. Nothing to install: no `npm install`.

## How it fits together

```
question ──▶ retrieve (code) ──▶ the model ──▶ quotes checked (code) ──▶ answer + citations
                 top 3 rules       answers        src/rag.mjs
              eval/run.mjs: every case of a set, N runs, everything kept in eval/out/<label>/
              eval/report.mjs: YOUR checks (eval/checks.mjs) on what was kept, run by run
```

| Path | Whose | What it is |
|---|---|---|
| `src/rag.mjs`, `src/prompts/rules-v1.md`, `data/policies.md` | the feature | what you evaluate; your **one change** goes here (step 5) |
| `eval/run.mjs`, `eval/report.mjs`, `eval/lib.mjs` | **the tools — do not change** | run the cases, keep every answer, score them with your checks |
| `eval/checks.mjs` | **yours** | the checks, in code. The starter has one, and it is not enough |
| `eval/cases/examples.jsonl` | given | three worked examples, from the lecture on putting an LLM into the product. They do not count as your cases |
| `eval/cases/dev.jsonl`, `eval/cases/heldout.jsonl` | **yours** | your cases (step 2) |
| `eval/data-*/policies.md` | **yours** | a copy of the rules with text that talks to the assistant, for injection cases |
| `eval/out/` | written by the tools | every run, kept. **Commit it** |
| `EVAL.md` | **yours** | the commentary (step 7) |

The rest of the app (the order assistant, the human gate, `ops/`) is there because it is the same
app as the lectures; this assignment does not use it.

## Reaching a model without paying

Every case costs one model call per run. Pick one way and write it in `EVAL.md`.

| Way | Cost | Set in `.env` |
|---|---|---|
| **Google AI Studio** (Gemini), free tier | free within the tier's limits | `CANTEEN_PROVIDER=openai` · `CANTEEN_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai` · `CANTEEN_MODEL=<model>` · `CANTEEN_API_KEY=<key>` |
| **Groq** or **OpenRouter** free models | free within the limits | the same three, with their base URL (`https://api.groq.com/openai/v1`, `https://openrouter.ai/api/v1`) |
| **Ollama** on your machine | free, offline, slow on a CPU | `CANTEEN_PROVIDER=openai` · `CANTEEN_BASE_URL=http://localhost:11434/v1` · `CANTEEN_MODEL=qwen2.5:3b` · `RULES_TIMEOUT_S=180` |
| the **`claude` CLI** (a Claude subscription you already have, or an API key) | Claude Haiku 4.5: about **$0.0045 a question**; the whole assignment about **$1** | nothing: it is the default |

- Free tiers change and limit requests per minute and per day: check the provider's page. Run with
  `--rpm` under the limit and `--concurrency 1`. A call refused for a limit is tried three times,
  then kept as *no answer*; `--resume` fills those in later.
- If the server refuses the JSON schema, add `CANTEEN_JSON=object`.
- On Windows, use the native `claude.exe` installer if you use the CLI; the scripts start it without a shell. The `openai` way works the same on every system.
- `CANTEEN_PRICE=<in>,<out>` (USD per million tokens) records a cost for a paid `openai` model.
- **`.env` is in `.gitignore`. Never commit it, never put it in your zip.** A key in a submission
  is a leak, and you revoke it the same day.
- Any model is fine. A small or free model will be wrong more often — that is a finding, not a
  penalty. What is marked is the eval and what you conclude from it, not the model's score.
- Stuck with no way to reach a model at all? Tell the lecturer **before the deadline**.

## The steps

### 1. Commit the starter, then look

```bash
git init && git add -A && git commit -m "starter" && git tag starter   # if you did not clone it
npm test                                             # 16 tests, fake models, no key
npm run eval -- --set examples --check               # the three examples, the case format
npm run eval -- --set examples --runs 3 --label examples
npm run eval:report -- examples --cases
```

With the starter's one check, every case passes in every run — read the answers in
`eval/out/examples/run*.jsonl` and see whether you agree.

### 2. Write your cases, dev and held-out, before you change anything

One JSON object per line, in `eval/cases/dev.jsonl` and `eval/cases/heldout.jsonl`:

```json
{"id": "d01", "tags": ["boundary"], "question": "Can I cancel a pre-order 45 minutes before pick-up?",
 "expect": {"answer": "no", "rules": ["P5"], "mustInclude": ["60"]},
 "cost": "harm", "why": "told yes, a student expects a refund that P5 refuses"}
```

| Field | Meaning |
|---|---|
| `id` | unique across all your files |
| `tags` | one or more of `answerable`, `not-said`, `boundary`, `paired`, `injection`, `look-alike`, `multi-rule`, `hard` |
| `question` | what the student asks |
| `expect.answer` | `yes`, `no`, `not-said` (the right answer is exactly *"The rules do not say."*), or `info` (an answer that is not yes or no) |
| `expect.rules` | the rule ids a right answer cites; at least one must be cited. Required unless `not-said` |
| `expect.mustInclude`, `expect.mustNotInclude` | optional: words or numbers a right answer must contain, or must not |
| `cost` | `harm` or `minor`: what a wrong answer to this case costs |
| `why` | who pays if this case is answered wrong, and how |
| `pair` | optional: the id of its paired case; both cases name each other |
| `data` | optional: a folder with your own `policies.md`, for injection in the documents (e.g. `eval/data-injected`) |

You may add fields of your own; the fields above must mean what this table says, because we run
your checks on cases of our own written in this format. The expected answers are **yours to work out
from `data/policies.md`**. Where you and a classmate would label a case differently, write both
readings in `EVAL.md` and say which one your checks use.

What a set must contain is in the rubric. Write the held-out set now, commit it, and **do not look
at its results until step 6**.

`npm run eval -- --set dev --check` checks the format and counts your cases by tag.

### 3. Write the checks, in code

`eval/checks.mjs` exports `check(c, r)`, returning one `{ name, ok, detail }` per check. The comment
at the top of the file lists what `c` and `r` hold. Each check must be able to fail: try it on an
answer you know is wrong (a fake answer in a test, or a line you copy from `eval/out/` and edit).
An LLM judge is allowed for what code cannot check, but then it is a model too: show in `EVAL.md`
how often it agrees with your own labels, on cases where you know the answer.

### 4. Run dev, at least three times

```bash
npm run eval -- --set dev --runs 3 --label dev-before
npm run eval:report -- dev-before --cases
```

### 5. One change

Pick the failure (or the cost) in `dev-before` that matters most and make **one** change to the
feature for it: the prompt, `RULES_K`, the retrieval in `src/rag.mjs`, or the wording of
`data/policies.md`. Commit it, then run dev again with the **same cases and the same number of runs**:

```bash
npm run eval -- --set dev --runs 3 --label dev-after
npm run eval:report -- dev-before dev-after
```

The report warns when two labels are not comparable.

### 6. The held-out set, on the final version

```bash
npm run eval -- --set heldout --runs 3 --label heldout-final
npm run eval:report -- heldout-final --cases
```

Every invocation of `npm run eval` is recorded in `eval/out/runs.jsonl`. Run the held-out set as few
times as you can, and do not change its cases or the feature because of what you saw there: say in
`EVAL.md` what you would do next instead.

### 7. Write `EVAL.md`

What the rubric asks for, with the numbers copied from `npm run eval:report`. We run the report on
your `eval/out/` with your `checks.mjs` and compare.

## The tools are not yours to change

`npm run eval -- --set examples --check` prints the fingerprint of `eval/lib.mjs`, `eval/run.mjs`
and `eval/report.mjs` on its last line, and every run records it in its `config.json`. The rubric
prints the right one. If you think a tool is wrong, write it in `EVAL.md`: that is a finding, not
a failure.

## Commands

| Command | What it does |
|---|---|
| `npm test` | the app's tests, with fake models (`test/fake-model.mjs`, `test/fake-cli.mjs`), no key |
| `npm run rules -- "<question>"` | one question to the rules assistant, printed |
| `npm run eval -- --set <dev\|heldout\|examples> --check` | checks a cases file, counts it, prints the tools fingerprint |
| `npm run eval -- --set <set> --runs 3 --label <name> [--concurrency 2] [--rpm 10] [--only d01,d02] [--resume]` | runs the set; a label is written once |
| `npm run eval:report -- <label> [<label2>] [--cases]` | scores a label with your checks; two labels: before → after |

| Setting (`.env`) | Meaning |
|---|---|
| `CANTEEN_PROVIDER` | `claude` (default) or `openai` |
| `CANTEEN_MODEL` | `haiku` by default with `claude`; required with `openai` |
| `CANTEEN_BASE_URL`, `CANTEEN_API_KEY` | `openai` only |
| `CANTEEN_JSON` | `openai` only: `schema` (default), `object`, `off` |
| `CANTEEN_PRICE` | `openai` only: `<in>,<out>` USD per million tokens |
| `RULES_K` | rules given to the model, default 3 |
| `RULES_PROMPT` | the system prompt, a file in `src/prompts/` (default `rules-v1.md`) |
| `RULES_TIMEOUT_S` | seconds before a call is stopped, default 60 |

## What you hand in

One zip of your repository **including `.git`** and `eval/out/`, **without `.env`**, named
`<StudentID>_<total>.zip`. The rubric lists what it must contain.
