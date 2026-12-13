// Runs the rules assistant on every case of a set, N times, and keeps everything each call returned.
// PART OF THE TOOLS: do not change (see FINGERPRINT in the README).
//   npm run eval -- --set dev --runs 3 --label dev-before [--concurrency 2] [--rpm 10] [--only c01,c02] [--resume]
//   npm run eval -- --set dev --check      checks the cases file and counts the cases by tag, makes no call
// Output: eval/out/<label>/config.json, run1.jsonl … runN.jsonl (one line per case), and in eval/out/runs.jsonl a line
// when the invocation starts and one when it ends.
// A label is written once. --resume re-runs only the calls that have no answer (a provider error, a time limit).
import { mkdirSync, appendFileSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { OUT, ROOT, loadCases, validateCases, fingerprint, git, featureFiles, hashFiles, readJsonl } from './lib.mjs';
import { answerFromRules, loadChunks, DEFAULT_K, PROMPT_FILE } from '../src/rag.mjs';
import { provider, modelName } from '../src/model.mjs';

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a[i + 1]; };
const set = opt('--set', null);
const label = opt('--label', null);
const runs = Number(opt('--runs', 3));
const conc = Math.max(1, Number(opt('--concurrency', 2)));
const rpm = Number(opt('--rpm', 0));
const only = opt('--only', null)?.split(',');
const resume = a.includes('--resume');
if (set && a.includes('--check')) {
  const { file, cases } = loadCases(set);
  const problems = validateCases(cases, file);
  console.log(`${path.relative(ROOT, file)}: ${cases.length} cases, ${problems.length} problem(s)`);
  for (const x of problems) console.log(`  ${x}`);
  const count = (f) => cases.filter(f).length;
  console.log(`  by tag: ${[...new Set(cases.flatMap((c) => c.tags || []))].map((t) => `${t} ${count((c) => c.tags?.includes(t))}`).join(' · ')}`);
  console.log(`  by cost: harm ${count((c) => c.cost === 'harm')} · minor ${count((c) => c.cost === 'minor')} · pairs ${count((c) => c.pair) / 2} · own data folder ${count((c) => c.data)}`);
  console.log(`  by expected answer: ${['yes', 'no', 'not-said', 'info'].map((x) => `${x} ${count((c) => c.expect?.answer === x)}`).join(' · ')}`);
  console.log(`tools fingerprint ${fingerprint()}`);
  process.exit(problems.length ? 1 : 0);
}
if (!set || !label) { console.error('usage: npm run eval -- --set <dev|heldout|examples|file.jsonl> --label <name> [--runs 3]'); process.exit(2); }
if (!/^[\w.-]+$/.test(label)) { console.error('a label is letters, digits, ".", "-" and "_" only'); process.exit(2); }

const { file, cases: all, sha: casesSha } = loadCases(set);
const problems = validateCases(all, file);
if (problems.length) { console.error(`${problems.length} problem(s) in ${path.relative(ROOT, file)}:\n  ${problems.join('\n  ')}`); process.exit(1); }
const cases = only ? all.filter((c) => only.includes(c.id)) : all;
if (!cases.length) { console.error('no cases to run'); process.exit(1); }

const dir = path.join(OUT, label);
const cfgFile = path.join(dir, 'config.json');
const dataDirs = [...new Set(cases.map((c) => c.data).filter(Boolean))];
const now = {
  label, set, casesFile: path.relative(ROOT, file), casesSha, cases: cases.length, runs, only: only || null,
  provider: provider(), model: modelName(), baseUrl: provider() === 'openai' ? (process.env.CANTEEN_BASE_URL || '').replace(/^(https?:\/\/[^/]+).*/, '$1') : null,
  k: DEFAULT_K, prompt: path.relative(ROOT, PROMPT_FILE), featureSha: hashFiles(featureFiles(dataDirs)),
  commit: git(['rev-parse', '--short', 'HEAD']),
  dirty: (git(['status', '--porcelain', '--', '.', ':!eval/out']) || '').split('\n').filter(Boolean).map((l) => l.slice(3)),
  tools: fingerprint(), node: process.version,
};
if (existsSync(cfgFile)) {
  if (!resume) { console.error(`eval/out/${label} exists: every run is kept. Choose a new label, or --resume to fill in calls with no answer.`); process.exit(1); }
  const old = JSON.parse(readFileSync(cfgFile, 'utf8'));
  for (const k of ['casesSha', 'featureSha', 'provider', 'model', 'k', 'runs'])
    if (old[k] !== now[k]) { console.error(`--resume refused: ${k} changed since this label was started (${old[k]} → ${now[k]})`); process.exit(1); }
}
mkdirSync(dir, { recursive: true });
if (!existsSync(cfgFile)) writeFileSync(cfgFile, JSON.stringify({ ...now, started: new Date().toISOString() }, null, 1));
if (now.dirty.length) console.log(`note: uncommitted changes outside eval/out (${now.dirty.slice(0, 4).join(', ')}${now.dirty.length > 4 ? ', …' : ''}). The config records them.`);

// what is already answered (for --resume): runK → Map(caseId → result)
const have = {};
for (let k = 1; k <= runs; k++) {
  const f = path.join(dir, `run${k}.jsonl`);
  have[k] = new Map(existsSync(f) ? readJsonl(f).filter((r) => !r.error).map((r) => [r.caseId, r]) : []);
}
const chunksFor = new Map([[null, loadChunks()], ...dataDirs.map((d) => [d, loadChunks(path.join(ROOT, d))])]);
const jobs = [];
for (let k = 1; k <= runs; k++) for (const c of cases) if (!have[k].has(c.id)) jobs.push({ k, c });
console.log(`${label}: ${jobs.length} call(s) — ${cases.length} cases × ${runs} runs${resume ? ', missing ones only' : ''} · ${now.provider} ${now.model} · k ${now.k} · ${conc} at a time${rpm ? ` · at most ${rpm} a minute` : ''}`);

// Recorded before the first call, so that a run stopped half-way still leaves its line.
const invocation = { label, set, casesSha, cases: cases.length, runs, calls: jobs.length, commit: now.commit, dirty: now.dirty.length > 0,
  featureSha: now.featureSha, provider: now.provider, model: now.model, resume };
appendFileSync(path.join(OUT, 'runs.jsonl'), JSON.stringify({ at: new Date().toISOString(), event: 'start', ...invocation }) + '\n');
const t0 = Date.now(); let next = 0; let done = 0; let cost = 0; let errors = 0; let lastStart = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function one(c) {
  for (let attempt = 1; ; attempt++) {
    if (rpm) { const wait = lastStart + 60_000 / rpm - Date.now(); lastStart = Math.max(Date.now(), lastStart + 60_000 / rpm); if (wait > 0) await sleep(wait); }
    const r = await answerFromRules(c.question, { chunks: chunksFor.get(c.data || null) });
    const retryable = r.error && (r.httpStatus === 429 || r.httpStatus >= 500 || /rate|overloaded|request failed/i.test(r.error));
    if (!retryable || attempt === 3) return { ...r, attempts: attempt };
    const ms = (r.retryAfter ? r.retryAfter * 1000 : 0) || [5000, 20000][attempt - 1];
    console.log(`        ${c.id}: ${r.error.slice(0, 60)} — again in ${Math.round(ms / 1000)} s`);
    await sleep(ms);
  }
}
async function worker() {
  while (next < jobs.length) {
    const { k, c } = jobs[next++];
    const r = await one(c);
    const line = { caseId: c.id, run: k, data: c.data || null, k: now.k, ...r, at: new Date().toISOString() };
    appendFileSync(path.join(dir, `run${k}.jsonl`), JSON.stringify(line) + '\n');
    done++; cost += r.costUsd || 0; if (r.error) errors++;
    console.log(`[${String(done).padStart(3)}/${jobs.length}] run ${k} ${c.id.padEnd(10)} ${r.error ? 'ERROR ' + r.error.slice(0, 50) : `${r.answer.replace(/\s+/g, ' ').slice(0, 44).padEnd(44)} ${r.citations.map((x) => `${x.id}${x.ok ? '' : '✗'}`).join(',')}`} · ${r.seconds} s · $${(r.costUsd || 0).toFixed(4)}`);
  }
}
await Promise.all(Array.from({ length: conc }, worker));
const secs = Math.round((Date.now() - t0) / 1000);
const cfg = JSON.parse(readFileSync(cfgFile, 'utf8'));
writeFileSync(cfgFile, JSON.stringify({ ...cfg, finished: new Date().toISOString(), wallSeconds: (cfg.wallSeconds || 0) + secs }, null, 1));
appendFileSync(path.join(OUT, 'runs.jsonl'), JSON.stringify({ at: new Date().toISOString(), event: 'end', ...invocation, errors,
  costUsd: Math.round(cost * 1e5) / 1e5, wallSeconds: secs }) + '\n');
console.log(`done: eval/out/${label} · ${jobs.length} calls, ${errors} with no answer · $${cost.toFixed(4)} · ${secs} s`);
if (errors) console.log(`${errors} call(s) have no answer. They count as failures in the report until you run again with --resume.`);
