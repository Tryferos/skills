#!/usr/bin/env node
// Render outputs and run automatic checks for every sample that lacks them.
//   node bench/render.mjs --suite design|animate|all [--variant mascots@abc1234] [--force]
// Writes <sample>/render/{sheet.png | anim.mp4, reduced.png} and <sample>/checks.json.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { BENCH, SUITES, args, briefs, variantsOf, samplesOf } from './lib/common.mjs';

const a = args();
const suites = !a.suite || a.suite === 'all' ? SUITES : [a.suite];
const browser = await chromium.launch();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-render-'));

for (const suite of suites) {
  const byId = Object.fromEntries(briefs(suite).map((b) => [b.id, b]));
  const variants = variantsOf(suite).map((v) => v.variant).filter((v) => !a.variant || v === a.variant);
  for (const variant of variants) {
    for (const s of samplesOf(suite, variant)) {
      const done = fs.existsSync(path.join(s.dir, 'checks.json'));
      if (done && !a.force) continue;
      const b = byId[s.brief];
      if (!b) continue;
      fs.mkdirSync(path.join(s.dir, 'render'), { recursive: true });
      let checks;
      try {
        checks = suite === 'design' ? await design(s.dir, b) : await animate(s.dir, b);
      } catch (e) {
        checks = [{ id: 'render', level: 'fail', ok: false, detail: String(e.message || e).slice(0, 300) }];
      }
      const score = { pass: checks.filter((c) => c.ok).length, fail: checks.filter((c) => !c.ok && c.level === 'fail').length, warn: checks.filter((c) => !c.ok && c.level === 'warn').length };
      fs.writeFileSync(path.join(s.dir, 'checks.json'), JSON.stringify({ score, checks }, null, 2));
      console.log(`${score.fail ? '✗' : '✓'} ${suite}/${variant}/${s.brief}#${s.n}  pass=${score.pass} fail=${score.fail} warn=${score.warn}`);
    }
  }
}
await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });

// ---------- design ----------

async function design(dir, b) {
  const outDir = path.join(dir, 'out');
  const svgs = fs.existsSync(outDir) ? fs.readdirSync(outDir).filter((f) => f.endsWith('.svg')).sort() : [];
  const checks = [];
  const want = b.outputs || 1;
  checks.push({ id: 'svg-count', level: 'fail', ok: svgs.length >= want, detail: `${svgs.length} svg file(s), expected ${want}` });
  const raster = fs.existsSync(outDir) ? fs.readdirSync(outDir).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)) : [];
  checks.push({ id: 'no-raster', level: 'fail', ok: raster.length === 0, detail: raster.join(', ') || 'none' });
  if (!svgs.length) return checks;

  const sources = svgs.map((f) => fs.readFileSync(path.join(outDir, f), 'utf8'));
  const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 320, height: 120 } });

  // Static analysis inside the browser (real SVG parser).
  const info = await page.evaluate((sources) => sources.map((src) => {
    const doc = new DOMParser().parseFromString(src, 'image/svg+xml');
    if (doc.querySelector('parsererror')) return { valid: false };
    const root = doc.documentElement;
    const colors = new Set();
    const norm = (v) => {
      v = (v || '').trim().toLowerCase();
      if (!v || v === 'none' || v === 'transparent' || v === 'currentcolor' || v.startsWith('url(') || v === 'inherit') return null;
      if (/^#[0-9a-f]{3}$/.test(v)) v = '#' + [...v.slice(1)].map((c) => c + c).join('');
      return v;
    };
    for (const el of doc.querySelectorAll('*')) {
      for (const at of ['fill', 'stroke', 'stop-color', 'flood-color']) { const c = norm(el.getAttribute(at)); if (c) colors.add(c); }
      const st = el.getAttribute('style') || '';
      for (const m of st.matchAll(/(?:fill|stroke|stop-color)\s*:\s*([^;]+)/g)) { const c = norm(m[1]); if (c) colors.add(c); }
    }
    for (const m of src.matchAll(/--[\w-]+\s*:\s*(#[0-9a-fA-F]{3,8}|oklch\([^)]*\)|rgb\([^)]*\)|hsl\([^)]*\))/g)) colors.add(m[1].toLowerCase());
    return {
      valid: true, viewBox: root.getAttribute('viewBox'), colors: [...colors],
      images: doc.querySelectorAll('image').length, ids: [...doc.querySelectorAll('[id]')].map((e) => e.id),
    };
  }), sources);

  info.forEach((inf, i) => {
    const f = svgs[i];
    checks.push({ id: `valid:${f}`, level: 'fail', ok: inf.valid, detail: inf.valid ? 'parses' : 'XML parse error' });
    if (!inf.valid) return;
    checks.push({ id: `viewbox:${f}`, level: 'fail', ok: !!inf.viewBox, detail: inf.viewBox || 'missing' });
    checks.push({ id: `no-embedded-image:${f}`, level: 'fail', ok: inf.images === 0, detail: `${inf.images} <image>` });
    const max = b.max_colors || (Math.min(...b.sizes) <= 64 ? 4 : 6);
    checks.push({ id: `colors:${f}`, level: 'warn', ok: inf.colors.length <= max, detail: `${inf.colors.length} colors (max ${max}): ${inf.colors.join(' ')}` });
  });

  // Edit drift: every fixture element outside the allowed ids must be unchanged.
  if (b.edit_allowed_ids && b.fixtures?.[0]) {
    const fixture = fs.readFileSync(path.join(BENCH, 'fixtures', b.fixtures[0]), 'utf8');
    const target = sources[svgs.indexOf('mascot.svg')] ?? sources[0];
    const drift = await page.evaluate(([fixture, target, allowed]) => {
      const P = (s) => new DOMParser().parseFromString(s, 'image/svg+xml');
      const A = P(fixture), B = P(target);
      const canon = (el) => {
        const c = el.cloneNode(true);
        for (const id of allowed) c.querySelector?.(`[id="${id}"]`)?.remove();
        return c.outerHTML.replace(/\s+/g, ' ').replace(/> </g, '><').trim();
      };
      const problems = [];
      for (const el of A.querySelectorAll('[id]')) {
        if (allowed.includes(el.id) || allowed.some((id) => el.closest(`[id="${id}"]`))) continue;
        const other = B.querySelector(`[id="${el.id}"]`);
        if (!other) problems.push(`#${el.id} missing`);
        else if (canon(el) !== canon(other)) problems.push(`#${el.id} changed`);
      }
      const extra = [...B.documentElement.children].filter((c) => !c.id || !A.querySelector(`[id="${c.id}"]`)).map((c) => c.tagName + (c.id ? '#' + c.id : ''));
      if (extra.length) problems.push(`added: ${extra.join(', ')}`);
      return problems;
    }, [fixture, target, b.edit_allowed_ids]);
    checks.push({ id: 'edit-drift', level: 'fail', ok: drift.length === 0, detail: drift.join('; ') || 'only allowed ids changed' });
  }

  // Family silhouettes: render solid black at 48px, compare masks pairwise.
  if (svgs.length > 1) {
    const masks = [];
    for (const src of sources) masks.push(await mask(page, src, 48));
    let worst = 0, pair = '';
    for (let i = 0; i < masks.length; i++) for (let j = i + 1; j < masks.length; j++) {
      const iou = IoU(masks[i], masks[j]);
      if (iou > worst) { worst = iou; pair = `${svgs[i]} vs ${svgs[j]}`; }
    }
    checks.push({ id: 'family-silhouettes', level: 'fail', ok: worst < 0.85, detail: `max silhouette overlap ${(worst * 100).toFixed(0)}% (${pair}); must be < 85%` });
  }

  // Contact sheet: each SVG at every brief size, light + dark, plus a solid-black silhouette at the smallest size.
  const sizes = [...b.sizes].sort((x, y) => x - y);
  const cell = (src, size, bg, sil) => {
    const shown = Math.min(size, 400);
    return `<figure style="background:${bg}"><img src="data:image/svg+xml;base64,${Buffer.from(src).toString('base64')}" style="width:${shown}px;height:${shown}px;${sil ? 'filter:brightness(0)' : ''}"><figcaption>${sil ? 'silhouette ' : ''}${size}px${shown < size ? ` (shown ${shown})` : ''}</figcaption></figure>`;
  };
  const rows = sources.map((src, i) => `<section><h2>${svgs[i]}</h2><div class="row">${
    sizes.map((s) => cell(src, s, '#ffffff')).join('')}${sizes.map((s) => cell(src, s, '#121212')).join('')}${cell(src, sizes[0], '#ffffff', true)}</div></section>`).join('');
  await page.setContent(`<!doctype html><style>
    body{margin:0;padding:16px;font:12px system-ui;background:#e9e9ee;width:max-content}
    h2{font-size:13px;margin:8px 0}.row{display:flex;gap:10px;align-items:flex-end}
    figure{margin:0;padding:14px;border-radius:10px;display:grid;justify-items:center;gap:8px}
    figure[style*="#121212"] figcaption{color:#aaa}img{display:block;overflow:visible}
  </style><body>${rows}</body>`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(dir, 'render', 'sheet.png'), fullPage: true });
  await page.close();
  return checks;
}

async function mask(page, src, size) {
  return page.evaluate(async ([src, size]) => {
    const img = new Image();
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(src)));
    await img.decode();
    const c = new OffscreenCanvas(size, size), g = c.getContext('2d');
    g.drawImage(img, 0, 0, size, size);
    const d = g.getImageData(0, 0, size, size).data;
    const m = [];
    for (let i = 3; i < d.length; i += 4) m.push(d[i] > 40 ? 1 : 0);
    return m;
  }, [src, size]);
}
function IoU(x, y) { let i = 0, u = 0; for (let k = 0; k < x.length; k++) { i += x[k] & y[k]; u += x[k] | y[k]; } return u ? i / u : 0; }

// ---------- animate ----------

function serve(root) {
  const types = { '.html': 'text/html', '.svg': 'image/svg+xml', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
  const srv = http.createServer((req, res) => {
    const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(res);
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}

function pixelDiff(f1, f2) {
  try { execFileSync('magick', ['compare', '-metric', 'AE', '-fuzz', '6%', f1, f2, 'null:'], { stdio: 'pipe' }); return 0; }
  catch (e) { return parseFloat(String(e.stderr)) || 0; }
}

async function animate(dir, b) {
  const checks = [];
  const outDir = path.join(dir, 'out');
  const ok = fs.existsSync(path.join(outDir, 'preview.html'));
  checks.push({ id: 'preview-exists', level: 'fail', ok, detail: ok ? 'out/preview.html' : 'missing out/preview.html' });
  if (!ok) return checks;

  const stage = path.join(tmp, path.relative(BENCH, dir).replace(/[\\/]/g, '_'));
  fs.cpSync(outDir, stage, { recursive: true });
  const sizes = [...b.sizes].sort((x, y) => x - y);
  const box = (s) => Math.round(s * 1.7);
  fs.writeFileSync(path.join(stage, '__bench.html'), `<!doctype html><style>
    body{margin:0;font:13px system-ui;background:#e9e9ee}#cap{padding:8px 12px;font-weight:600}
    .grid{display:flex;gap:8px;padding:0 8px 8px;align-items:flex-start}iframe{border:0;border-radius:8px;display:block}
  </style><div id="cap">loading</div><div class="grid">${
    ['light', 'dark'].flatMap((t) => sizes.map((s) => `<iframe data-s="${s}" src="preview.html?size=${s}&theme=${t}" width="${box(s)}" height="${box(s)}"></iframe>`)).join('')}</div>`);
  const srv = await serve(stage);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const W = 16 + ['l', 'd'].length * sizes.reduce((t, s) => t + box(s) + 8, 0);
  const H = 40 + box(sizes.at(-1)) + 8;
  const vp = { width: W + (W % 2), height: H + (H % 2) };

  try {
    // 1. Load + contract + remount check, recorded on video.
    const ctx = await browser.newContext({ viewport: vp, recordVideo: { dir: stage, size: vp } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(`${base}/__bench.html`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(600);
    const api = await page.evaluate(() => [...document.querySelectorAll('iframe')].map((f) => {
      const m = f.contentWindow.mascot;
      return m && typeof m.setState === 'function' ? { states: [...(m.states || [])] } : null;
    }));
    const contract = api.every(Boolean);
    checks.push({ id: 'api', level: 'fail', ok: contract, detail: contract ? `states: ${api[0].states.join(', ')}` : 'window.mascot.setState missing in some frames' });
    if (!contract) { await ctx.close(); return checks; }
    const states = api[0].states;
    const missing = (b.required_states || []).filter((s) => !states.includes(s));
    checks.push({ id: 'required-states', level: 'fail', ok: missing.length === 0, detail: missing.length ? `missing: ${missing.join(', ')}` : 'all present' });

    // Settle first: some previews auto-play an intro or spawn particles on load.
    await page.evaluate(() => { for (const f of document.querySelectorAll('iframe')) f.contentWindow.mascot.setState('idle'); });
    await page.waitForTimeout(2500);
    await page.evaluate(() => {
      for (const f of document.querySelectorAll('iframe')) {
        const d = f.contentDocument;
        f.contentWindow.__initial = [...d.querySelectorAll('svg, svg *')];
      }
    });
    const order = ['idle', ...states.filter((s) => s !== 'idle'), 'idle'].filter((s) => states.includes(s));
    for (const st of order) {
      await page.evaluate((st) => {
        document.getElementById('cap').textContent = `state: ${st}`;
        for (const f of document.querySelectorAll('iframe')) f.contentWindow.mascot.setState(st);
      }, st);
      await page.waitForTimeout(1500);
    }
    const remount = await page.evaluate(() => [...document.querySelectorAll('iframe')].map((f) => {
      const init = f.contentWindow.__initial;
      const roots = init.filter((e) => e.tagName.toLowerCase() === 'svg');
      const gone = init.filter((e) => !e.isConnected).length;
      return { rootsGone: roots.filter((r) => !r.isConnected).length, frac: init.length ? gone / init.length : 1 };
    }));
    const worst = remount.reduce((m, r) => (r.frac > m.frac ? r : m), { frac: 0, rootsGone: 0 });
    checks.push({ id: 'no-remount', level: 'fail', ok: worst.rootsGone === 0 && worst.frac <= 0.3, detail: `${(worst.frac * 100).toFixed(0)}% of initial SVG nodes replaced across state changes${worst.rootsGone ? ', root <svg> replaced' : ''}` });
    checks.push({ id: 'no-errors', level: 'fail', ok: errors.length === 0, detail: errors.slice(0, 3).join(' | ') || 'clean' });
    const video = page.video();
    await ctx.close();
    const webm = await video.path();
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '26', '-movflags', '+faststart', path.join(dir, 'render', 'anim.mp4')]);

    // 2. Reduced motion: loops must stop, states must stay distinguishable.
    const rctx = await browser.newContext({ viewport: vp, reducedMotion: 'reduce', deviceScaleFactor: 1 });
    const rp = await rctx.newPage();
    await rp.goto(`${base}/__bench.html`);
    await rp.waitForLoadState('networkidle');
    await rp.waitForTimeout(800);
    await rp.evaluate(() => { for (const f of document.querySelectorAll('iframe')) f.contentWindow.mascot.setState('idle'); });
    await rp.waitForTimeout(2500);
    const shot = async (name) => { const f = path.join(stage, name); await rp.locator('iframe').first().screenshot({ path: f }); return f; };
    const i1 = await shot('idle1.png'); await rp.waitForTimeout(1700); const i2 = await shot('idle2.png');
    const loopPx = pixelDiff(i1, i2);
    checks.push({ id: 'reduced-motion-still', level: 'warn', ok: loopPx < 30, detail: `${loopPx} px changed on idle over 1.7s with reduced motion` });
    const frames = [];
    for (const st of order.slice(0, -1)) {
      await rp.evaluate((st) => { for (const f of document.querySelectorAll('iframe')) f.contentWindow.mascot.setState(st); }, st);
      await rp.waitForTimeout(700);
      frames.push({ st, f: await shot(`rm-${st}.png`) });
    }
    const same = [];
    for (let i = 0; i < frames.length; i++) for (let j = i + 1; j < frames.length; j++)
      if (!(b.distinct_exempt || []).includes(`${frames[i].st}=${frames[j].st}`) && pixelDiff(frames[i].f, frames[j].f) < 15) same.push(`${frames[i].st}=${frames[j].st}`);
    checks.push({ id: 'reduced-motion-distinct', level: 'fail', ok: same.length === 0, detail: same.length ? `look identical: ${same.join(', ')}` : `${frames.length} distinct static poses` });
    execFileSync('magick', [...frames.flatMap(({ st, f }) => ['(', f, '-gravity', 'south', '-background', '#e9e9ee', '-splice', '0x22', '-annotate', '+0+3', st, ')']), '+append', path.join(dir, 'render', 'reduced.png')]);
    await rctx.close();
  } finally {
    srv.close();
  }
  return checks;
}
