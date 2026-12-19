#!/usr/bin/env node
// Terminal report: automatic checks per variant, plus vote totals from bench/votes.json
// (votes are pulled from the voting page's store into that file).
//   node bench/report.mjs [--suite design|animate|all]
import fs from 'node:fs';
import path from 'node:path';
import { BENCH, SUITES, args, variantsOf, samplesOf } from './lib/common.mjs';

const a = args();
const suites = !a.suite || a.suite === 'all' ? SUITES : [a.suite];

for (const suite of suites) {
  console.log(`\n== ${suite} ==`);
  for (const { variant } of variantsOf(suite)) {
    const s = samplesOf(suite, variant);
    let fail = 0, warn = 0, pass = 0, cost = 0, notOpened = 0, unrendered = 0;
    const failing = {};
    for (const x of s) {
      const meta = JSON.parse(fs.readFileSync(path.join(x.dir, 'meta.json'), 'utf8'));
      cost += meta.costUsd || 0;
      if (!meta.skillUsed) notOpened++;
      const cf = path.join(x.dir, 'checks.json');
      if (!fs.existsSync(cf)) { unrendered++; continue; }
      const c = JSON.parse(fs.readFileSync(cf, 'utf8'));
      pass += c.score.pass; fail += c.score.fail; warn += c.score.warn;
      for (const ch of c.checks) if (!ch.ok) { const k = ch.id.split(':')[0]; failing[k] = (failing[k] || 0) + 1; }
    }
    console.log(`${variant.padEnd(28)} samples=${s.length} pass=${pass} fail=${fail} warn=${warn} cost=$${cost.toFixed(2)}${notOpened ? ` skill-not-opened=${notOpened}` : ''}${unrendered ? ` unrendered=${unrendered}` : ''}`);
    const top = Object.entries(failing).sort((x, y) => y[1] - x[1]);
    if (top.length) console.log(`  failing: ${top.map(([k, n]) => `${k}×${n}`).join(', ')}`);
  }
}

const vf = path.join(BENCH, 'votes.json');
if (fs.existsSync(vf)) {
  const votes = JSON.parse(fs.readFileSync(vf, 'utf8'));
  const by = {};
  for (const v of votes) (by[v.cmp] ||= []).push(v);
  console.log('\n== votes ==');
  for (const [cmp, vs] of Object.entries(by)) {
    const b = vs.filter((v) => v.winner === 'b').length, A = vs.filter((v) => v.winner === 'a').length, t = vs.length - b - A;
    const rate = A + b ? b / (A + b) : null;
    console.log(`${cmp}\n  B ${b} · tie ${t} · A ${A}  → B win rate ${rate === null ? '–' : Math.round(rate * 100) + '%'}`);
  }
}
