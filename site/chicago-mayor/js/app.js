// Chicago Mayor Match 2027. A short, adaptive scenario survey for Chicago's
// February 23, 2027 city election: mayor first, then clerk, treasurer, the
// 30th Ward alderperson and any ballot questions. It ranks the mayoral field
// live as you answer and says why. All the research lives in data.js
// (generated from cited research); the survey lives in questions.js. No build
// step, no network calls, and nothing leaves the browser.
//
// Forked from Chicago Voter (the November 2026 ballot), which borrowed
// AutoSelector's Mind Reader: each answer nudges every candidate's affinity,
// and a report after every answer says what moved and why.

import { ELECTION, AXES, RACES } from './data.js';
import { QUESTIONS, LIGHTNING_PROMPT } from './questions.js';

const KEY = 'chimayor.v1';
const THEME_KEY = 'chimayor.theme';
const MIN_AXIS_Q = 5;          // ask at least this many scenario questions
const STOP_VALUE = 0.5;        // then stop once no question could move more than this
const PRIORITY_AT = 3;         // the "what matters most" card arrives after this many
const BOOST = 1.8;             // how much the top priority outweighs the rest

const LINE = { Mayor: 'var(--red)', 'Citywide offices': 'var(--blue)', 'Your ward': 'var(--brown)', 'Ballot questions': 'var(--pink)' };
const LINE_NAME = { Mayor: 'Red Line', 'Citywide offices': 'Blue Line', 'Your ward': 'Brown Line', 'Ballot questions': 'Pink Line' };
// every candidate rides an 'L' line of their own, in ballot order
const CAND_COLORS = ['var(--red)', 'var(--blue)', 'var(--green)', 'var(--orange)', 'var(--purple)', 'var(--brown)', 'var(--pink)', 'var(--sky)', '#6b7a86', '#8a6d3b', '#2f7f7a', '#a23b72'];

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const STAR = '<svg aria-hidden="true"><use href="#star"/></svg>';
const Q = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));
const RACE = Object.fromEntries(RACES.map((r) => [r.id, r]));
const MAYOR = RACES.find((r) => r.id === 'mayor');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
for (const r of RACES) (r.candidates || []).forEach((c, i) => { c.color = CAND_COLORS[i % CAND_COLORS.length]; });
const initials = (n) => n.replace(/["“”(].*?["“”)]/g, ' ').replace(/,?\s+(Jr\.?|Sr\.?|II|III|IV)$/i, '').trim().split(/\s+/).filter(Boolean)
  .reduce((a, w, i, all) => (i === 0 || i === all.length - 1 ? a + w[0] : a), '').toUpperCase();

// ---------------------------------------------------------------- state
function fresh() {
  return { v: 1, phase: 'intro', answers: {}, order: [], skipped: [], hist: [], variants: {}, shuffles: {},
    picks: {}, direct: {}, lightningDone: false, sharpen: false, report: null };
}
let S = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return Object.assign(fresh(), s); } catch (e) { /* private mode */ }
  return fresh();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }

// ---------------------------------------------------------------- profile
// The voter's spot on each axis is the weighted mean of what their answers set;
// `conf` is how much weight sits behind it (1 = one full answer).
function profile(st = S) {
  const sum = {}, conf = {}, src = {};
  let boost = null;
  for (const qid of st.order) {
    const q = Q[qid]; const a = st.answers[qid]; if (!q || !a) continue;
    const opt = q.options.find((o) => o.id === a.opt); if (!opt) continue;
    for (const [ax, raw] of Object.entries(opt.set || {})) {
      const [v, w] = Array.isArray(raw) ? raw : [raw, 1];
      sum[ax] = (sum[ax] || 0) + v * w; conf[ax] = (conf[ax] || 0) + w;
      if (w >= 0.99 || !src[ax]) src[ax] = { q: qid, short: opt.short };
    }
    if (q.kind === 'priority') { boost = opt.boost || null; src.boost = { q: qid, short: opt.short }; }
  }
  const u = {}; for (const ax in sum) u[ax] = sum[ax] / conf[ax];
  return { u, conf, src, boost };
}

// ---------------------------------------------------------------- scoring
function scoreCand(c, race, P) {
  let s = 0, max = 0; const parts = [];
  if (c.thin) return { c, s: 0, max: 0, pct: null, parts };   // too little on the record to match
  for (const [ax, w] of Object.entries(race.weights || {})) {
    const cv = c.axes && c.axes[ax];
    if (!cv || cv.v == null || !P.conf[ax]) continue;
    const k = w * Math.min(1, P.conf[ax]) * (P.boost === ax ? BOOST : 1);
    const sim = 1 - Math.abs(P.u[ax] - cv.v) / 2;   // +1 same spot … -1 opposite ends
    s += k * sim; max += k; parts.push({ ax, k, sim, why: cv.why });
  }
  const pct = max ? Math.round(clamp(50 + 50 * Math.max(s, -max) / max, 0, 100)) : null;
  return { c, s, max, pct, parts };
}

function evalRace(race, P, st = S) {
  if (race.kind === 'measure') {
    const yes = { axes: race.yes || {} };
    const no = { axes: Object.fromEntries(Object.entries(race.yes || {}).map(([k, v]) => [k, { v: -v.v, why: v.why }])) };
    const rr = { weights: Object.fromEntries(Object.keys(race.yes || {}).map((k) => [k, 1])) };
    const sy = scoreCand(yes, rr, P), sn = scoreCand(no, rr, P);
    const direct = st.direct[race.id]; const lock = st.picks[race.id];
    let pick = null, conf = 'nodata', lean = 0;
    if (sy.max && !race.lightning) {
      lean = (sy.s - sn.s) / (2 * sy.max);
      pick = lean > 0.02 ? 'yes' : lean < -0.02 ? 'no' : null;
      conf = Math.abs(lean) >= 0.45 ? 'strong' : Math.abs(lean) >= 0.2 ? 'lean' : 'close';
    }
    if (direct) { pick = direct; conf = 'direct'; }
    if (lock) { pick = lock; conf = 'locked'; }
    return { race, pick, conf, lean, parts: lean >= 0 ? sy.parts : sn.parts, decided: !!pick };
  }
  const scored = race.candidates.map((c) => scoreCand(c, race, P)).sort((a, b) => b.s - a.s || a.c.order - b.c.order);
  // one scale per race, so a candidate with less on the record can't outrank on percent alone
  const M = Math.max(0, ...scored.map((x) => x.max));
  for (const x of scored) if (x.pct != null && M) x.pct = Math.round(clamp(50 + 50 * x.s / M, 0, 100));
  const lock = st.picks[race.id];
  let picks, conf;
  const any = scored.some((x) => x.max > 0);
  if (race.candidates.length === 1) {
    const x = scored[0]; picks = [x.c.id]; conf = 'unopposed';
    if (x.max >= 1 && x.pct < 20) { picks = []; conf = 'unopposed-blank'; }
  } else if (!any) {
    picks = []; conf = 'nodata';
  } else {
    picks = [scored[0].c.id];
    const margin = scored[1] ? (scored[0].s - scored[1].s) / Math.max(scored[0].max, 0.0001) : 1;
    conf = margin >= 0.5 ? 'strong' : margin >= 0.18 ? 'lean' : 'close';
  }
  if (lock) { picks = [lock]; conf = 'locked'; }
  return { race, scored, picks, conf, decided: picks.length > 0 || conf === 'unopposed-blank' };
}

function evaluate(st = S) {
  const P = profile(st);
  const E = {}; for (const r of RACES) E[r.id] = evalRace(r, P, st);
  return { P, E };
}

function uncertainty(ev) {
  return { nodata: 1, close: 0.8, lean: 0.45, strong: 0.12 }[ev.conf] || 0;
}

// How much could asking q still change the ballot? For the mayor, a close
// race between the top two counts most, so spread is measured among the
// leaders, not the whole field.
function questionValue(q, P, E) {
  if (q.kind) return 0;
  let v = 0;
  for (const r of RACES) {
    if (r.lightning) continue;
    const unc = uncertainty(E[r.id]); if (!unc) continue;
    for (const ax of q.axes) {
      const w = r.kind === 'measure' ? (r.yes && r.yes[ax] ? 1 : 0) : (r.weights || {})[ax];
      if (!w) continue;
      let spread;
      if (r.kind === 'measure') spread = Math.abs(r.yes[ax].v) / 2;
      else {
        const pool = E[r.id].scored && E[r.id].scored.some((x) => x.max > 0) ? E[r.id].scored.slice(0, 4).map((x) => x.c) : r.candidates;
        const vals = pool.map((c) => c.axes && c.axes[ax] && c.axes[ax].v).filter((x) => x != null);
        spread = vals.length > 1 ? (Math.max(...vals) - Math.min(...vals)) / 4 : 0;
      }
      v += w * spread * unc * (1 - Math.min(1, P.conf[ax] || 0)) * (r.importance || 1);
    }
  }
  return v;
}

function lightningNeeded(E) {
  return RACES.filter((r) => r.kind === 'measure' && !S.direct[r.id] && !S.picks[r.id] &&
    (r.lightning || ['nodata', 'close'].includes(E[r.id].conf)));
}

// The next card, or null when the survey is done.
function nextStep(st = S) {
  const { P, E } = evaluate(st);
  const asked = new Set([...st.order, ...st.skipped]);
  const axisAsked = [...asked].filter((id) => Q[id] && !Q[id].kind).length;
  if (Q.priority && !asked.has('priority') && axisAsked >= PRIORITY_AT) return { q: Q.priority };
  const cands = QUESTIONS.filter((q) => !q.kind && !asked.has(q.id))
    .map((q) => ({ q, v: questionValue(q, P, E) })).sort((a, b) => b.v - a.v);
  if (cands.length && (st.sharpen || axisAsked < MIN_AXIS_Q || cands[0].v >= STOP_VALUE)) return { q: cands[0].q, value: cands[0].v };
  if (Q.priority && !asked.has('priority')) return { q: Q.priority };
  if (!st.lightningDone && lightningNeeded(E).length) return { lightning: true };
  return null;
}

// a dry run: how many more cards if every answer came from the middle
function remainingEstimate() {
  const sim = JSON.parse(JSON.stringify(S)); let n = 0;
  for (let i = 0; i < 20; i++) {
    const st = nextStep(sim); if (!st) break; n++;
    if (st.lightning) break;
    sim.order.push(st.q.id); sim.answers[st.q.id] = { opt: st.q.options[Math.min(1, st.q.options.length - 1)].id };
  }
  return n;
}

// ---------------------------------------------------------------- explanations
const axisName = (ax) => (AXES[ax] && AXES[ax].name) || ax;

function reasonsFor(ev, P, n = 2) {
  const r = ev.race;
  if (r.kind === 'measure') {
    if (ev.conf === 'locked') return ['You chose this yourself.'];
    if (ev.conf === 'direct') return ['You answered this one directly in the lightning round.'];
    if (!ev.pick) return [];
    return ev.parts.filter((p) => p.sim > 0.2).sort((a, b) => b.k * b.sim - a.k * a.sim).slice(0, n)
      .map((p) => `You picked <b>${esc((P.src[p.ax] || {}).short || axisName(p.ax))}</b>. ${esc(p.why || '')}`);
  }
  if (ev.conf === 'locked') return ['You chose this yourself.'];
  if (ev.conf === 'unopposed') return ['Unopposed. Your vote is a formality, and you can leave it blank.'];
  if (ev.conf === 'unopposed-blank') return [`Unopposed, but a poor match for your answers (${ev.scored[0].pct}%). Leaving it blank is allowed.`];
  const x = ev.scored.find((y) => y.c.id === ev.picks[0]); if (!x) return [];
  return x.parts.filter((p) => p.sim > 0.25).sort((a, b) => b.k * b.sim - a.k * a.sim).slice(0, n)
    .map((p) => `You picked <b>${esc((P.src[p.ax] || {}).short || axisName(p.ax))}</b>${P.boost === p.ax ? ' <span class="pri">your top priority</span>' : ''}. ${esc(x.c.short)}: ${esc(p.why)}`);
}

const CONF_LABEL = {
  strong: ['Strong match', 'ok'], lean: ['Leaning', 'lean'], close: ['Close call', 'warn'], nodata: ['Not yet', 'mute'],
  unopposed: ['Unopposed', 'mute'], 'unopposed-blank': ['Unopposed · blank', 'mute'], locked: ['Your pick', 'lock'], direct: ['You said', 'lock'],
};

function pickLabel(ev) {
  const r = ev.race;
  if (r.kind === 'measure') return ev.pick ? ({ yes: 'Yes', no: 'No', blank: 'Leave blank' }[ev.pick]) : '—';
  if (ev.conf === 'unopposed-blank') return 'Leave blank';
  if (!ev.picks.length) return '—';
  return ev.picks.map((id) => r.candidates.find((c) => c.id === id)).map((c) => c.short || c.name).join(', ');
}

// ---------------------------------------------------------------- the mayoral leaderboard
// Ranks the field live. Rows slide to their new places after each answer
// (FLIP), and the percentages count up from where they were.
let boardBefore = null;   // { id: {top, pct} } captured just before a re-render

function avatar(c, cls = '') {
  return `<span class="av ${cls}" style="--c:${c.color}" aria-hidden="true">${esc(initials(c.name))}</span>`;
}

function board(E, { limit = 99, compact = false } = {}) {
  if (!MAYOR) return '';
  const ev = E.mayor; const rows = ev.scored;
  const matched = rows.filter((x) => x.max > 0);
  const shown = (matched.length ? rows : rows.slice().sort((a, b) => a.c.order - b.c.order)).slice(0, limit);
  const lead = matched.length ? matched[0].c.id : null;
  return `<div class="lb${compact ? ' compact' : ''}" data-board>
    ${shown.map((x, i) => `<button class="lb-row${x.c.id === lead ? ' lead' : ''}${x.max ? '' : ' unmatched'}" data-id="${x.c.id}" data-cand="${x.c.id}" style="--c:${x.c.color}">
      <span class="lb-rank">${x.max ? i + 1 : ''}</span>
      ${avatar(x.c)}
      <span class="lb-name"><b>${esc(compact ? x.c.short : x.c.name)}</b>${compact ? '' : `<em>${esc(candTag(x.c))}</em>`}</span>
      <span class="lb-pct" data-pct="${x.pct ?? ''}">${x.pct == null ? '' : `${x.pct}%`}</span>
      <span class="lb-bar"><span style="width:${x.pct ?? 0}%"></span></span>
    </button>`).join('')}
    ${rows.length > shown.length ? `<button class="lb-more" data-race-open="mayor">+ ${rows.length - shown.length} more in the race</button>` : ''}
  </div>`;
}

function candTag(c) {
  return [c.tag || (c.incumbent ? 'Incumbent' : ''), c.status].filter(Boolean).join(' · ');
}

function captureBoard() {
  boardBefore = {};
  document.querySelectorAll('[data-board] .lb-row').forEach((el) => {
    const id = el.dataset.id; const p = el.querySelector('.lb-pct').dataset.pct;
    if (!boardBefore[id]) boardBefore[id] = { top: el.getBoundingClientRect().top, pct: p === '' ? null : Number(p) };
  });
}

function playBoard() {
  if (!boardBefore) return;
  const before = boardBefore; boardBefore = null;
  document.querySelectorAll('[data-board]').forEach((bd) => {
    bd.querySelectorAll('.lb-row').forEach((el) => {
      const b = before[el.dataset.id]; if (!b) return;
      const pctEl = el.querySelector('.lb-pct'); const to = pctEl.dataset.pct === '' ? null : Number(pctEl.dataset.pct);
      if (!reduced) {
        const dy = b.top - el.getBoundingClientRect().top;
        if (Math.abs(dy) > 2) {
          el.style.transform = `translateY(${dy}px)`; el.style.transition = 'none';
          requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = 'transform .7s cubic-bezier(.2,.8,.2,1)'; el.style.transform = ''; }));
          el.classList.add(dy > 0 ? 'up' : 'down');
        }
        if (to != null && b.pct != null && to !== b.pct) countUp(pctEl, b.pct, to);
      }
    });
  });
}

function countUp(el, from, to) {
  const t0 = performance.now(), d = 700;
  (function f(t) {
    const k = Math.min(1, (t - t0) / d); const e = 1 - Math.pow(1 - k, 3);
    el.textContent = `${Math.round(from + (to - from) * e)}%`;
    if (k < 1) requestAnimationFrame(f);
  })(t0);
}

// ---------------------------------------------------------------- rendering
const app = $('#app');
const ballotPane = $('#ballot');

function render(opts = {}) {
  document.body.dataset.phase = S.phase;
  if (S.phase === 'intro') renderIntro();
  else if (S.phase === 'q') renderStep();
  else renderDone(opts.celebrate);
  renderBallot(opts.flash || []);
  playBoard();
  save();
}

function renderIntro() {
  const resumable = S.order.length > 0;
  const field = MAYOR ? MAYOR.candidates : [];
  const others = RACES.filter((r) => r.id !== 'mayor');
  app.innerHTML = `
  <section class="intro card-pop">
    <div class="kicker">${esc(ELECTION.dateLabel)} · ${esc(ELECTION.where)}</div>
    <h1>Who’s your<br>mayor<span class="star-inline">${STAR}</span></h1>
    <p class="lead">${esc(ELECTION.pitch)}</p>
    <div class="field" aria-label="The candidates for mayor">
      ${field.map((c, i) => `<span class="field-c" style="--c:${c.color};animation-delay:${i * 70}ms" title="${esc(c.name)}">${avatar(c)}<span>${esc(c.short)}</span></span>`).join('')}
    </div>
    <div class="intro-facts">
      <div style="--line:var(--red)"><b>${field.length}</b><span>running for mayor</span></div>
      <div style="--line:var(--blue)"><b>${RACES.length}</b><span>${RACES.length === 1 ? 'race' : 'races'} on your ballot</span></div>
      <div style="--line:var(--green)"><b>~6</b><span>questions, 3 min</span></div>
      <div style="--line:var(--purple)"><b>${esc(ELECTION.runoffShort)}</b><span>runoff if no one tops 50%</span></div>
    </div>
    ${others.length ? `<div class="lines">${[...new Set(RACES.map((r) => r.group))].map((g) => `<span style="--line:${LINE[g]}">${esc(g)}${g === 'Mayor' ? '' : `: ${esc(RACES.filter((r) => r.group === g).map((r) => r.short).join(', '))}`}</span>`).join('')}</div>` : ''}
    <div class="cta-row">
      <button class="btn btn-primary btn-lg" id="start">${resumable ? 'Pick up where you left off →' : 'All aboard →'}</button>
      ${resumable ? '<button class="btn btn-ghost" id="restart">Start over</button>' : ''}
      <button class="btn btn-ghost" id="browse">Just browse the candidates</button>
    </div>
    <p class="fine">${esc(ELECTION.note)} Every profile is researched and cited, current as of ${esc(ELECTION.asOf)}.
    The matches mirror your own answers; they aren’t an endorsement. Nothing you answer leaves this browser.
    Looking for the November 2026 ballot? <a href="../chicago-voter/">Chicago Voter</a> still has it.</p>
  </section>`;
  $('#start').onclick = () => { S.phase = 'q'; render(); };
  if ($('#restart')) $('#restart').onclick = () => { S = fresh(); S.phase = 'q'; render(); };
  $('#browse').onclick = () => openRace('mayor');
}

function chooseVariant(q) {
  if (S.variants[q.id] == null) S.variants[q.id] = Math.floor(Math.random() * q.variants.length);
  if (!S.shuffles[q.id]) {
    const ids = q.options.map((o) => o.id);
    // a scale reads best in order, so it runs one way or the other, never scrambled
    S.shuffles[q.id] = q.kind ? ids : (Math.random() < 0.5 ? ids : ids.slice().reverse());
  }
  return q.variants[S.variants[q.id]];
}

function track(n, left) {
  const total = Math.max(n + left - 1, 1);
  const stops = Array.from({ length: total + 1 }, (_, i) => i);
  const at = (i) => `calc(6px + (100% - 12px) * ${i / total})`;
  return `<div class="track" aria-hidden="true">
    <div class="rail"></div><div class="rail-done" style="width:calc((100% - 12px) * ${(n - 1) / total})"></div>
    ${stops.map((i) => `<span class="stop${i < n ? ' done' : ''}" style="left:${at(i)}"></span>`).join('')}
    <span class="train" style="left:${at(n - 1)}"><svg><use href="#train"/></svg></span>
  </div>`;
}

function reportCard() {
  const rp = S.report; if (!rp || !rp.moved.length) return '';
  const q = Q[rp.q]; const opt = q && q.options.find((o) => o.id === rp.opt);
  return `<div class="report">
    <button class="rp-head" aria-expanded="false" id="rpHead">
      <span class="rp-n">${rp.moved.length}</span>
      <span class="rp-t">${rp.moved.length === 1 ? 'thing changed' : 'things changed'} after that answer</span>
      <span class="rp-why">Why? ▾</span>
    </button>
    <div class="rp-detail" hidden>
      ${opt ? `<p>You picked <b>${esc(opt.short)}</b>. That moved:</p>` : ''}
      <ul>${rp.moved.map((m) => `<li style="--line:${m.color || LINE[(RACE[m.id] || {}).group]}"><i></i><span>${m.text}</span></li>`).join('')}</ul>
    </div>
  </div>`;
}

function renderStep() {
  const st = nextStep();
  if (!st) { S.phase = 'done'; return render({ celebrate: true }); }
  if (st.lightning) return renderLightning(lightningNeeded(evaluate().E));
  const q = st.q; const v = chooseVariant(q);
  const n = S.hist.length + 1;
  const left = remainingEstimate();
  const opts = S.shuffles[q.id].map((id) => q.options.find((o) => o.id === id));
  const prev = S.answers[q.id];
  const { E } = evaluate();
  const line = q.line || 'var(--red)';
  const axisDone = S.hist.filter((id) => !Q[id].kind).length;
  const anyMatch = MAYOR && E.mayor.scored.some((x) => x.max > 0);
  app.innerHTML = `
  ${track(n, left)}
  <div class="qmeta"><span>Stop ${n}</span><span>${left <= 1 ? 'last stop' : `about ${left - 1} more stop${left - 1 > 1 ? 's' : ''}`}</span></div>
  ${anyMatch ? `<div class="podium"><div class="podium-h"><span>Your race for mayor so far</span><button class="link" data-race-open="mayor">All ${MAYOR.candidates.length} →</button></div>${board(E, { limit: 3, compact: true })}</div>` : ''}
  ${reportCard()}
  <section class="qcard card-pop" aria-live="polite" style="--line:${line}">
    <div class="qsign"><span class="bullet">${q.emoji}</span><span class="stn"><small>Now arriving</small>${esc(q.topic)}</span><span class="qn">${n}</span></div>
    <div class="qbar"></div>
    <div class="qbody">
      <h2>${esc(v.title)}</h2>
      ${v.scenario ? `<p class="scenario">${esc(v.scenario)}</p>` : ''}
      <div class="opts" role="list">
        ${opts.map((o, i) => `<button class="opt${prev && prev.opt === o.id ? ' sel' : ''}" data-opt="${o.id}" role="listitem">
          <span class="opt-key">${'ABCDEFG'[i]}</span><span class="opt-text">${esc((v.labels && v.labels[o.id]) || o.label)}</span></button>`).join('')}
      </div>
      <div class="qfoot">
        <div class="grp">
          ${S.hist.length ? '<button class="link" id="back">↶ Undo last</button>' : ''}
          ${q.variants.length > 1 ? '<button class="link" id="swap">↻ Ask it another way</button>' : ''}
        </div>
        <div class="grp">
          <button class="link" id="skip">Skip</button>
          ${axisDone >= 3 ? '<button class="link" id="reveal">Show my match now →</button>' : ''}
        </div>
      </div>
    </div>
  </section>
  <p class="why-asked">${q.kind === 'priority' ? 'Asked so the issue you care about most counts for more.' : esc(whyAsked(q, E))}</p>`;
  app.querySelectorAll('.opt').forEach((b) => b.onclick = (e) => answer(q, b.dataset.opt, b, e));
  $('#skip').onclick = () => { S.skipped.push(q.id); S.hist.push(q.id); S.report = null; leave(() => render()); };
  if ($('#back')) $('#back').onclick = back;
  if ($('#swap')) $('#swap').onclick = () => { S.variants[q.id] = (S.variants[q.id] + 1) % q.variants.length; delete S.shuffles[q.id]; render(); };
  if ($('#reveal')) $('#reveal').onclick = () => { S.lightningDone = true; S.phase = 'done'; render({ celebrate: true }); };
  if (window.scrollY > 60) window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  const rh = $('#rpHead'); if (rh) rh.onclick = () => { const d = rh.nextElementSibling; d.hidden = !d.hidden; rh.setAttribute('aria-expanded', String(!d.hidden)); };
  wireOpeners(app);
}

function whyAsked(q, E) {
  if (MAYOR && (MAYOR.weights || {})[q.axes[0]]) {
    const top = E.mayor.scored.filter((x) => x.max > 0).slice(0, 2).map((x) => x.c);
    const vals = top.map((c) => c.axes[q.axes[0]] && c.axes[q.axes[0]].v);
    if (top.length === 2 && vals.every((x) => x != null) && Math.abs(vals[0] - vals[1]) >= 1) return `Asked because ${top[0].short} and ${top[1].short}, your top two, split on this.`;
  }
  const hits = RACES.filter((r) => uncertainty(E[r.id]) > 0.3 && (r.kind === 'measure' ? r.yes && r.yes[q.axes[0]] : (r.weights || {})[q.axes[0]]));
  if (!hits.length) return '';
  const names = hits.slice(0, 3).map((r) => r.short || r.title);
  return `This one sorts out ${names.join(', ')}${hits.length > 3 ? ` and ${hits.length - 3} more` : ''}.`;
}

function leave(then) {
  const card = app.querySelector('.qcard');
  if (!card || reduced) return then();
  card.classList.add('leaving'); setTimeout(then, 260);
}

function rankOf(ev, id) { return ev.scored.filter((x) => x.max > 0).findIndex((x) => x.c.id === id); }

function answer(q, optId, btn, e) {
  const before = evaluate().E;
  S.skipped = S.skipped.filter((id) => id !== q.id);
  if (!S.answers[q.id]) S.order.push(q.id);
  S.hist = S.hist.filter((id) => id !== q.id).concat(q.id);
  S.answers[q.id] = { opt: optId, variant: S.variants[q.id] };
  const after = evaluate().E;
  const moved = [];
  // the mayoral field: who climbed, who fell, who took the lead
  if (MAYOR) {
    const lead0 = before.mayor.scored.find((x) => x.max > 0), lead1 = after.mayor.scored.find((x) => x.max > 0);
    if (lead1 && (!lead0 || lead0.c.id !== lead1.c.id)) moved.push({ id: 'mayor', color: lead1.c.color, text: `<b>${esc(lead1.c.short)}</b> ${lead0 ? `took the lead from ${esc(lead0.c.short)}` : 'leads your race for mayor'} (${lead1.pct}%)` });
    for (const x of after.mayor.scored) {
      const r0 = rankOf(before.mayor, x.c.id), r1 = rankOf(after.mayor, x.c.id);
      if (r1 < 0 || r0 < 0 || r0 === r1 || (lead1 && x.c.id === lead1.c.id)) continue;
      if (Math.abs(r0 - r1) >= 2 || r1 < 3) moved.push({ id: 'mayor', color: x.c.color, text: `<b>${esc(x.c.short)}</b> ${r1 < r0 ? 'climbed' : 'slipped'} to #${r1 + 1}` });
    }
  }
  for (const r of RACES) {
    if (r.id === 'mayor') continue;
    const a = pickLabel(before[r.id]), b = pickLabel(after[r.id]);
    if (a !== b && b !== '—') moved.push({ id: r.id, text: `<b>${esc(r.short)}</b>: ${a !== '—' ? `<span class="from">${esc(a)}</span> → ` : ''}${esc(b)}` });
  }
  S.report = { q: q.id, opt: optId, moved: moved.slice(0, 7) };
  btn.classList.add('chosen'); btn.parentElement.classList.add('locked');
  burst(e && e.clientX ? e.clientX : btn.getBoundingClientRect().left + 30, e && e.clientY ? e.clientY : btn.getBoundingClientRect().top + 20);
  if (moved.length) { const bb = $('#ballotBtn'); bb.classList.remove('pulse'); void bb.offsetWidth; bb.classList.add('pulse'); }
  setTimeout(() => leave(() => { captureBoard(); render({ flash: moved.map((m) => m.id) }); }), reduced ? 0 : 320);
}

function back() {
  if (S.phase === 'done') S.phase = 'q';
  const lastQ = S.hist.pop();
  S.lightningDone = false; S.report = null;
  if (lastQ) {
    S.order = S.order.filter((id) => id !== lastQ);
    S.skipped = S.skipped.filter((id) => id !== lastQ);
    delete S.answers[lastQ];
  }
  captureBoard();
  render();
}

function renderLightning(list) {
  app.innerHTML = `
  ${track(S.hist.length + 1, 1)}
  <div class="qmeta"><span>Lightning round</span><span>last stop</span></div>
  ${reportCard()}
  <section class="qcard card-pop" style="--line:var(--pink)">
    <div class="qsign"><span class="bullet">⚡</span><span class="stn"><small>Express</small>Ballot questions</span><span class="qn">${list.length}</span></div>
    <div class="qbar"></div>
    <div class="qbody">
      <h2>${esc(LIGHTNING_PROMPT)}</h2>
      <div class="lightning">
        ${list.map((r) => `<div class="lrow">
          <div class="ltext"><b>${esc(r.short || r.title)}</b><span>${esc(r.lightningAsk || r.wording)}</span></div>
          <div class="seg" role="group" aria-label="${esc(r.title)}">
            <button data-m="${r.id}" data-v="yes" class="${S.direct[r.id] === 'yes' ? 'on' : ''}">Yes</button>
            <button data-m="${r.id}" data-v="no" class="${S.direct[r.id] === 'no' ? 'on' : ''}">No</button>
            <button data-m="${r.id}" data-v="" class="${!S.direct[r.id] ? 'on' : ''}">Not sure</button>
          </div></div>`).join('')}
      </div>
      <div class="qfoot"><button class="link" id="back">↶ Undo last</button><button class="btn btn-primary" id="ldone">See my match ${STAR}</button></div>
    </div>
  </section>`;
  app.querySelectorAll('.seg button').forEach((b) => b.onclick = (e) => {
    if (b.dataset.v) { S.direct[b.dataset.m] = b.dataset.v; burst(e.clientX, e.clientY, 6); } else delete S.direct[b.dataset.m];
    b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    save(); renderBallot([b.dataset.m]);
  });
  $('#ldone').onclick = () => { S.lightningDone = true; S.phase = 'done'; render({ celebrate: true }); };
  $('#back').onclick = back;
}

// ---------------------------------------------------------------- the ballot panel
function groups() {
  const g = []; for (const r of RACES) { let x = g.find((y) => y.name === r.group); if (!x) g.push(x = { name: r.group, races: [] }); x.races.push(r); }
  return g;
}

function renderBallot(flash = []) {
  const { E } = evaluate();
  const all = RACES.length; const done = RACES.filter((r) => E[r.id].decided).length;
  $('#ballotCount').textContent = `${done}/${all}`;
  ballotPane.innerHTML = `
  <div class="bp-head"><div><div class="kicker">Ballot so far</div><b>${done} of ${all} ${all === 1 ? 'race' : 'races'} filled in</b></div>
    <button class="icon-btn bp-close" aria-label="Close" data-close>✕</button></div>
  ${MAYOR ? `<div class="bp-board"><div class="bp-gname" style="--line:var(--red)"><i></i>The race for mayor</div>${board(E)}</div>` : ''}
  <div class="bp-body">
  ${groups().map((g) => `<div class="bp-group" style="--line:${LINE[g.name]}"><div class="bp-gname"><i></i>${esc(g.name)}</div>
    ${g.races.map((r) => { const ev = E[r.id]; const [cl, tone] = CONF_LABEL[ev.conf] || ['', 'mute'];
      return `<button class="bp-row${flash.includes(r.id) ? ' flash' : ''}" data-race="${r.id}">
        <span class="bp-office">${esc(r.short || r.title)}</span>
        <span class="bp-pick${pickLabel(ev) === '—' ? ' empty' : ''}">${esc(pickLabel(ev))}</span>
        <span class="chip ${tone}">${esc(cl)}</span></button>`; }).join('')}
  </div>`).join('')}
  <p class="of-note">Tap any race or candidate for the full profile, the sources and the why.</p></div>`;
  ballotPane.querySelectorAll('[data-race]').forEach((b) => b.onclick = () => openRace(b.dataset.race));
  wireOpeners(ballotPane);
  const c = ballotPane.querySelector('[data-close]'); if (c) c.onclick = closeBallotSheet;
  // the flag's four stars light up as you answer: one per two questions, all four at the reveal
  const lit = S.phase === 'done' ? 4 : Math.min(4, Math.floor(S.order.length / 2));
  document.querySelectorAll('.fstar').forEach((s, i) => {
    const on = i < lit; if (on && !s.classList.contains('lit') && !reduced && S.order.length) burstAt(s, 8);
    s.classList.toggle('lit', on);
  });
}

function wireOpeners(root) {
  root.querySelectorAll('[data-cand]').forEach((b) => b.onclick = () => openRace('mayor', b.dataset.cand));
  root.querySelectorAll('[data-race-open]').forEach((b) => b.onclick = () => openRace(b.dataset.raceOpen));
}

function openBallotSheet() { document.body.classList.add('sheet-open'); ballotPane.focus(); }
function closeBallotSheet() { document.body.classList.remove('sheet-open'); }

// ---------------------------------------------------------------- race detail
const dlg = $('#race');
function openRace(id, focusCand) {
  const r = RACE[id]; if (!r) return;
  const { P, E } = evaluate(); const ev = E[id];
  const reasons = reasonsFor(ev, P);
  const [cl, tone] = CONF_LABEL[ev.conf] || ['', 'mute'];
  const body = r.kind === 'measure' ? measureBody(r, ev) : candidatesBody(r, ev, focusCand);
  dlg.style.setProperty('--line', LINE[r.group]);
  dlg.innerHTML = `
    <div class="dlg-sign"><div><div class="kicker">${esc(LINE_NAME[r.group] || '')} · ${esc(r.group)}</div><h3>${esc(r.title)}</h3>${r.es ? `<div class="es">${esc(r.es)}</div>` : ''}</div>
      <button class="icon-btn" data-x aria-label="Close">✕</button></div>
    <div class="dlg-in">
    ${r.context ? `<p class="ctx">${esc(r.context)}</p>` : ''}
    <div class="rec"><div class="rec-top"><span>Your ballot</span><span class="chip ${tone}">${esc(cl)}</span></div>
      <div class="rec-pick">${esc(pickLabel(ev))}</div>
      ${reasons.length ? `<ul class="reasons">${reasons.map((x) => `<li>${x}</li>`).join('')}</ul>` : ev.conf === 'nodata' ? '<p class="mute-t">Answer a few questions and this fills in, or choose below.</p>' : ''}
      ${S.picks[id] ? '<button class="link" data-unlock>↶ Undo my choice and let my answers decide</button>' : ''}
    </div>
    ${body}
  </div>`;
  dlg.querySelector('[data-x]').onclick = () => dlg.close();
  const ul = dlg.querySelector('[data-unlock]'); if (ul) ul.onclick = () => { delete S.picks[id]; render(); openRace(id); };
  dlg.querySelectorAll('[data-choose]').forEach((b) => b.onclick = (e) => { burst(e.clientX, e.clientY, 6); choose(r, b.dataset.choose); });
  if (!dlg.open) { dlg.showModal(); dlg.scrollTop = 0; }
  if (focusCand) {
    const el = dlg.querySelector(`[data-cid="${focusCand}"]`);
    if (el) { el.open = true; requestAnimationFrame(() => el.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })); }
  }
}

function choose(r, val) {
  S.picks[r.id] = val;
  captureBoard();
  render({ flash: [r.id] }); openRace(r.id);
}

const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
function srcList(sources) {
  if (!sources || !sources.length) return '';
  return `<div class="srcs"><span>Sources</span>${sources.map((s, i) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${i + 1}. ${esc(s.title || hostOf(s.url))}</a>`).join('')}</div>`;
}

function candidatesBody(r, ev, focusCand) {
  const rows = ev.scored.slice().sort((a, b) => (b.max ? b.s : -9) - (a.max ? a.s : -9) || a.c.order - b.c.order);
  return `<div class="cands">${rows.map((x) => { const c = x.c; const on = ev.picks.includes(c.id);
    return `<details class="cand${on ? ' on' : ''}" data-cid="${c.id}"${(on && r.candidates.length < 4) || focusCand === c.id ? ' open' : ''} style="--c:${c.color}">
      <summary>
        ${avatar(c)}
        <span class="cname"><b>${esc(c.name)}</b><em>${esc([c.tag, c.incumbent ? 'incumbent' : ''].filter(Boolean).join(' · ') || 'Candidate')}</em>${c.status ? `<span class="status">${esc(c.status)}</span>` : ''}</span>
        <span class="match">${x.pct == null ? '<span>not enough<br>on record</span>' : `<b>${x.pct}%</b><span>match</span><div class="mbar"><span style="width:${x.pct}%"></span></div>`}</span>
      </summary>
      <div class="cbody">
        ${c.bio ? `<p>${esc(c.bio)}</p>` : ''}
        ${c.quals ? `<h4>Qualifications</h4><p>${esc(c.quals)}</p>` : ''}
        ${c.positions && Object.keys(c.positions).length ? `<h4>Positions</h4><dl>${Object.entries(c.positions).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}
        ${c.johnson ? `<h4>With or against Mayor Johnson</h4><p>${esc(c.johnson)}</p>` : ''}
        ${c.endorse && c.endorse.length ? `<h4>Endorsements</h4><p>${c.endorse.map(esc).join(' · ')}</p>` : ''}
        ${c.gaps && c.gaps.length ? `<h4>Gaps & concerns</h4><ul class="gaps">${c.gaps.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>` : ''}
        ${x.parts.length ? `<h4>How you line up</h4><ul class="align">${x.parts.map((p) => `<li class="${p.sim > 0.25 ? 'agree' : p.sim < -0.25 ? 'disagree' : 'meh'}"><b>${esc(axisName(p.ax))}:</b> ${esc(p.why || '')}</li>`).join('')}</ul>` : ''}
        ${srcList(c.sources)}
        <button class="btn ${on ? 'btn-ghost' : 'btn-primary'} btn-sm" data-choose="${c.id}">${on ? '✓ My pick' : 'Make this my pick'}</button>
      </div></details>`; }).join('')}</div>
    ${r.note ? `<p class="mute-t" style="margin-top:10px">${esc(r.note)}</p>` : ''}`;
}

function measureBody(r, ev) {
  return `<div class="measure">
    <blockquote>${esc(r.wording)}</blockquote>
    <div class="mfacts"><span class="chip mute">${r.binding ? 'Binding' : 'Advisory, not binding'}</span>${r.jurisdiction ? `<span class="chip mute">${esc(r.jurisdiction)}</span>` : ''}</div>
    ${r.sponsor ? `<p><b>Who put it here:</b> ${esc(r.sponsor)}</p>` : ''}
    <div class="yn"><div><h4>A Yes vote</h4><p>${esc(r.yesMeans)}</p></div><div><h4>A No vote</h4><p>${esc(r.noMeans)}</p></div></div>
    <div class="yn"><div><h4>For</h4><ul>${(r.for || []).map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div><div><h4>Against</h4><ul>${(r.against || []).map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div></div>
    ${srcList(r.sources)}
    <div class="seg big">${['yes', 'no', 'blank'].map((v) => `<button data-choose="${v}" class="${ev.pick === v ? 'on' : ''}">${{ yes: 'Yes', no: 'No', blank: 'Leave blank' }[v]}</button>`).join('')}</div>
  </div>`;
}

// ---------------------------------------------------------------- results
function archetype(P) {
  const u = P.u; const e = u.revenue ?? 0, s = u.safety ?? 0, ch = u.change ?? 0, f = u.federal ?? 0, sc = u.schools ?? 0;
  if (e <= -0.8 && ch <= -0.6) return ['✊', 'The Fifth Floor Loyalist', 'You like where the city has been heading: tax the big guys, fund the people, stand up to Washington. Finish the job.'];
  if (e <= -0.8 && s >= 0.8) return ['🧱', 'The Pragmatic Progressive', 'Make the corporations pay their share, but the streets need to be safe now, not after the next study.'];
  if (e <= -0.8) return ['🌊', 'The Lakefront Progressive', 'Public money for public goods, a city that stands up to Washington, and neighborhoods first.'];
  if (e >= 0.8 && ch >= 0.8) return ['🧨', 'The Outsider Fiscal Hawk', 'The budget is a five-alarm fire. You want someone from outside the building to read every line of it.'];
  if (e >= 0.8 && s >= 0.8) return ['🏡', 'The Bungalow Belt Realist', 'Taxes down, cops up, potholes filled. A city that does the basics well before it does anything else.'];
  if (sc >= 1 && e >= 0.3) return ['📚', 'The School-Budget Hawk', 'The schools have to work and the bills have to add up, and you won’t take the union’s word or City Hall’s for it.'];
  if (f <= -1.2) return ['🗽', 'The Sanctuary Stalwart', 'Chicago is a welcoming city and you want a mayor who will fight to keep it that way.'];
  if (ch >= 0.8) return ['🦟', 'The Independent Gadfly', 'Nobody owns your vote. You want a little disruption at City Hall.'];
  if (ch <= -0.8) return ['⚓', 'The Steady Hand', 'Experience matters. You’d rather fix the machine than smash it.'];
  return ['⚖️', 'The Ward-by-Ward Pragmatist', 'Somewhere in the middle, on purpose. You weigh each candidate on the issue in front of you.'];
}

// where you stand: one strip per issue, every mayoral candidate placed on it, you as the star
function standMap(P, E) {
  if (!MAYOR) return '';
  const axesShown = Object.keys(MAYOR.weights).filter((ax) => P.conf[ax]);
  if (!axesShown.length) return '';
  const pos = (v) => `${((v + 2) / 4) * 100}%`;
  const top = E.mayor.scored.filter((x) => x.max > 0).slice(0, 2).map((x) => x.c.id);
  return `<section class="stand">
    <h3><span class="star-mini">${STAR}</span> Where you stand</h3>
    <p class="fine" style="margin-top:4px">Your answers are the star. Each circle is a candidate for mayor; tap one to see why they sit there.</p>
    ${axesShown.map((ax) => {
      const pts = MAYOR.candidates.filter((c) => c.axes[ax]).map((c) => ({ c, v: c.axes[ax].v })).sort((a, b) => a.v - b.v);
      const lanes = []; // stack circles that would overlap
      for (const p of pts) { let l = 0; while ((lanes[l] || []).some((q) => Math.abs(q - p.v) < 0.45)) l++; (lanes[l] = lanes[l] || []).push(p.v); p.lane = l; }
      const h = Math.max(1, lanes.length);
      return `<div class="axis" style="--lanes:${h}">
        <div class="ax-h"><b>${esc(axisName(ax))}</b>${P.boost === ax ? '<span class="pri">your top priority</span>' : ''}</div>
        <div class="ax-track">
          <div class="ax-line"></div>
          ${pts.map((p) => `<button class="ax-dot${top.includes(p.c.id) ? ' top' : ''}" style="left:${pos(p.v)};--lane:${p.lane};--c:${p.c.color}" data-ax="${ax}" data-cid="${p.c.id}" aria-label="${esc(p.c.name)}">${esc(initials(p.c.name))}</button>`).join('')}
          <span class="ax-you" style="left:${pos(P.u[ax])}" title="You">${STAR}</span>
        </div>
        <div class="ax-ends"><span>${esc(AXES[ax].lo)}</span><span>${esc(AXES[ax].hi)}</span></div>
        <p class="ax-why" hidden></p>
      </div>`; }).join('')}
  </section>`;
}

function renderDone(celebrate) {
  const { P, E } = evaluate();
  const [emo, name, line] = archetype(P);
  const more = QUESTIONS.filter((q) => !S.answers[q.id] && !S.skipped.includes(q.id));
  const undecided = RACES.filter((r) => !E[r.id].decided);
  const ranked = MAYOR ? E.mayor.scored.filter((x) => x.max > 0) : [];
  const pick = MAYOR && E.mayor.picks[0] ? E.mayor.scored.find((x) => x.c.id === E.mayor.picks[0]) : null;
  const second = ranked.find((x) => !pick || x.c.id !== pick.c.id);
  app.innerHTML = `
  <section class="done">
    ${pick ? `<div class="hero" style="--c:${pick.c.color}">
      <div class="hero-top"><div class="kicker">Your match for mayor</div><span class="chip ${(CONF_LABEL[E.mayor.conf] || [])[1] || 'mute'}">${esc((CONF_LABEL[E.mayor.conf] || [''])[0])}</span></div>
      <div class="hero-main">${avatar(pick.c, 'xl')}<div><h2>${esc(pick.c.name)}</h2><div class="hero-pct"><b>${pick.pct ?? '—'}%</b> match${pick.c.incumbent ? ' · incumbent' : ''}</div></div></div>
      <ul class="reasons">${reasonsFor(E.mayor, P, 3).map((x) => `<li>${x}</li>`).join('')}</ul>
      ${second ? `<div class="runoff"><span>If it goes to an ${esc(ELECTION.runoffShort)} runoff, your next-best match is</span>
        <button class="runoff-c" data-cand="${second.c.id}">${avatar(second.c)}<b>${esc(second.c.name)}</b><em>${second.pct}%</em></button></div>` : ''}
      <button class="btn btn-ghost btn-sm" data-race-open="mayor">See all ${MAYOR.candidates.length} candidates, ranked →</button>
    </div>` : ''}
    <div class="arch"><span class="arch-emo">${emo}</span><div><div class="kicker">Your Chicago voter type</div><h2>${esc(name)}</h2><p>${esc(line)}</p></div></div>
    <div class="tally">
      <div><b>${S.order.length}</b><span>questions answered</span></div>
      <div><b>${MAYOR ? MAYOR.candidates.length : 0}</b><span>candidates weighed</span></div>
      <div><b>${RACES.filter((r) => E[r.id].decided).length}/${RACES.length}</b><span>races filled in</span></div>
      <div><b>${ranked.length > 1 ? `${ranked[0].pct - ranked[ranked.length - 1].pct}` : '—'}</b><span>points, best to worst match</span></div>
    </div>
    <div class="cta-row">
      <button class="btn btn-primary" id="print">🖨 Print my cheat sheet</button>
      <button class="btn btn-ghost" id="share">🔗 Copy a link to my answers</button>
      ${more.length ? `<button class="btn btn-ghost" id="more">✨ Sharpen it (${more.length} more)</button>` : ''}
      <button class="btn btn-ghost" id="undo">↶ Undo last</button>
      <button class="btn btn-ghost" id="again">Start over</button>
    </div>
    ${undecided.length ? `<p class="fine">${undecided.length} ${undecided.length > 1 ? 'races are' : 'race is'} still open: ${undecided.map((r) => esc(r.short || r.title)).join(', ')}. Tap ${undecided.length > 1 ? 'one' : 'it'} below to choose.</p>` : ''}
  </section>
  ${standMap(P, E)}
  <section class="sheet" id="sheet">
    <div class="sheet-head"><b>★ My ballot · ${esc(ELECTION.where)}</b><span>${esc(ELECTION.dateLabel)}</span></div>
    ${groups().map((g) => `<div class="sg" style="--line:${LINE[g.name]}"><h3><i></i>${esc(g.name)}</h3>${g.races.map((r, i) => sheetRow(r, E[r.id], i)).join('')}</div>`).join('')}
    <p class="fine">${esc(ELECTION.sheetNote)}</p>
  </section>`;
  $('#print').onclick = () => window.print();
  $('#share').onclick = share;
  $('#undo').onclick = back;
  $('#again').onclick = () => { if (confirm('Clear your answers and start over?')) { S = fresh(); render(); } };
  if ($('#more')) $('#more').onclick = () => { S.skipped = S.skipped.filter((id) => Q[id] && Q[id].kind); S.sharpen = true; S.phase = 'q'; render(); };
  app.querySelectorAll('[data-race]').forEach((b) => b.onclick = () => openRace(b.dataset.race));
  wireOpeners(app.querySelector('.hero') || document.createElement('div'));
  app.querySelectorAll('.ax-dot').forEach((b) => b.onclick = () => {
    const c = MAYOR.candidates.find((x) => x.id === b.dataset.cid); const ax = b.dataset.ax;
    const box = b.closest('.axis'); const p = box.querySelector('.ax-why');
    const same = p.dataset.cid === c.id && !p.hidden;
    box.querySelectorAll('.ax-dot').forEach((d) => d.classList.toggle('on', !same && d === b));
    p.hidden = same; p.dataset.cid = c.id;
    p.innerHTML = `<b style="color:${c.color}">${esc(c.name)}</b>: ${esc(c.axes[ax].why)} <button class="link" data-cand="${c.id}">Full profile →</button>`;
    p.querySelector('[data-cand]').onclick = () => openRace('mayor', c.id);
  });
  if (celebrate) { window.scrollTo({ top: 0 }); confetti(); }
}

function sheetRow(r, ev, i) {
  const d = `style="animation-delay:${Math.min(i, 30) * 40}ms"`;
  if (r.kind === 'measure') {
    return `<div class="srow" data-race="${r.id}" ${d}><div class="soff">${esc(r.short || r.title)}</div>
      <div class="spick">${ev.pick === 'yes' || ev.pick === 'no' ? `<span class="oval">${ev.pick === 'yes' ? 'Yes' : 'No'}</span>` : '<span class="mute-t">Blank</span>'}</div></div>`;
  }
  const picks = ev.picks.map((id) => r.candidates.find((c) => c.id === id));
  return `<div class="srow" data-race="${r.id}" ${d}><div class="soff">${esc(r.title)}</div>
    <div class="spick">${picks.length ? picks.map((c) => `<span class="oval">${c.ballot ?? '●'}</span>${esc(c.name)}`).join('<br>') : '<span class="mute-t">Blank</span>'}</div></div>`;
}

function share() {
  const a = S.order.map((id) => `${id}.${S.answers[id].opt}`).join(',');
  const d = Object.entries(S.direct).map(([k, v]) => `${k}.${v[0]}`).join(',');
  const url = `${location.origin}${location.pathname}#a=${a}${d ? `&d=${d}` : ''}`;
  const ok = () => toastText('Link copied. It carries your answers, not your name.');
  if (navigator.clipboard) navigator.clipboard.writeText(url).then(ok, () => prompt('Copy this link:', url));
  else prompt('Copy this link:', url);
}

function fromHash() {
  const h = new URLSearchParams(location.hash.slice(1)); const a = h.get('a'); if (!a) return;
  const st = fresh();
  for (const pair of a.split(',')) { const [id, opt] = pair.split('.'); if (Q[id] && Q[id].options.some((o) => o.id === opt)) { st.order.push(id); st.answers[id] = { opt }; } }
  for (const pair of (h.get('d') || '').split(',').filter(Boolean)) { const [id, v] = pair.split('.'); if (RACE[id]) st.direct[id] = v === 'y' ? 'yes' : 'no'; }
  if (!st.order.length) return;
  st.hist = st.order.slice(); st.phase = 'done'; st.lightningDone = true; S = st;
  history.replaceState(null, '', location.pathname);
}

// ---------------------------------------------------------------- delight
function burst(x, y, n = 9) {
  if (reduced) return;
  const b = document.createElement('div'); b.className = 'burst'; b.style.left = `${x}px`; b.style.top = `${y}px`;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, d = 34 + Math.random() * 40;
    b.insertAdjacentHTML('beforeend', `<svg style="--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px"><use href="#star"/></svg>`);
  }
  document.body.append(b); setTimeout(() => b.remove(), 800);
}
function burstAt(el, n) { const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, n); }

// six-pointed stars in flag red and lake blue, raining down once at the reveal
function confetti() {
  if (reduced) return;
  const cv = $('#confetti'); const ctx = cv.getContext('2d'); const dpr = Math.min(2, devicePixelRatio || 1);
  const W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr;
  const cols = ['#e4002b', '#41b6e6', '#e4002b', '#b3ddf2', '#ffffff'];
  const ps = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: -Math.random() * H * 0.6, r: (6 + Math.random() * 9) * dpr,
    vy: (2 + Math.random() * 3) * dpr, vx: (Math.random() - 0.5) * 2 * dpr, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.2, c: cols[Math.floor(Math.random() * cols.length)] }));
  const star = (p) => {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.beginPath();
    for (let i = 0; i < 12; i++) { const rad = i % 2 ? p.r * 0.42 : p.r; const t = -Math.PI / 2 + i * Math.PI / 6; ctx.lineTo(rad * Math.cos(t), rad * Math.sin(t)); }
    ctx.closePath(); ctx.fillStyle = p.c; ctx.fill(); if (p.c === '#ffffff') { ctx.strokeStyle = '#41b6e6'; ctx.lineWidth = dpr; ctx.stroke(); } ctx.restore();
  };
  const t0 = performance.now();
  (function frame(t) {
    ctx.clearRect(0, 0, W, H);
    for (const p of ps) { p.x += p.vx; p.y += p.vy; p.a += p.va; star(p); }
    if (t - t0 < 3800) requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
  })(t0);
}

let toastTimer;
function toastText(t) {
  const el = $('#toast'); el.textContent = t; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

// ---------------------------------------------------------------- chrome
function initTheme() {
  let t = null; try { t = localStorage.getItem(THEME_KEY); } catch (e) { /* */ }
  if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
  const b = $('#themeToggle'); b.textContent = t === 'dark' ? '☀️' : '🌙';
  b.onclick = () => {
    const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = n; b.textContent = n === 'dark' ? '☀️' : '🌙';
    try { localStorage.setItem(THEME_KEY, n); } catch (e) { /* */ }
  };
}

$('#ballotBtn').onclick = () => (document.body.classList.contains('sheet-open') ? closeBallotSheet() : openBallotSheet());
$('#scrim').onclick = closeBallotSheet;
$('#homeLink').onclick = (e) => { e.preventDefault(); S.phase = 'intro'; render(); };
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (dlg.open) { e.preventDefault(); dlg.close(); return; } closeBallotSheet(); }
  if (S.phase === 'q' && !dlg.open && /^[a-g1-7]$/i.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
    const k = e.key.toLowerCase(); const i = /\d/.test(k) ? Number(k) - 1 : 'abcdefg'.indexOf(k);
    const b = app.querySelectorAll('.opt')[i]; if (b) b.click();
  }
});
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

initTheme();
fromHash();
render();

// for the smoke test
window.__voter = { evaluate, nextStep, RACES, QUESTIONS, get state() { return S; } };
