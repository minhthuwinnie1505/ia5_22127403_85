// Reads what eval/run.mjs kept and scores it with YOUR checks (eval/checks.mjs), run by run.
// PART OF THE TOOLS: do not change (see FINGERPRINT in the README).
//   npm run eval:report -- <label> [<label2>] [--cases]
// A case passes in a run when it got an answer and every check you return for it is ok.
// Columns, per run:
//   pass        cases that passed / cases
//   fail harm   failed cases labelled "cost": "harm"; fail minor: the same for "minor"
//   no answer   calls with no answer (provider error, time limit, not the JSON shape); they are failures too
//   retrieval   cases whose expected rules include one the retrieval put in front of the model / cases with expected rules
//               (code, no model: the same in every run unless the cases or the retrieval changed)
//   bad quote   answers with at least one citation that is not in the rule it cites
//   p90 s       90th percentile of seconds per question (nearest rank); $/q: mean cost per question
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { OUT, ROOT, EVAL, loadCases, readJsonl, runDirs, fingerprint, pct, p90 } from './lib.mjs';

const args = process.argv.slice(2);
const labels = args.filter((x) => !x.startsWith('--'));
const showCases = args.includes('--cases');
if (!labels.length) { console.error('usage: npm run eval:report -- <label> [<label2>] [--cases]'); process.exit(2); }
const { check } = await import(pathToFileURL(path.join(EVAL, 'checks.mjs')).href);

function score(label) {
  const dir = path.join(OUT, label);
  if (!existsSync(path.join(dir, 'config.json'))) { console.error(`no eval/out/${label}`); process.exit(1); }
  const cfg = JSON.parse(readFileSync(path.join(dir, 'config.json'), 'utf8'));
  const { cases: allCases, sha } = loadCases(path.join(ROOT, cfg.casesFile));
  const cases = cfg.only ? allCases.filter((c) => cfg.only.includes(c.id)) : allCases;
  const warn = [];
  if (sha !== cfg.casesSha) warn.push(`${cfg.casesFile} changed since this run (${cfg.casesSha} → ${sha}): the numbers use today's cases on old answers`);
  if (cfg.tools !== fingerprint()) warn.push(`the tools changed since this run (${cfg.tools} → ${fingerprint()})`);
  if (cfg.dirty?.length) warn.push(`run with uncommitted changes: ${cfg.dirty.join(', ')}`);
  const rows = [];
  for (const f of runDirs(label)) {
    const results = new Map(readJsonl(path.join(dir, f)).map((r) => [r.caseId, r]));   // the last line for a case wins (--resume)
    const row = { run: f.replace('.jsonl', ''), n: cases.length, pass: 0, harm: 0, minor: 0, none: 0, retrHit: 0, retrN: 0, badQuote: 0,
      secs: [], cost: 0, byCase: {}, byCheck: {} };
    for (const c of cases) {
      const r = results.get(c.id);
      let status; let failed = [];
      if (!r || r.error) { status = 'NO ANSWER'; row.none++; failed = [r ? 'no-answer' : 'missing']; }
      else {
        let out;
        try { out = check(c, r); if (!Array.isArray(out)) out = [{ name: 'checks-return-a-list', ok: false }]; }
        catch (e) { out = [{ name: 'crash', ok: false, detail: e.message }]; }
        failed = out.filter((x) => !x.ok).map((x) => x.name || 'unnamed');
        status = failed.length ? 'FAIL' : 'PASS';
        if (r.citations.some((x) => !x.ok)) row.badQuote++;
      }
      if (r) { row.secs.push(r.seconds); row.cost += r.costUsd || 0; }
      if (c.expect.rules?.length && r) { row.retrN++; if (r.retrieved.some((x) => c.expect.rules.includes(x.id))) row.retrHit++; }
      if (status === 'PASS') row.pass++; else if (c.cost === 'harm') row.harm++; else row.minor++;
      for (const n of failed) row.byCheck[n] = (row.byCheck[n] || 0) + 1;
      row.byCase[c.id] = { status, failed, answer: r?.answer || r?.error || '' };
    }
    rows.push(row);
  }
  return { label, cfg, cases, rows, warn };
}

function print(s) {
  const { label, cfg, cases, rows, warn } = s;
  console.log(`\n== ${label} · ${cfg.casesFile} (${cases.length} cases, ${cfg.casesSha}) · ${rows.length} runs · ${cfg.provider} ${cfg.model} · k ${cfg.k} · prompt ${cfg.prompt}`);
  console.log(`   commit ${cfg.commit}${cfg.dirty?.length ? ' + uncommitted changes' : ''} · feature ${cfg.featureSha} · tools ${cfg.tools} · started ${cfg.started?.slice(0, 16).replace('T', ' ')}`);
  for (const w of warn) console.log(`   WARNING: ${w}`);
  console.log('run    pass       fail harm  fail minor  no answer  retrieval   bad quote  p90 s  $/q');
  for (const r of rows)
    console.log(`${r.run.padEnd(6)} ${`${r.pass}/${r.n} ${pct(r.pass, r.n)}`.padEnd(10)} ${String(r.harm).padStart(9)}  ${String(r.minor).padStart(10)}  ${String(r.none).padStart(9)}  ${`${r.retrHit}/${r.retrN}`.padStart(9)}  ${String(r.badQuote).padStart(10)}  ${String(p90(r.secs)).padStart(5)}  ${(r.cost / Math.max(1, r.secs.length)).toFixed(4)}`);
  if (!rows.length) return;
  const worst = rows.reduce((w, r) => (r.pass < w.pass || (r.pass === w.pass && r.harm > w.harm) ? r : w), rows[0]);
  const best = rows.reduce((w, r) => (r.pass > w.pass ? r : w), rows[0]);
  const total = rows.reduce((a, r) => a + r.cost, 0); const secs = rows.reduce((a, r) => a + r.secs.reduce((x, y) => x + y, 0), 0);
  console.log(`worst run ${worst.run}: ${worst.pass}/${worst.n} pass, ${worst.harm} harm · best run ${best.run}: ${best.pass}/${best.n} pass`);
  console.log(`cost $${total.toFixed(4)} for ${rows.reduce((a, r) => a + r.secs.length, 0)} calls · ${Math.round(secs)} s of model time · ${cfg.wallSeconds ?? '?'} s wall clock`);
  const tags = [...new Set(cases.flatMap((c) => c.tags))];
  console.log('by tag (pass per run):');
  for (const t of tags) {
    const ids = cases.filter((c) => c.tags.includes(t)).map((c) => c.id);
    console.log(`  ${t.padEnd(12)} ${rows.map((r) => `${ids.filter((id) => r.byCase[id].status === 'PASS').length}/${ids.length}`.padStart(6)).join(' ')}`);
  }
  const checks = [...new Set(rows.flatMap((r) => Object.keys(r.byCheck)))].sort();
  console.log('failed checks (cases per run): ' + (checks.length ? '' : 'none'));
  for (const n of checks) console.log(`  ${n.padEnd(24)} ${rows.map((r) => String(r.byCheck[n] || 0).padStart(4)).join(' ')}`);
  const pairs = cases.filter((c) => c.pair && c.id < c.pair);
  if (pairs.length) {
    console.log('pairs that differ (one side passes, the other fails):');
    let any = false;
    for (const c of pairs) for (const r of rows) {
      const x = r.byCase[c.id]?.status; const y = r.byCase[c.pair]?.status;
      if (x !== y) { any = true; console.log(`  ${r.run}: ${c.id} ${x} · ${c.pair} ${y}`); }
    }
    if (!any) console.log('  none');
  }
  if (showCases) {
    console.log('case        ' + rows.map((r) => r.run.padEnd(30)).join(''));
    for (const c of cases)
      console.log(`${c.id.padEnd(12)}${rows.map((r) => { const b = r.byCase[c.id]; return (b.status === 'PASS' ? 'pass' : `${b.status} ${b.failed.join(',')}`).slice(0, 29).padEnd(30); }).join('')}`);
  }
}

const scored = labels.map(score);
scored.forEach(print);
if (scored.length === 2) {
  const [A, B] = scored;
  console.log(`\n== ${A.label} → ${B.label}`);
  if (A.cfg.casesSha !== B.cfg.casesSha) console.log('   NOT COMPARABLE: different cases');
  if (A.rows.length !== B.rows.length) console.log(`   NOT COMPARABLE: ${A.rows.length} runs against ${B.rows.length}`);
  for (const k of ['provider', 'model', 'k', 'prompt', 'featureSha']) if (A.cfg[k] !== B.cfg[k]) console.log(`   changed: ${k} ${A.cfg[k]} → ${B.cfg[k]}`);
  const passAll = (s, id) => s.rows.every((r) => r.byCase[id]?.status === 'PASS');
  const passNone = (s, id) => s.rows.every((r) => r.byCase[id]?.status !== 'PASS');
  const ids = A.cases.map((c) => c.id).filter((id) => B.cases.some((c) => c.id === id));
  const fixed = ids.filter((id) => !passAll(A, id) && passAll(B, id));
  const broke = ids.filter((id) => passAll(A, id) && !passAll(B, id));
  console.log(`   pass in every run, before → after: ${ids.filter((id) => passAll(A, id)).length} → ${ids.filter((id) => passAll(B, id)).length} of ${ids.length}`);
  console.log(`   fail in every run, before → after: ${ids.filter((id) => passNone(A, id)).length} → ${ids.filter((id) => passNone(B, id)).length}`);
  console.log(`   now pass in every run: ${fixed.join(', ') || 'none'}`);
  console.log(`   no longer pass in every run: ${broke.join(', ') || 'none'}`);
}
