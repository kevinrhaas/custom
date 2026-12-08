// Builds site/chicago-mayor/js/data.js from the cited research in research/*.json
// plus the ballot layout below (races in ballot order, names as filed, the order the
// Board of Elections lists them in, and which survey axes each office touches).
//
//   node chicago-mayor/build.mjs
//
// The research files carry every source URL; nothing here adds a claim about a
// candidate. What this file adds is editorial and says so: the axis weights per
// office and the ballot order taken from the Board's list.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const R = (f) => JSON.parse(readFileSync(join(here, 'research', f), 'utf8'));
const files = ['mayor_a.json', 'mayor_b.json', 'mayor_c.json', 'citywide.json'].map(R);
const citywide = files[3];
const ALL = files.flatMap((f) => f.candidates);

const BOARD_LIST = {
  title: 'Chicago Board of Election Commissioners: Candidate Filings in Ballot Order, Feb. 23, 2027 (status as of Nov. 25, 2026)',
  url: 'https://cboeprod.blob.core.usgovcloudapi.net/prod/2026-11/Candidate%20List_20261125-2.pdf',
};

export const ELECTION = {
  dateLabel: 'Tuesday, February 23, 2027',
  runoffLabel: 'Tuesday, April 6, 2027',
  precinct: 'Ward 30',
  ballotStyle: 'Chicago municipal election (nonpartisan)',
  districts: 'Mayor · City Clerk · City Treasurer · 30th Ward Alderperson',
  asOf: 'December 8, 2026',
  certify: 'December 17, 2026',
  dates: citywide.election,
  boardList: BOARD_LIST,
};

export const AXES = {
  econ: { name: 'Taxes & spending', lo: 'New revenue (like a head tax) to fund services', hi: 'Cut spending, no new taxes' },
  safety: { name: 'Public safety', lo: 'Prevention and reform first', hi: 'Enforcement and more police first' },
  federal: { name: 'Immigration & Washington', lo: 'Resist federal immigration enforcement', hi: 'Cooperate with ICE' },
  union: { name: 'Schools & the CTU', lo: 'Aligned with the teachers union', hi: 'Independent of the union, fiscal discipline, choice' },
  change: { name: 'Experience vs. shake-up', lo: 'Continuity and experience', hi: 'Outsider, shake things up' },
  growth: { name: 'Housing & development', lo: 'Protect neighborhoods, ward control', hi: 'Build much more housing, density near transit' },
};

// Ballot layout. `order` is the Board's Nov. 25, 2026 ballot-order list (names as filed);
// candidates the Board removed are kept, unnumbered, so the record shows them.
const LAYOUT = [
  { id: 'mayor', group: 'Mayor', title: 'Mayor', short: 'Mayor', es: 'Alcalde', office: 'mayor', importance: 1.6, runoff: true,
    order: ['John Kelly', 'Alexi Giannoulias', 'Matt Brewer', 'Willie L. Wilson', 'Mike Quigley', 'Brandon Johnson', 'Susana A. Mendoza',
      'Lisa Nee', 'William J. Quinlan', 'John Kitover', 'Maria Pappas', 'Joe Holberg', 'Zoe X. Ma', 'Danielle Carter-Walters',
      'George A. Cardenas', 'Jessica "Jesse" Maronto'],
    weights: { econ: 1, safety: 1, federal: 0.8, union: 0.8, change: 0.7, growth: 0.6 },
    context: 'The mayor runs city government: the roughly $17 billion budget, the police and fire departments, and appointments to the school, transit and park boards. The race is nonpartisan, and if nobody wins more than half the vote on February 23, the top two meet in a runoff on April 6. Sixteen people filed; the Board of Elections removed two, and most of the rest face petition objections that the Board must settle before it certifies the ballot (by December 17).' },
  { id: 'clerk', group: 'Citywide offices', title: 'City Clerk', short: 'City Clerk', es: 'Secretario Municipal', office: 'clerk',
    order: ['Anna M. Valencia'], weights: { change: 0.8, federal: 0.3, union: 0.2 }, context: citywide.races.clerk.context, sources: citywide.races.clerk.sources },
  { id: 'treasurer', group: 'Citywide offices', title: 'City Treasurer', short: 'City Treasurer', es: 'Tesorero Municipal', office: 'treasurer',
    order: ['Melissa Conyears-Ervin', 'Bruce Leon'], weights: { econ: 0.8, change: 0.9, federal: 0.3, union: 0.3 },
    context: citywide.races.treasurer.context, sources: citywide.races.treasurer.sources },
  { id: 'alderman-30', group: '30th Ward', title: 'Alderperson, 30th Ward', short: 'Alderperson (30th)', es: 'Concejal, Distrito 30', office: 'alderman-30',
    order: ['Ruth Cruz', 'Juritzy "Judy" Velez'], weights: { econ: 0.8, safety: 0.9, federal: 0.6, union: 0.5, change: 0.6, growth: 0.8 },
    context: citywide.races['alderman-30'].context, sources: citywide.races['alderman-30'].sources },
];

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const norm = (s) => slug(s.replace(/"[^"]*"/g, ''));

function axes(a) {
  const out = {};
  for (const [k, v] of Object.entries(a || {})) {
    if (v == null || !AXES[k]) continue;
    const val = typeof v === 'object' ? v.v : v;
    if (val == null || Number.isNaN(Number(val))) continue;
    out[k] = { v: Number(val), why: (typeof v === 'object' && v.why) || '' };
  }
  return out;
}
const POS = { budget_and_taxes: 'Budget & taxes', public_safety: 'Public safety', immigration_and_federal: 'Immigration & Washington',
  schools_and_cps: 'Schools & CPS', housing_and_development: 'Housing & development', transit_and_cta: 'Transit & the CTA',
  ethics_and_governance: 'Ethics & governance', other: 'Other' };
function cleanPositions(p) {
  const out = {};
  for (const [k, v] of Object.entries(p || {})) {
    if (!v || /^not found\.?$/i.test(String(v).trim())) continue;
    out[POS[k] || k.replace(/_/g, ' ')] = String(v);
  }
  return out;
}
const arr = (x) => (Array.isArray(x) ? x : x ? [x] : []).filter((s) => s && !/^not found\.?$/i.test(String(s).trim()));
const srcs = (x) => arr(x).filter((s) => s.url && /^https:/.test(s.url)).map((s) => ({ title: s.title || '', url: s.url }));

const SHORT = { 'Juritzy "Judy" Velez': 'Velez', 'Jessica "Jesse" Maronto': 'Maronto', 'Danielle Carter-Walters': 'Carter-Walters',
  'Melissa Conyears-Ervin': 'Conyears-Ervin' };
const shortName = (n) => SHORT[n] || n.replace(/,?\s+(Jr\.?|Sr\.?|II|III)$/, '').split(' ').slice(-1)[0];
const initials = (n) => n.replace(/"[^"]*"/g, '').split(/\s+/).filter((w) => /^[A-Z]/.test(w) && !/^[A-Z]\.$/.test(w)).map((w) => w[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('');

const STATUS = { challenged: 'Petition challenged', removed: 'Removed from the ballot', withdrawn: 'Withdrew', filed: 'Filed, no challenge', 'on ballot': 'On the ballot' };

const RACES = [];
for (const L of LAYOUT) {
  let n = 0;
  const cands = L.order.map((name) => {
    const c = ALL.find((x) => x.office === L.office && norm(x.name) === norm(name))
      || ALL.find((x) => x.office === L.office && norm(x.name).split('-').pop() === norm(name).split('-').pop());
    if (!c) throw new Error(`${L.id}: no research for ${name}`);
    const st = c.ballot_status || {};
    const removed = st.status === 'removed' || st.status === 'withdrawn';
    return {
      id: slug(name), name, short: shortName(name), mark: initials(name), ballot: removed ? null : ++n,
      party: 'NP', partyName: '', incumbent: !!c.incumbent, role: c.current_role || '',
      status: st.status || 'filed', statusLabel: STATUS[st.status] || st.status || '', statusDetail: st.detail || '', statusSources: srcs(st.sources),
      bio: c.bio || '', quals: c.qualifications || '', positions: cleanPositions(c.positions), money: c.money && !/^not found/i.test(c.money) ? c.money : '',
      endorse: arr(c.endorsements), gaps: arr(c.gaps), concerns: arr(c.concerns), axes: axes(c.axes), sources: srcs(c.sources),
      withdrawn: removed ? `${STATUS[st.status]}. ${st.detail || ''}`.trim() : undefined,
    };
  });
  RACES.push({ id: L.id, group: L.group, title: L.title, short: L.short, es: L.es, kind: 'pick', voteFor: 1, context: L.context || '',
    contextSources: L.sources ? srcs(L.sources) : [BOARD_LIST], writeIn: false, runoff: !!L.runoff,
    weights: L.weights, partyWeight: 0, importance: L.importance || 1, candidates: cands });
}

// every research claim of a removed candidate is kept, but nobody is unaccounted for
const used = new Set(RACES.flatMap((r) => r.candidates.map((c) => norm(c.name))));
const extra = ALL.filter((c) => !RACES.some((r) => r.candidates.some((x) => norm(x.name) === norm(c.name) || norm(x.name).split('-').pop() === norm(c.name).split('-').pop())));
if (extra.length) throw new Error(`research has candidates not on the layout: ${extra.map((c) => c.name).join(', ')}`);

const out = `// GENERATED by chicago-mayor/build.mjs from chicago-mayor/research/*.json. Do not edit by hand.
export const ELECTION = ${JSON.stringify(ELECTION, null, 1)};
export const AXES = ${JSON.stringify(AXES, null, 1)};
export const RACES = ${JSON.stringify(RACES)};
`;
const target = join(here, '..', 'site', 'chicago-mayor', 'js', 'data.js');
writeFileSync(target, out);
const nC = RACES.reduce((a, r) => a + r.candidates.length, 0);
const nS = RACES.reduce((a, r) => a + r.candidates.reduce((b, c) => b + c.sources.length + c.statusSources.length, 0), 0);
console.log(`wrote ${target}: ${RACES.length} races, ${nC} candidate records, ${nS} candidate citations, ${(out.length / 1024).toFixed(0)} KB (${used.size} names)`);
