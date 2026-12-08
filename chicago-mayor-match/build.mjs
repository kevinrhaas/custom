// Builds site/chicago-mayor-match/js/data.js from the cited research in research/*.json
// plus the layout below (races in ballot order and which survey axes each
// office actually touches).
//
//   node chicago-mayor-match/build.mjs
//
// The research files carry every source URL; nothing here adds a claim about a
// candidate. What this file adds is editorial and says so: the axis weights
// per office, and how a Yes on each ballot question reads on the survey axes.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const R = (f) => JSON.parse(readFileSync(join(here, 'research', f), 'utf8'));
const mayor = R('mayor.json');
const city = R('city.json');

export const ELECTION = {
  dateLabel: 'Tuesday, February 23, 2027',
  where: 'Ward 30 · Precinct 04',
  runoffShort: 'April 6',
  pitch: 'Chicago picks a mayor in February. About six quick scenarios, and the whole field lines up against your answers as you go, live. Clerk, treasurer, your alderperson and the citywide ballot questions fill in along the way, and every match shows you which answer put it there.',
  note: 'The city election is nonpartisan: no party labels and no primaries. If no one wins more than half the vote for mayor, the top two meet in an April 6, 2027 runoff. Several candidates’ petitions are still being challenged at the Board of Elections, so the field can shrink before ballots are printed.',
  sheetNote: 'Made with Chicago Mayor Match. Ballot order is set by the Board of Elections after petition challenges, so look for your picks by name. Illinois lets you bring notes into the booth.',
  asOf: mayor.generated || city.generated,
};

export const AXES = {
  revenue: { name: 'The budget', lo: 'New revenue from corporations and the wealthy', hi: 'Cut spending, no new taxes' },
  safety: { name: 'Public safety', lo: 'Prevention and treatment first', hi: 'More police, enforcement first' },
  federal: { name: 'Immigration & Washington', lo: 'Fight federal enforcement hard', hi: 'Cooperate with ICE' },
  schools: { name: 'Schools', lo: 'With the teachers union, invest and borrow', hi: 'Independent, fiscal discipline, choice' },
  change: { name: 'Who runs City Hall', lo: 'Continue the current agenda', hi: 'Outsider shake-up' },
  build: { name: 'Housing & development', lo: 'Tenants and neighbors first, go slow', hi: 'Build more, cut red tape' },
};

// Ballot layout, in ballot order.
const LAYOUT = [
  { id: 'mayor', group: 'Mayor', title: 'Mayor', short: 'Mayor', es: 'Alcalde', src: mayor, importance: 2,
    weights: { revenue: 1, safety: 1, federal: 0.8, schools: 0.8, change: 0.8, build: 0.7 },
    note: 'Ballot order is drawn after petition challenges are settled; candidates are listed here by how well they match you.' },
  { id: 'clerk', group: 'Citywide offices', title: 'City Clerk', short: 'Clerk', es: 'Secretario Municipal', src: city,
    weights: { change: 0.6, federal: 0.4, revenue: 0.3 } },
  { id: 'treasurer', group: 'Citywide offices', title: 'City Treasurer', short: 'Treasurer', es: 'Tesorero Municipal', src: city,
    weights: { revenue: 0.8, change: 0.8, schools: 0.3 } },
  { id: 'alderman-30', group: 'Your ward', title: 'Alderperson, 30th Ward', short: '30th Ward alderperson', es: 'Concejal, Distrito 30', src: city,
    weights: { revenue: 1, safety: 1, federal: 0.8, build: 0.8, change: 0.6, schools: 0.4 }, importance: 1.2 },
];

// Citywide ballot questions. `yes` (editorial) says how a Yes vote reads on the
// survey axes, so the reason line under each pick reads as plain English;
// `lightning` questions don't map onto any axis and are asked directly.
const MEASURES = [
  { match: /monument/i, id: 'q-monument', short: 'Music & arts monument', lightning: true,
    lightningAsk: 'Should the City create a permanent monument celebrating Chicago’s global contributions to music and the arts? (Advisory.)' },
  { match: /legal counsel/i, id: 'q-council-counsel', short: 'Council’s own lawyers', lightning: true,
    lightningAsk: 'Should the City Council get its own independent, fully funded legal counsel, separate from the mayor’s Law Department? (Advisory.)' },
  { match: /debt/i, id: 'q-agency-debt', short: 'Withhold funds over unpaid debts', lightning: true,
    lightningAsk: 'Should the City withhold funding from CPS, CHA, the Park District, City Colleges and the CTA if they don’t enforce repayment plans for debts their employees owe the City? (Advisory.)' },
];

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function axes(a) {
  const out = {};
  for (const [k, v] of Object.entries(a || {})) {
    if (v == null) continue;
    const val = typeof v === 'object' ? v.v : v;
    if (val == null || Number.isNaN(Number(val))) continue;
    out[k] = { v: Number(val), why: (typeof v === 'object' && v.why) || '' };
  }
  return out;
}

const NONE = /^(not found|no evidence( found)?)\.?$/i;
function cleanPositions(p) {
  const out = {};
  for (const [k, v] of Object.entries(p || {})) {
    if (!v || NONE.test(String(v).trim())) continue;
    out[k.replace(/_/g, ' ')] = String(v);
  }
  return out;
}

const arr = (x) => (Array.isArray(x) ? x : x ? [x] : []).filter((s) => s && !NONE.test(String(s).trim()));
const srcs = (x) => arr(x).filter((s) => s.url && /^https?:/.test(s.url)).map((s) => ({ title: s.title || '', url: s.url }));

// Names as voters know them (the research spells them as filed).
const titleCase = (n) => (n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[\s"“(-])([a-z])/g, (m, a, b) => a + b.toUpperCase()) : n);
const SHORT = { 'William J. (Bill) Quinlan': 'Quinlan', 'Juritzy "Judy" Velez': 'Velez' };
const shortName = (n) => SHORT[n] || n.replace(/["“][^"”]*["”]\s*/g, '').replace(/,?\s+(Jr\.?|Sr\.?|II|III|IV)$/i, '').trim().split(/\s+/).slice(-1)[0];
const OFF = /removed|withdr|struck|off the ballot|disqualif|dropped/i;
// Short status chips from the research's longer status notes.
const statusChip = (s) => (/objection pending|challenged/i.test(s || '') && !/no objection/i.test(s || '') ? 'Petition challenged' : '');
// One-line role tags for the leaderboard (each restates the cited bio).
const TAG = {
  'Brandon Johnson': 'Mayor since 2023', 'Alexi Giannoulias': 'Illinois Secretary of State', 'Susana Mendoza': 'Illinois Comptroller',
  'Mike Quigley': 'U.S. Representative', 'Maria Pappas': 'Cook County Treasurer', 'Willie Wilson': 'Businessman',
  'Matt Brewer': 'Attorney, former CHA board chair', 'George Cardenas': 'Board of Review commissioner', 'John Kelly': 'Lobbyist and businessman',
  'Joe Holberg': 'Entrepreneur', 'Lisa Nee': 'Cardiologist', 'Danielle Carter-Walters': 'Activist, Chicago Flips Red',
  'Zoe Ma': 'Cook County Green Party chair', 'William J. (Bill) Quinlan': 'Attorney', 'Anna M. Valencia': 'City Clerk since 2017',
  'Melissa Conyears-Ervin': 'City Treasurer since 2019', 'Bruce Leon': 'Businessman', 'Ruth Cruz': 'Alderperson since 2023',
  'Juritzy "Judy" Velez': 'Small-business owner',
};
const SCORED_MIN = 2;   // fewer scored issues than this and a candidate isn't matched, just listed

function candidate(c, i) {
  const name = titleCase(c.name);
  return {
    id: slug(name), name, short: shortName(name), order: i, ballot: c.ballot ?? null,
    incumbent: !!c.incumbent, status: statusChip(c.status), tag: TAG[c.name] || c.tag || '',
    thin: Object.keys(axes(c.axes)).length < SCORED_MIN || undefined,
    bio: c.bio || '', quals: c.qualifications || '', positions: cleanPositions(c.positions),
    johnson: c.johnson || '', endorse: arr(c.endorsements), gaps: arr(c.gaps), axes: axes(c.axes), sources: srcs(c.sources),
  };
}

const RACES = [];
for (const L of LAYOUT) {
  const race = L.src.races.find((r) => r.id === L.id);
  if (!race) throw new Error(`no research for ${L.id}`);
  const live = race.candidates.filter((c) => !OFF.test(c.status || ''));
  const list = live.map((c) => ({ c, last: titleCase(c.name).replace(/,?\s+(Jr\.?|Sr\.?|II|III|IV)$/i, '').split(/\s+/).slice(-1)[0] }))
    .sort((a, b) => (a.c.ballot ?? 999) - (b.c.ballot ?? 999) || a.last.localeCompare(b.last)).map((x) => x.c);
  for (const c of list) if (!srcs(c.sources).length) throw new Error(`${L.id}: ${c.name} has no sources`);
  RACES.push({ id: L.id, group: L.group, title: L.title, short: L.short, es: L.es, kind: 'pick', voteFor: 1,
    context: race.context || '', note: L.note || '', weights: L.weights, importance: L.importance || 1,
    candidates: list.map(candidate) });
}
for (const M of MEASURES) {
  const m = (city.questions || []).find((q) => M.match.test(`${q.title} ${q.wording}`));
  if (!m) { console.warn(`no research for ballot question ${M.id}; skipped`); continue; }
  RACES.push({ id: M.id, group: 'Ballot questions', kind: 'measure', title: m.title, short: M.short,
    jurisdiction: m.jurisdiction || 'City of Chicago', wording: m.wording, binding: !!m.binding,
    sponsor: m.sponsor || '', yesMeans: m.yes_means || '', noMeans: m.no_means || '', for: arr(m.for), against: arr(m.against),
    yes: M.yes || (M.lightning ? {} : axes(m.yes_axes)), lightning: !!M.lightning, lightningAsk: M.lightningAsk || m.wording, sources: srcs(m.sources) });
}

const out = `// GENERATED by chicago-mayor-match/build.mjs from chicago-mayor-match/research/*.json. Do not edit by hand.
export const ELECTION = ${JSON.stringify(ELECTION, null, 1)};
export const AXES = ${JSON.stringify(AXES, null, 1)};
export const RACES = ${JSON.stringify(RACES)};
`;
const target = join(here, '..', 'site', 'chicago-mayor-match', 'js', 'data.js');
writeFileSync(target, out);
const m = RACES.find((r) => r.id === 'mayor');
console.log(`wrote ${target}: ${RACES.length} races, ${m.candidates.length} for mayor, ${(out.length / 1024).toFixed(0)} KB`);
for (const r of RACES.filter((x) => x.kind === 'pick')) {
  for (const c of r.candidates) {
    const n = Object.keys(c.axes).length;
    if (n < 2) console.warn(`  ${r.id}: ${c.name} has only ${n} scored axes`);
  }
}
