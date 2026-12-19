import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const BENCH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPO = path.resolve(BENCH, '..');
export const SUITES = ['design', 'animate'];

export function args(argv = process.argv.slice(2)) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2);
    const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    out[k] = v;
  }
  return out;
}

// Minimal YAML-ish frontmatter: scalars and [a, b] lists.
export function parseBrief(file) {
  const src = fs.readFileSync(file, 'utf8');
  const m = src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`no frontmatter: ${file}`);
  const meta = {};
  for (const line of m[1].split('\n')) {
    const mm = line.match(/^(\w+):\s*(.*)$/);
    if (!mm) continue;
    let v = mm[2].trim();
    if (v.startsWith('[')) v = v.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean).map((s) => (/^\d+$/.test(s) ? +s : s));
    else if (/^\d+$/.test(v)) v = +v;
    meta[mm[1]] = v;
  }
  return { ...meta, body: m[2].trim(), file };
}

export function briefs(suite, only) {
  const dir = path.join(BENCH, 'briefs', suite);
  const list = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort().map((f) => parseBrief(path.join(dir, f)));
  if (!only) return list;
  const ids = String(only).split(',');
  return list.filter((b) => ids.some((id) => b.id === id || b.id.startsWith(id + '-')));
}

export function hashDir(dir) {
  const h = crypto.createHash('sha256');
  const walk = (d) => {
    for (const f of fs.readdirSync(d).sort()) {
      const p = path.join(d, f);
      if (fs.statSync(p).isDirectory()) walk(p);
      else h.update(path.relative(dir, p)).update(fs.readFileSync(p));
    }
  };
  walk(dir);
  return h.digest('hex').slice(0, 7);
}

// Resolve a skill at a git ref (or the working tree) into a directory. Returns { variant, dir }.
export function exportSkill(skill, ref, tmpRoot) {
  if (ref === 'working') {
    const dir = path.join(REPO, 'skills', skill);
    if (!fs.existsSync(dir)) throw new Error(`no skill ${skill} in working tree`);
    return { variant: `${skill}@wt-${hashDir(dir)}`, dir, sha: null };
  }
  const sha = execFileSync('git', ['rev-parse', '--short=7', ref], { cwd: REPO }).toString().trim();
  const out = path.join(tmpRoot, `export-${skill}-${sha}`);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const tar = execFileSync('git', ['archive', sha, `skills/${skill}`], { cwd: REPO, maxBuffer: 1 << 28 });
  execFileSync('tar', ['-x', '-C', out], { input: tar });
  return { variant: `${skill}@${sha}`, dir: path.join(out, 'skills', skill), sha };
}

export const runDir = (suite, variant, brief, n) =>
  path.join(BENCH, 'runs', suite, variant.replace('@', '__'), brief, String(n));

export function variantsOf(suite) {
  const d = path.join(BENCH, 'runs', suite);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => fs.existsSync(path.join(d, f, 'variant.json')))
    .map((f) => JSON.parse(fs.readFileSync(path.join(d, f, 'variant.json'), 'utf8')));
}

export function samplesOf(suite, variant) {
  const root = path.join(BENCH, 'runs', suite, variant.replace('@', '__'));
  const out = [];
  if (!fs.existsSync(root)) return out;
  for (const b of fs.readdirSync(root).sort()) {
    const bd = path.join(root, b);
    if (!fs.statSync(bd).isDirectory()) continue;
    for (const n of fs.readdirSync(bd).sort()) {
      const dir = path.join(bd, n);
      if (fs.existsSync(path.join(dir, 'meta.json'))) out.push({ brief: b, n: +n, dir });
    }
  }
  return out;
}

export async function pool(items, size, fn) {
  let i = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
}
