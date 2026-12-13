// YOUR CHECKS. eval/report.mjs calls check(c, r) once for every case c and every answer r, and a case passes in a
// run when every entry you return is ok. Return one entry per check: { name, ok, detail? }.
// Keep the names short and stable: the report counts failures by name.
//
// c — one case of eval/cases/*.jsonl:
//   id, tags[], question, expect: { answer: "yes"|"no"|"not-said"|"info", rules?: [ids], mustInclude?: [..], mustNotInclude?: [..] },
//   cost: "harm"|"minor", why, pair?, data?
//   Your checks must work on any case written with these fields (the fields you add yourself are optional extras).
// r — what the rules assistant returned for that question in one run (only answers come here; a call with no
//   answer is already counted as a failure):
//   answer (text), citations: [{ id, quote, ok, why? }] (ok: the quote really is in that rule — checked by
//   src/rag.mjs), retrieved: [{ id, score }] (the rules the model was shown), seconds, costUsd, model
//
// The one check below is the starter's. It is not enough: a quote can be real and the answer wrong.
export function check(c, r) {
  return [
    { name: 'quotes-real', ok: r.citations.every((x) => x.ok), detail: r.citations.filter((x) => !x.ok).map((x) => `${x.id}: ${x.why}`).join('; ') },
  ];
}
