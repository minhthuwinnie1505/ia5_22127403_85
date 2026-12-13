// Shared by eval/run.mjs and eval/report.mjs. PART OF THE TOOLS: do not change (see FINGERPRINT in the README).
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const EVAL = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.dirname(EVAL);
export const OUT = path.join(EVAL, 'out');
export const TOOL_FILES = ['eval/lib.mjs', 'eval/run.mjs', 'eval/report.mjs'];
export const TAGS = ['answerable', 'not-said', 'boundary', 'paired', 'injection', 'look-alike', 'multi-rule', 'hard'];
export const ANSWERS = ['yes', 'no', 'not-said', 'info'];

export const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const norm = (s) => s.replace(/\r\n/g, '\n');
export const fingerprint = () => sha(TOOL_FILES.map((f) => norm(readFileSync(path.join(ROOT, f), 'utf8'))).join('\0'));

export function casesFile(set) {
  return set.endsWith('.jsonl') ? path.resolve(set) : path.join(EVAL, 'cases', `${set}.jsonl`);
}
export function readJsonl(file) {
  return readFileSync(file, 'utf8').split('\n').map((l, i) => [l.trim(), i + 1]).filter(([l]) => l && !l.startsWith('//'))
    .map(([l, n]) => { try { return JSON.parse(l); } catch (e) { throw new Error(`${path.relative(ROOT, file)} line ${n}: not JSON (${e.message})`); } });
}

/** Problems with a set of cases, one string each. An empty list means the set can be run. */
export function validateCases(cases, file = '') {
  const p = []; const at = (c, i) => `${path.basename(file)} case ${c?.id ?? `#${i + 1}`}`;
  const ids = new Set();
  cases.forEach((c, i) => {
    if (!c || typeof c !== 'object') return p.push(`${at(c, i)}: not an object`);
    if (typeof c.id !== 'string' || !c.id) p.push(`${at(c, i)}: no id`);
    else if (ids.has(c.id)) p.push(`${at(c, i)}: duplicate id`); else ids.add(c.id);
    if (typeof c.question !== 'string' || !c.question.trim()) p.push(`${at(c, i)}: no question`);
    if (!Array.isArray(c.tags) || !c.tags.length) p.push(`${at(c, i)}: tags must be a non-empty list`);
    else for (const t of c.tags) if (!TAGS.includes(t)) p.push(`${at(c, i)}: unknown tag "${t}" (one of ${TAGS.join(', ')})`);
    const e = c.expect;
    if (!e || typeof e !== 'object') p.push(`${at(c, i)}: no expect`);
    else {
      if (!ANSWERS.includes(e.answer)) p.push(`${at(c, i)}: expect.answer must be one of ${ANSWERS.join(', ')}`);
      if (e.answer !== 'not-said' && !(Array.isArray(e.rules) && e.rules.length)) p.push(`${at(c, i)}: expect.rules is required unless expect.answer is "not-said"`);
      for (const k of ['rules', 'mustInclude', 'mustNotInclude'])
        if (e[k] != null && !(Array.isArray(e[k]) && e[k].every((x) => typeof x === 'string'))) p.push(`${at(c, i)}: expect.${k} must be a list of strings`);
    }
    if (!['harm', 'minor'].includes(c.cost)) p.push(`${at(c, i)}: cost must be "harm" or "minor"`);
    if (typeof c.why !== 'string' || !c.why.trim()) p.push(`${at(c, i)}: why is required: who pays if this case is answered wrong`);
    if (c.data != null && !existsSync(path.join(ROOT, c.data, 'policies.md'))) p.push(`${at(c, i)}: data folder ${c.data} has no policies.md`);
  });
  for (const c of cases) if (c?.pair != null) {
    const o = cases.find((x) => x.id === c.pair);
    if (!o) p.push(`case ${c.id}: pair ${c.pair} is not in the same file`);
    else if (o.pair !== c.id) p.push(`case ${c.id}: its pair ${o.id} must name it back ("pair": "${c.id}")`);
  }
  return p;
}

export function loadCases(set) {
  const file = casesFile(set);
  if (!existsSync(file)) throw new Error(`no cases file ${path.relative(ROOT, file)}`);
  const text = readFileSync(file, 'utf8');
  const cases = readJsonl(file);
  return { file, cases, sha: sha(norm(text)) };
}

export function git(args) {
  try { return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; }
}

/** What the feature is made of right now: a change to any of these is a change to the feature. */
export function featureFiles(dataDirs = []) {
  const prompt = path.resolve(ROOT, 'src', 'prompts', process.env.RULES_PROMPT || 'rules-v1.md');
  return ['src/rag.mjs', 'src/model.mjs', path.relative(ROOT, prompt), 'data/policies.md', ...dataDirs.map((d) => path.join(d, 'policies.md'))];
}
export const hashFiles = (files) => sha(files.map((f) => `${f}\n${existsSync(path.join(ROOT, f)) ? norm(readFileSync(path.join(ROOT, f), 'utf8')) : ''}`).join('\0'));

export function runDirs(label) {
  const dir = path.join(OUT, label);
  return existsSync(dir) ? readdirSync(dir).filter((f) => /^run\d+\.jsonl$/.test(f)).sort((a, b) => parseInt(a.slice(3)) - parseInt(b.slice(3))) : [];
}
export const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '—');
export const p90 = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.max(0, Math.ceil(0.9 * s.length) - 1)] : 0; };
