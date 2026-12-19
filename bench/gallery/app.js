{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

const state = { index: [], cmps: {}, cmp: null, i: 0, votes: {}, db: null, dbReady: false, dbNote: '' };

const toast = (msg) => { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 1800); };

async function loadCmp(id) {
  if (!state.cmps[id]) state.cmps[id] = await (await fetch(`comparisons/${encodeURIComponent(id)}.json`)).json();
  return state.cmps[id];
}

const docId = (cmpId, pairId) => `${cmpId}__${pairId}`.replace(/[^\w.~:@+-]/g, '_');
const vote = (cmpId, pairId) => state.votes[docId(cmpId, pairId)];
// Blind sides: option 1 is A or B, fixed per pair.
const sides = (cmpId, pairId) => (hash(cmpId + '|' + pairId) % 2 ? ['b', 'a'] : ['a', 'b']);

function route() {
  const view = location.hash === '#results' ? 'results' : 'vote';


  if (view === 'vote') { $('nav-vote').setAttribute('aria-current', 'page'); $('nav-results').removeAttribute('aria-current'); }
  else { $('nav-results').setAttribute('aria-current', 'page'); $('nav-vote').removeAttribute('aria-current'); }
  $('vote').hidden = view !== 'vote' || !state.cmp;
  view === 'vote' ? renderVote() : renderResults();
}

function checksHtml(c) {
  if (!c) return '';
  return `<ul class="checks">${c.checks.map((x) => `<li class="${x.ok ? '' : x.level}">${esc(x.id)}: ${esc(x.detail)}</li>`).join('')}</ul>`;
}

function optionHtml(n, side, data, cmp, v) {
  const m = data.media || {};
  let media = '';
  if (m.sheet) media += `<img data-half src="${esc(m.sheet)}" alt="Contact sheet for option ${n}">`;
  if (m.anim) media += `<div class="label">Live, every state (light and dark, each brief size)</div><video src="${esc(m.anim)}" autoplay loop muted playsinline controls></video>`;
  if (m.reduced) media += `<div class="label">Reduced motion, one frame per state</div><img class="strip" src="${esc(m.reduced)}" alt="Reduced motion poses for option ${n}">`;
  if (!media) media = `<div class="empty">No output rendered${data.meta?.isError ? ' (run errored)' : ''}.</div>`;
  const revealed = !!v;
  const won = v && v.winner === side;
  const meta = data.meta || {};
  return `<section class="opt${won ? ' win' : ''}">
    <h3>Option ${n}${revealed ? ` <small>${esc(cmp[side])}${won ? ' · your pick' : ''}</small>` : ''}</h3>
    <div class="media">${media}</div>
    ${revealed ? `${checksHtml(data.checks)}
      <p class="reveal">$${(meta.costUsd || 0).toFixed(2)} · ${Math.round((meta.durationMs || 0) / 1000)}s · ${meta.turns ?? '?'} turns · skill ${meta.skillUsed ? 'opened' : 'NOT opened'}</p>
      <details><summary>Agent's summary</summary><p>${esc(meta.summary)}</p></details>` : ''}
  </section>`;
}

function renderVote() {
  const cmp = state.cmp;
  if (!cmp) { $('main').innerHTML = `<div class="empty">No comparisons yet. Build one with <code>node bench/gallery.mjs</code>.</div>`; return; }
  state.i = Math.max(0, Math.min(state.i, cmp.pairs.length - 1));
  const p = cmp.pairs[state.i];
  const [s1, s2] = sides(cmp.id, p.id);
  const v = vote(cmp.id, p.id);
  const done = cmp.pairs.filter((q) => vote(cmp.id, q.id)).length;
  $('main').innerHTML = `
    <div class="bar"><div class="progress"><i style="width:${(done / cmp.pairs.length) * 100}%"></i></div><span>${done} of ${cmp.pairs.length} voted</span></div>
    ${state.dbNote ? `<p class="reveal">${esc(state.dbNote)}</p>` : ''}
    <section class="brief"><h2>${esc(p.brief)} <small style="font:500 14px Inter;color:var(--mute)">sample ${p.sample + 1}</small></h2><p>${esc(p.text)}</p>
      <div class="sizes">Sizes in use: ${p.sizes.map((s) => esc(s) + 'px').join(', ')} · images shown at true size</div></section>
    ${optionHtml(1, s1, p[s1], cmp, v)}
    ${optionHtml(2, s2, p[s2], cmp, v)}`;
  for (const img of document.querySelectorAll('img[data-half]')) {
    const fit = () => { img.style.width = img.naturalWidth / 2 + 'px'; };
    img.complete ? fit() : img.addEventListener('load', fit, { once: true });
  }
  const pick = v ? (v.winner === 'tie' ? 'tie' : v.winner === s1 ? '1' : '2') : null;
  for (const b of document.querySelectorAll('[data-pick]')) b.setAttribute('aria-pressed', String(b.dataset.pick === pick));
  if (document.activeElement !== $('note')) $('note').value = v?.note || '';
  $('where').textContent = `Pair ${state.i + 1} / ${cmp.pairs.length}`;
  const last = state.i === cmp.pairs.length - 1;
  $('next').textContent = last ? (nextOpenCmp() ? 'Next comparison →' : 'See results →') : 'Next →';
  $('prev').disabled = state.i === 0;
  store.set('bench:pos:' + cmp.id, String(state.i));
}

async function cast(pick) {
  const cmp = state.cmp; if (!cmp) return;
  const p = cmp.pairs[state.i];
  const [s1, s2] = sides(cmp.id, p.id);
  const winner = pick === 'tie' ? 'tie' : pick === '1' ? s1 : s2;
  const doc = {
    cmp: cmp.id, suite: cmp.suite, a: cmp.a, b: cmp.b, pair: p.id, brief: p.brief, sample: p.sample,
    option1: s1, winner, winnerVariant: winner === 'tie' ? null : cmp[winner], note: $('note').value.trim(), ts: new Date().toISOString(),
  };
  const id = docId(cmp.id, p.id);
  state.votes[id] = doc;
  renderVote();
  if (!state.db) { toast('Not saved: voting needs the shared store'); return; }
  try { await state.db.doc('votes/' + id).set(doc); toast('Saved'); }
  catch (e) { toast('Could not save: ' + (e?.code || 'error')); }
}

function tally(cmp) {
  let a = 0, b = 0, tie = 0;
  const rows = [];
  for (const p of cmp.pairs) {
    const v = vote(cmp.id, p.id);
    if (v) { if (v.winner === 'a') a++; else if (v.winner === 'b') b++; else tie++; }
    rows.push({ p, v });
  }
  const fails = (s) => cmp.pairs.reduce((t, p) => t + (p[s].checks?.score?.fail || 0), 0);
  const warns = (s) => cmp.pairs.reduce((t, p) => t + (p[s].checks?.score?.warn || 0), 0);
  const cost = (s) => cmp.pairs.reduce((t, p) => t + (p[s].meta?.costUsd || 0), 0);
  const voted = a + b + tie;
  const rate = a + b ? b / (a + b) : null;
  const enough = voted >= Math.max(6, Math.ceil(cmp.pairs.length * 0.6));
  let verdict = 'wait', label = 'Needs more votes';
  if (enough) {
    if (rate !== null && rate >= 0.55 && fails('b') <= fails('a')) { verdict = 'ship'; label = 'Ship B'; }
    else { verdict = 'no'; label = 'Keep A'; }
  }
  return { a, b, tie, voted, rate, verdict, label, rows, fa: fails('a'), fb: fails('b'), wa: warns('a'), wb: warns('b'), ca: cost('a'), cb: cost('b') };
}

async function renderResults() {
  if (!state.index.length) { $('main').innerHTML = '<div class="empty">No comparisons yet.</div>'; return; }
  const cards = [];
  for (const entry of [...state.index].reverse()) {
    const cmp = await loadCmp(entry.id);
    const t = tally(cmp);
    const pct = (n) => (t.voted ? (n / t.voted) * 100 : 0);
    cards.push(`<article class="card">
      <h2>${esc(cmp.suite)}: ${esc(cmp.b)} <span style="color:var(--mute)">vs</span> ${esc(cmp.a)}</h2>
      <div class="verdict ${t.verdict}">${t.label}${t.rate !== null ? ` · B wins ${Math.round(t.rate * 100)}%` : ''}</div>
      <div class="split" role="img" aria-label="${t.b} B wins, ${t.tie} ties, ${t.a} A wins"><i style="width:${pct(t.b)}%;background:var(--accent)"></i><i style="width:${pct(t.tie)}%;background:var(--mute)"></i><i style="width:${pct(t.a)}%;background:var(--warn)"></i></div>
      <div class="legend"><span>B (new) ${t.b}</span><span>Tie ${t.tie}</span><span>A (base) ${t.a}</span><span>${t.voted}/${cmp.pairs.length} voted</span></div>
      <div class="legend" style="margin-top:6px"><span>Check failures: B ${t.fb} · A ${t.fa}</span><span>Warnings: B ${t.wb} · A ${t.wa}</span><span>Cost: B $${t.cb.toFixed(2)} · A $${t.ca.toFixed(2)}</span></div>
      <div class="scroll"><table><thead><tr><th>Pair</th><th>Pick</th><th>Fails B / A</th><th>Note</th></tr></thead><tbody>
      ${t.rows.map(({ p, v }) => `<tr><td>${esc(p.id)}</td><td>${v ? (v.winner === 'tie' ? 'Tie' : v.winner.toUpperCase()) : '–'}</td><td>${p.b.checks?.score?.fail ?? '?'} / ${p.a.checks?.score?.fail ?? '?'}</td><td>${esc(v?.note || '')}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="reveal">Ship rule: at least 60% of pairs voted (min 6), B wins at least 55% of non-tie votes, and B has no more check failures than A.</p>
    </article>`);
  }
  $('main').innerHTML = `<div class="res">${cards.join('')}</div>`;
}

// Another comparison that still has unvoted pairs (only ones already loaded or listed).
function nextOpenCmp() {
  for (const c of [...state.index].reverse()) {
    if (c.id === state.cmp?.id) continue;
    const loaded = state.cmps[c.id];
    if (!loaded || loaded.pairs.some((p) => !vote(c.id, p.id))) return c.id;
  }
  return null;
}

async function selectCmp(id) {
  state.cmp = await loadCmp(id);
  store.set('bench:cmp', id);
  const saved = +store.get('bench:pos:' + id);
  const firstOpen = state.cmp.pairs.findIndex((p) => !vote(id, p.id));
  state.i = Number.isFinite(saved) && saved > 0 ? saved : Math.max(0, firstOpen);
  route();
}

function bind() {
  window.addEventListener('hashchange', route);
  $('cmp').addEventListener('change', (e) => selectCmp(e.target.value));
  for (const b of document.querySelectorAll('[data-pick]')) b.addEventListener('click', () => cast(b.dataset.pick));
  $('prev').addEventListener('click', () => { state.i--; renderVote(); scrollTo(0, 0); });
  $('next').addEventListener('click', async () => {
    if (state.i < state.cmp.pairs.length - 1) { state.i++; renderVote(); scrollTo(0, 0); return; }
    const nxt = nextOpenCmp();
    if (nxt) { $('cmp').value = nxt; store.set('bench:pos:' + nxt, '0'); await selectCmp(nxt); scrollTo(0, 0); }
    else location.hash = '#results';
  });
  $('note').addEventListener('change', () => {
    const cmp = state.cmp; const p = cmp?.pairs[state.i];
    if (p && vote(cmp.id, p.id)) { const v = vote(cmp.id, p.id); const pick = v.winner === 'tie' ? 'tie' : v.winner === sides(cmp.id, p.id)[0] ? '1' : '2'; cast(pick); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('textarea,select,input') || location.hash === '#results') return;
    if (e.key === '1') cast('1'); else if (e.key === '2') cast('tie'); else if (e.key === '3') cast('2');
    else if (e.key === 'ArrowRight') $('next').click(); else if (e.key === 'ArrowLeft') $('prev').click();
  });
}

async function connectDb() {
  const timer = setTimeout(() => { if (!state.dbReady) { state.dbNote = 'Still connecting to the shared vote store…'; route(); } }, 10000);
  const db = await window.claude?.use?.('db').catch(() => null);
  if (!db) { clearTimeout(timer); state.dbNote = 'Votes can only be saved on the published page while signed in.'; route(); return; }
  state.db = db;
  db.collection('votes').onSnapshot((snap) => {
    for (const d of snap.docs) state.votes[d.id] = d.data();
    for (const ch of snap.docChanges()) if (ch.type === 'removed') delete state.votes[ch.doc.id];
    if (!snap.metadata.fromCache) { clearTimeout(timer); state.dbReady = true; state.dbNote = ''; }
    if (document.activeElement !== $('note')) route();
  }, (e) => { clearTimeout(timer); state.dbNote = 'Vote store unavailable (' + e.code + '). Votes will not save.'; route(); });
}

async function start() {
  bind();
  try { state.index = await (await fetch('comparisons/index.json')).json(); } catch { state.index = []; }
  $('cmp').innerHTML = [...state.index].reverse().map((c) => `<option value="${esc(c.id)}">${esc(c.suite)}: ${esc(c.b)} vs ${esc(c.a)}</option>`).join('');
  const want = store.get('bench:cmp');
  const id = state.index.some((c) => c.id === want) ? want : state.index.at(-1)?.id;
  if (id) { $('cmp').value = id; await selectCmp(id); } else route();
  connectDb();
}
start();
}
