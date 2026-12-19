#!/usr/bin/env node
// Build a blind A/B comparison for the voting page.
//   node bench/gallery.mjs --suite design --a mascots@0cf05bb --b design-mascot@wt-1234abc
// Pairs sample n of A with sample n of B for each brief both variants ran.
// Writes gallery/comparisons/<id>.json, copies media into gallery/media/, updates gallery/comparisons/index.json,
// and prints the files to publish.
import fs from 'node:fs';
import path from 'node:path';
import { BENCH, args, briefs, samplesOf } from './lib/common.mjs';

const a = args();
if (!a.suite || !a.a || !a.b) {
  console.error('usage: node bench/gallery.mjs --suite <design|animate> --a <variant> --b <variant>');
  process.exit(1);
}
const G = path.join(BENCH, 'gallery');
const id = `${a.suite}--${a.a}--vs--${a.b}`.replace(/[^\w.@+-]/g, '_');
const byBrief = Object.fromEntries(briefs(a.suite).map((b) => [b.id, b]));

const side = (variant) => {
  const map = {};
  for (const s of samplesOf(a.suite, variant)) {
    const checks = fs.existsSync(path.join(s.dir, 'checks.json')) ? JSON.parse(fs.readFileSync(path.join(s.dir, 'checks.json'), 'utf8')) : null;
    if (!checks) { console.warn(`! ${variant} ${s.brief}#${s.n} not rendered — run bench/render.mjs first`); continue; }
    const meta = JSON.parse(fs.readFileSync(path.join(s.dir, 'meta.json'), 'utf8'));
    const rel = path.join('media', a.suite, variant.replace('@', '__'), s.brief, String(s.n));
    const media = {};
    const rdir = path.join(s.dir, 'render');
    if (fs.existsSync(rdir)) {
      fs.mkdirSync(path.join(G, rel), { recursive: true });
      for (const f of fs.readdirSync(rdir)) {
        fs.copyFileSync(path.join(rdir, f), path.join(G, rel, f));
        media[f.replace(/\.\w+$/, '')] = `${rel}/${f}`;
      }
    }
    map[`${s.brief}.${s.n}`] = {
      media, checks,
      meta: { costUsd: meta.costUsd, durationMs: meta.durationMs, turns: meta.turns, skillUsed: meta.skillUsed, isError: meta.isError, files: meta.files, summary: (meta.summary || '').slice(0, 1200) },
    };
  }
  return map;
};

const A = side(a.a), B = side(a.b);
const pairs = Object.keys(A).filter((k) => B[k]).sort().map((k) => {
  const [brief, n] = k.split('.');
  const b = byBrief[brief];
  return { id: k, brief, sample: +n, text: b?.body || '', sizes: b?.sizes || [], a: A[k], b: B[k] };
});
if (!pairs.length) { console.error('no common rendered samples'); process.exit(1); }

const cmp = { id, suite: a.suite, a: a.a, b: a.b, created: new Date().toISOString(), pairs };
fs.mkdirSync(path.join(G, 'comparisons'), { recursive: true });
fs.writeFileSync(path.join(G, 'comparisons', `${id}.json`), JSON.stringify(cmp, null, 1));
const idxFile = path.join(G, 'comparisons', 'index.json');
const idx = fs.existsSync(idxFile) ? JSON.parse(fs.readFileSync(idxFile, 'utf8')) : [];
const entry = { id, suite: a.suite, a: a.a, b: a.b, pairs: pairs.length, created: cmp.created };
fs.writeFileSync(idxFile, JSON.stringify([...idx.filter((c) => c.id !== id), entry], null, 1));

const files = ['index.html', 'app.js', 'comparisons/index.json', `comparisons/${id}.json`,
  ...pairs.flatMap((p) => [...Object.values(p.a.media), ...Object.values(p.b.media)])];
console.log(`comparison ${id}: ${pairs.length} pairs`);
fs.writeFileSync(path.join(BENCH, '.publish.json'), JSON.stringify(files.map((f) => ({ as: f, path: path.join(G, f) })), null, 1));
console.log(`publish list (${files.length} files) → bench/.publish.json`);
