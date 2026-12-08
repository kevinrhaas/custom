// The survey. Each question is a scenario that measures one or two of the
// axes in data.js (AXES). `set` places the voter on an axis, -2..+2, with the
// same sign convention the candidates are scored on; `[v, w]` is a value at
// partial weight. Each question has two or three variants (one is picked at
// random per session) and the option order runs one way or the other, so no
// two runs read quite alike. The engine in app.js picks the next question by
// how much it could still split the leaders, and stops as soon as more
// questions would not change the ballot.

export const QUESTIONS = [
  {
    id: 'revenue', emoji: '💸', topic: 'The budget hole', axes: ['revenue'], line: 'var(--red)',
    variants: [
      { title: 'It’s budget season and the city is short hundreds of millions of dollars. Again.',
        scenario: 'Every option on the table makes somebody mad. You’re the mayor. What do you put first?' },
      { title: 'A big employer wants to move 2,000 jobs to the Loop. The catch: Chicago is debating a per-employee tax on large companies.',
        scenario: 'Supporters say big business should pay its share of city services. Opponents say it pushes jobs to the suburbs. Where are you?',
        labels: { a: 'Pass it. Big companies can afford a few dollars per worker, and the city needs the money.', b: 'A small one, paired with real cuts. Everyone gives a little.',
          c: 'Drop it. Find the money inside City Hall first.', d: 'Kill it and cut taxes. Chicago needs every employer it can get.' } },
      { title: 'Twelve friends, one long table on Randolph Street, and the check just landed.',
        scenario: 'Nothing about taxes here. Just tell us what you’d honestly do.',
        labels: { a: 'Whoever earns the most covers more. That’s what friends are for.', b: 'Split it evenly and round up the tip.',
          c: 'Everyone pays for what they ordered.', d: 'Everyone pays for what they ordered, and I skip the appetizers I didn’t ask for.' } },
    ],
    options: [
      { id: 'a', label: 'New revenue from corporations and the wealthy, so neighborhoods keep their services.',
        short: 'make corporations and the wealthy pay more', set: { revenue: -2 } },
      { id: 'b', label: 'A mix: some new revenue, some cuts, no one group carries it all.',
        short: 'a balanced mix of revenue and cuts', set: { revenue: -0.4 } },
      { id: 'c', label: 'Audit everything and cut first. No new taxes until City Hall proves it’s lean.',
        short: 'cut and audit before any new tax', set: { revenue: 1.2 } },
      { id: 'd', label: 'Cut spending and headcount hard. Taxes are already driving people out.',
        short: 'cut spending hard, no new taxes', set: { revenue: 2 } },
    ],
  },
  {
    id: 'safety', emoji: '🚨', topic: 'Public safety', axes: ['safety'], line: 'var(--blue)',
    variants: [
      { title: 'Three carjackings near your block this month. The neighborhood group chat wants answers.',
        scenario: 'Your neighbors are angry and scared. What do you want the next mayor to do first?' },
      { title: 'A hot July weekend is coming, the kind that used to make the national news.',
        scenario: 'You have one extra $50 million to spend before Memorial Day. Where does it go?',
        labels: { a: 'Violence interrupters, summer jobs and mental-health responders in the hardest-hit blocks.', b: 'Split it: some for prevention, some for detectives to solve more shootings.',
          c: 'Mostly to CPD: overtime, detectives, more officers on the street.', d: 'All of it to police: hire, deploy, enforce. Order first.' } },
    ],
    options: [
      { id: 'a', label: 'Prevention first: violence interrupters, youth jobs, mental-health responders. Arrests alone don’t fix it.',
        short: 'prevention and treatment first', set: { safety: -2 } },
      { id: 'b', label: 'Both: prevention programs plus more detectives to actually solve cases.',
        short: 'prevention plus more detectives', set: { safety: -0.3 } },
      { id: 'c', label: 'More police on the street now, and fix the department’s morale.',
        short: 'more police on the street', set: { safety: 1.3 } },
      { id: 'd', label: 'Enforcement first, every time. Hire more officers and back them up.',
        short: 'enforcement first, hire more officers', set: { safety: 2 } },
    ],
  },
  {
    id: 'federal', emoji: '🗽', topic: 'Washington comes to town', axes: ['federal'], line: 'var(--purple)',
    variants: [
      { title: 'Federal immigration agents are back in Brighton Park, like the 2025 Midway Blitz surge.',
        scenario: 'Videos are everywhere, schools are calling parents, and the White House is talking about the National Guard. What should the mayor do?' },
      { title: 'A neighbor on your street is detained by ICE on her way to work.',
        scenario: 'Her kids are at Lane Tech. People on the block want to know whose side City Hall is on.' },
    ],
    options: [
      { id: 'a', label: 'Fight it with everything: sue, keep CPD far away from ICE, close city property to agents.',
        short: 'fight federal immigration enforcement hard', set: { federal: -2 } },
      { id: 'b', label: 'Protect residents and keep the welcoming-city law, but keep the temperature down with Washington.',
        short: 'keep the welcoming-city law, lower the temperature', set: { federal: -0.8 } },
      { id: 'c', label: 'Work with the feds on people charged with serious crimes; stay out of the rest.',
        short: 'cooperate on serious criminals only', set: { federal: 0.8 } },
      { id: 'd', label: 'Cooperate fully. Immigration law is federal law, and fighting it costs the city money.',
        short: 'cooperate fully with federal enforcement', set: { federal: 2 } },
    ],
  },
  {
    id: 'schools', emoji: '🍎', topic: 'The schools', axes: ['schools'], line: 'var(--green)',
    variants: [
      { title: 'CPS is short hundreds of millions, and the plan on the table is to borrow to cover it.',
        scenario: 'The Chicago Teachers Union says the schools have been starved for decades. Critics say borrowing for day-to-day costs is how cities go broke.' },
      { title: 'Your sister has a kid starting kindergarten next fall.',
        scenario: 'She asks what the next mayor should do about Chicago Public Schools. What do you tell her?',
        labels: { a: 'Back the teachers: fully fund the neighborhood schools, even if it takes borrowing.', b: 'Fund the schools, but hold the line on long-term borrowing.',
          c: 'The mayor should be independent of the union and get the books in order first.', d: 'Fix the finances and give families real choices: charters, selective schools, whatever works.' } },
    ],
    options: [
      { id: 'a', label: 'Stand with the teachers: invest in every neighborhood school, borrow if needed.',
        short: 'stand with the teachers union and invest', set: { schools: -2 } },
      { id: 'b', label: 'Fund the schools, but no long-term borrowing for operating costs.',
        short: 'fund schools without risky borrowing', set: { schools: 0 } },
      { id: 'c', label: 'A mayor independent of the union, and a budget that balances.',
        short: 'independent of the union, balance the budget', set: { schools: 1.3 } },
      { id: 'd', label: 'Fiscal discipline and more school choice. Money should follow the kids.',
        short: 'fiscal discipline and school choice', set: { schools: 2 } },
    ],
  },
  {
    id: 'change', emoji: '🔧', topic: 'Who runs City Hall', axes: ['change'], line: 'var(--orange)',
    variants: [
      { title: 'The fifth floor of City Hall is hiring. Who gets the job?',
        scenario: 'Forget names for a second. What kind of person do you want running Chicago for the next four years?' },
      { title: 'Your building’s boiler has been acting up for four years.',
        scenario: 'Do you keep the super who knows its quirks, call the big contractor, or rip it out and start over?',
        labels: { a: 'Keep the super. He knows the building and the fix is almost done.', b: 'Call the contractor who’s done a hundred buildings like this one.',
          c: 'A new super with fresh eyes, someone who grew up on the block.', d: 'Rip it out. Whatever we’ve been doing isn’t working.' } },
    ],
    options: [
      { id: 'a', label: 'Four more years. Let the current agenda finish what it started.',
        short: 'keep the current agenda going', set: { change: -2 } },
      { id: 'b', label: 'A seasoned pro who has run something big in government.',
        short: 'a seasoned government pro', set: { change: 0 } },
      { id: 'c', label: 'A fresh face from the neighborhoods or the City Council.',
        short: 'a fresh face', set: { change: 1.2 } },
      { id: 'd', label: 'Someone from completely outside politics. Shake the whole place up.',
        short: 'an outsider who shakes things up', set: { change: 2 } },
    ],
  },
  {
    id: 'build', emoji: '🏗️', topic: 'Housing & your block', axes: ['build'], line: 'var(--brown)',
    variants: [
      { title: 'A developer wants to put a six-story, 80-unit building next to the Blue Line stop near you.',
        scenario: 'Rents are up. Some neighbors say it’ll bring traffic and change the block. What do you say at the community meeting?' },
      { title: 'Rents in your neighborhood jumped again this year.',
        scenario: 'Your landlord just raised yours 12%. What should the city do about it?',
        labels: { a: 'Protect tenants: limit rent hikes, stop displacement, give neighbors a say over every big project.', b: 'Affordable-housing requirements on new buildings, and help for longtime residents.',
          c: 'Build a lot more housing near transit; supply is the fix.', d: 'Get out of the way: cut the zoning rules and permit delays so builders can build.' } },
    ],
    options: [
      { id: 'a', label: 'Slow down. Neighbors and tenants should decide, and longtime residents come first.',
        short: 'protect tenants and neighbors first', set: { build: -2 } },
      { id: 'b', label: 'Yes, if it includes real affordable units and local hiring.',
        short: 'build, with affordability requirements', set: { build: -0.5 } },
      { id: 'c', label: 'Yes. Chicago needs more homes near transit, and fast.',
        short: 'build more homes near transit', set: { build: 1.3 } },
      { id: 'd', label: 'Yes, and cut the red tape so the next ten get built too.',
        short: 'cut red tape and build', set: { build: 2 } },
    ],
  },
  {
    id: 'transit', emoji: '🚇', topic: 'The CTA', axes: ['revenue', 'build'], line: 'var(--sky)',
    variants: [
      { title: 'Your train is late, the car smells, and fares just went up.',
        scenario: 'Springfield rescued transit with new money and a new regional authority. What should the mayor push for now?' },
    ],
    options: [
      { id: 'a', label: 'More service and cheaper fares, paid for by taxing those who can afford it.',
        short: 'more transit service, paid by new revenue', set: { revenue: [-2, 0.5], build: [-0.5, 0.3] } },
      { id: 'b', label: 'Safety and reliability first; spend what we have better.',
        short: 'fix CTA safety and reliability with what we have', set: { revenue: [0.6, 0.5] } },
      { id: 'c', label: 'Build dense housing and jobs around the stations so riders come back.',
        short: 'build density around stations', set: { build: [1.8, 0.6] } },
      { id: 'd', label: 'Cut the bureaucracy before anyone gets another dollar.',
        short: 'cut transit bureaucracy first', set: { revenue: [1.8, 0.6] } },
    ],
  },
  {
    id: 'priority', emoji: '⭐', topic: 'What matters most', axes: [], kind: 'priority', line: 'var(--red)',
    variants: [
      { title: 'If the next mayor could fix just one thing, what should it be?',
        scenario: 'This one doesn’t move you left or right. It makes the issue you pick count for more in your match.' },
    ],
    options: [
      { id: 'safety', label: 'Make my neighborhood safe.', short: 'safety first', boost: 'safety' },
      { id: 'revenue', label: 'Fix the budget without wrecking city services.', short: 'the budget first', boost: 'revenue' },
      { id: 'schools', label: 'Get the schools right.', short: 'schools first', boost: 'schools' },
      { id: 'federal', label: 'Stand up for immigrant neighbors.', short: 'immigrant neighbors first', boost: 'federal' },
      { id: 'build', label: 'Make it affordable to live here.', short: 'housing first', boost: 'build' },
      { id: 'change', label: 'Clean house at City Hall.', short: 'a shake-up first', boost: 'change' },
      { id: 'none', label: 'All of it. Weigh them equally.', short: 'everything equally' },
    ],
  },
];

export const LIGHTNING_PROMPT = 'Lightning round: one tap each. These are the citywide ballot questions your answers didn’t settle.';
