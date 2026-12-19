#!/usr/bin/env node
// Run a skill version against a benchmark suite.
//   node bench/run.mjs --skill mascots --ref HEAD --suite design [--samples 2] [--concurrency 4] [--model opus] [--only d01,d03] [--budget 5]
// --ref accepts any git ref, or `working` for the uncommitted working tree.
// --suite: design | animate | all. Finished samples are skipped, so re-running resumes.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { BENCH, SUITES, args, briefs, exportSkill, runDir, pool } from './lib/common.mjs';

const a = args();
if (!a.skill || !a.ref || !a.suite) {
  console.error('usage: node bench/run.mjs --skill <name> --ref <git-ref|working> --suite <design|animate|all> [--samples 2] [--concurrency 4] [--model m] [--only ids] [--budget usd]');
  process.exit(1);
}
const samples = +(a.samples || 2);
const concurrency = +(a.concurrency || 4);
const suites = a.suite === 'all' ? SUITES : [a.suite];
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mascot-bench-'));
const { variant, dir: skillDir, sha } = exportSkill(a.skill, a.ref, tmpRoot);
console.log(`variant ${variant}  (tmp ${tmpRoot})`);

const jobs = [];
for (const suite of suites) {
  const vdir = path.dirname(path.dirname(runDir(suite, variant, 'x', 0)));
  fs.mkdirSync(vdir, { recursive: true });
  const vfile = path.join(vdir, 'variant.json');
  if (!fs.existsSync(vfile)) {
    fs.writeFileSync(vfile, JSON.stringify({ variant, skill: a.skill, ref: a.ref, sha, model: a.model || 'default', created: new Date().toISOString() }, null, 2));
    // Keep the exact skill text next to its results.
    fs.cpSync(skillDir, path.join(vdir, 'skill'), { recursive: true });
  }
  const harness = fs.readFileSync(path.join(BENCH, 'harness', `${suite}.md`), 'utf8');
  for (const b of briefs(suite, a.only)) {
    for (let n = 0; n < samples; n++) {
      const out = runDir(suite, variant, b.id, n);
      const mf = path.join(out, 'meta.json');
      if (fs.existsSync(mf) && !JSON.parse(fs.readFileSync(mf, 'utf8')).isError) continue;
      fs.rmSync(out, { recursive: true, force: true });
      jobs.push({ suite, b, n, out, harness });
    }
  }
}
console.log(`${jobs.length} runs to do`);

let spent = 0;
await pool(jobs, concurrency, async ({ suite, b, n, out, harness }) => {
  const label = `${suite}/${b.id}#${n}`;
  const box = path.join(tmpRoot, `${suite}-${b.id}-${n}`);
  fs.mkdirSync(path.join(box, '.claude', 'skills'), { recursive: true });
  fs.cpSync(skillDir, path.join(box, '.claude', 'skills', a.skill), { recursive: true });
  fs.mkdirSync(path.join(box, 'out'));
  for (const f of b.fixtures || []) fs.copyFileSync(path.join(BENCH, 'fixtures', f), path.join(box, f));

  const prompt = `Use the \`${a.skill}\` skill.\n\n${b.body}\n\n${harness}`;
  const cliArgs = ['-p', prompt, '--output-format', 'stream-json', '--verbose', '--permission-mode', 'bypassPermissions',
    '--strict-mcp-config', '--no-session-persistence', '--max-budget-usd', String(a.budget || 5)];
  if (a.model) cliArgs.push('--model', a.model);

  const started = Date.now();
  console.log(`▶ ${label}`);
  const transcript = [];
  const code = await new Promise((resolve) => {
    const p = spawn('claude', cliArgs, { cwd: box, stdio: ['ignore', 'pipe', 'pipe'] });
    let buf = '';
    p.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        if (line.trim()) transcript.push(line);
      }
    });
    p.stderr.on('data', (d) => transcript.push(JSON.stringify({ type: 'stderr', text: String(d) })));
    const t = setTimeout(() => p.kill('SIGTERM'), +(a.timeout || 25 * 60) * 1000);
    p.on('close', (c) => { clearTimeout(t); resolve(c); });
  });

  const msgs = transcript.map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const result = msgs.findLast((m) => m.type === 'result') || {};
  const toolUses = msgs.filter((m) => m.type === 'assistant').flatMap((m) => m.message?.content || []).filter((c) => c.type === 'tool_use');
  const skillUsed = toolUses.some((t) => (t.name === 'Skill' && String(t.input?.skill || '').includes(a.skill)) ||
    (t.name === 'Read' && String(t.input?.file_path || '').includes(`skills/${a.skill}/`)));

  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  fs.cpSync(path.join(box, 'out'), path.join(out, 'out'), { recursive: true });
  fs.writeFileSync(path.join(out, 'transcript.jsonl'), transcript.join('\n') + '\n');
  const meta = {
    suite, brief: b.id, sample: n, exitCode: code, isError: !!result.is_error || code !== 0,
    costUsd: result.total_cost_usd ?? null, durationMs: Date.now() - started, turns: result.num_turns ?? null,
    skillUsed, summary: result.result ?? null, files: fs.readdirSync(path.join(out, 'out')),
  };
  fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify(meta, null, 2));
  spent += meta.costUsd || 0;
  console.log(`${meta.isError ? '✗' : '✓'} ${label}  ${(meta.durationMs / 1000) | 0}s  $${(meta.costUsd || 0).toFixed(2)}  files=${meta.files.join(',') || '-'}${skillUsed ? '' : '  (skill not opened!)'}`);
});
console.log(`done. spent $${spent.toFixed(2)}`);
fs.rmSync(tmpRoot, { recursive: true, force: true });
