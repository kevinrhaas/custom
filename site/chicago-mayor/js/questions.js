// The survey. Each question is a scenario that measures one or two of the
// axes in data.js (AXES). `set` places the voter on an axis, -2..+2, with the
// same sign convention the candidates are scored on; `[v, w]` is a value at
// partial weight. Each question has two or three variants (one is picked at
// random per session) and the options run one way or the other, so no two runs
// read quite alike. The engine in app.js picks the next question by how many
// still-undecided races it could move, and stops as soon as more questions
// would not change the ballot.

export const QUESTIONS = [
  {
    id: 'econ', emoji: '🏛️', topic: 'City Hall’s wallet', axes: ['econ'],
    variants: [
      { title: 'Chicago’s budget is short again, and the pension bills keep growing. The next mayor gets the pen.',
        scenario: 'Whatever you pick, somebody pays for it. Which way would you close the gap?' },
      { title: 'Twelve friends, one long table on Randolph Street, and the check just landed.',
        scenario: 'Nothing about City Hall here. Just tell us what you’d honestly do.',
        labels: { a: 'Whoever earns the most covers more. That’s what friends are for.', b: 'Split it evenly and round up the tip.',
          c: 'Everyone pays for what they ordered.', d: 'Everyone pays for what they ordered, and I skip the shared appetizers I didn’t ask for.' } },
      { title: 'A big employer says a per-worker “head tax” would make it think twice about its Loop office.',
        scenario: 'Supporters say big companies can afford to fund city services. Opponents say it chases jobs to the suburbs. Where are you?' },
    ],
    options: [
      { id: 'a', label: 'Make big corporations and the wealthy pay more, and protect city services and jobs.',
        short: 'new revenue from big business to protect services', set: { econ: -2 } },
      { id: 'b', label: 'A balanced mix: some new revenue, some trimming, no shocks to homeowners.',
        short: 'a balanced budget mix', set: { econ: -0.5 } },
      { id: 'c', label: 'Cut the waste and the consultants first. No new taxes until City Hall proves it can save.',
        short: 'cut spending before any new taxes', set: { econ: 1.2 } },
      { id: 'd', label: 'No new taxes, period. Shrink City Hall and let businesses grow here.',
        short: 'no new taxes and a smaller City Hall', set: { econ: 2 } },
    ],
  },
  {
    id: 'safety', emoji: '🚨', topic: 'Public safety', axes: ['safety'],
    variants: [
      { title: 'Three carjackings on your block this month. The block-club group chat wants answers.',
        scenario: 'Your neighbors are angry and scared. What do you want from the next mayor?' },
      { title: 'Shootings are down from their pandemic peak, but plenty of people still don’t feel safe on the CTA.',
        scenario: 'The next mayor sets the police budget and picks the superintendent. Where should the money and attention go?' },
    ],
    options: [
      { id: 'a', label: 'Prevention first: violence interrupters, mental-health responders, youth jobs. Arrests alone don’t fix it.',
        short: 'prevention and alternatives to policing', set: { safety: -2 } },
      { id: 'b', label: 'Both: more detectives to actually solve cases, plus the prevention programs that work.',
        short: 'solving more cases plus prevention', set: { safety: -0.4 } },
      { id: 'c', label: 'Hire more officers, put them on patrol, and bring back gunshot detection.',
        short: 'more police on patrol', set: { safety: 1.3 } },
      { id: 'd', label: 'A tough-on-crime mayor: fully staff the police, back them up, and stop excusing repeat offenders.',
        short: 'a tough-on-crime mayor', set: { safety: 2 } },
    ],
  },
  {
    id: 'federal', emoji: '🛂', topic: 'Chicago vs. Washington', axes: ['federal'],
    variants: [
      { title: 'Unmarked federal SUVs are making immigration arrests outside a school drop-off in your neighborhood.',
        scenario: 'It’s what happened across Chicago during 2025’s Operation Midway Blitz. What should the mayor do?' },
      { title: 'Your neighbor has worked here undocumented for twenty years. She asks you if Chicago will protect her.',
        scenario: 'Federal immigration agents are back in town. What do you want the mayor to say to her, and to Washington?' },
    ],
    options: [
      { id: 'a', label: 'Fight it: sue, keep city property off-limits to agents, and document every abuse.',
        short: 'fighting federal immigration raids', set: { federal: -2 } },
      { id: 'b', label: 'Keep the Welcoming City rules, but lower the temperature and don’t pick new fights.',
        short: 'keeping the sanctuary rules, lower temperature', set: { federal: -0.8 } },
      { id: 'c', label: 'Leave law-abiding people alone, but hand over people charged with serious crimes.',
        short: 'cooperating with ICE on serious criminals', set: { federal: 1 } },
      { id: 'd', label: 'Immigration law is federal law. Cooperate fully and end the sanctuary rules.',
        short: 'cooperating fully with ICE', set: { federal: 2 } },
    ],
  },
  {
    id: 'union', emoji: '🍎', topic: 'Chicago Public Schools', axes: ['union'],
    variants: [
      { title: 'CPS is borrowing to cover its bills, and the teachers union is the most powerful voice at the table.',
        scenario: 'The mayor no longer runs CPS alone, but still shapes its board and its money. What do you want?' },
      { title: 'You sit on your neighborhood school’s Local School Council, and the budget just got cut.',
        scenario: 'Downtown says there’s no more money unless the district borrows or the city chips in. What should the next mayor push for?' },
    ],
    options: [
      { id: 'a', label: 'Back the teachers: fund the schools, fight for new revenue, no closures.',
        short: 'backing the teachers union and fully funding schools', set: { union: -2, econ: [-1, 0.3] } },
      { id: 'b', label: 'Protect classrooms, but no more risky borrowing. Find a deal with the union.',
        short: 'protecting classrooms without new borrowing', set: { union: -0.4 } },
      { id: 'c', label: 'An independent hand: audit CPS, right-size half-empty buildings, hold the line on spending.',
        short: 'an independent hand on CPS spending', set: { union: 1.3 } },
      { id: 'd', label: 'More choice and accountability, and less union influence at City Hall.',
        short: 'school choice and less union influence', set: { union: 2, econ: [1, 0.3] } },
    ],
  },
  {
    id: 'change', emoji: '🔧', topic: 'Experience vs. a shake-up', axes: ['change'],
    variants: [
      { title: 'City Hall, as an apartment building.',
        scenario: 'The longtime manager knows every pipe in the place, but she’s cozy with the landlord. A tenant is running to replace her.' },
      { title: 'Your favorite corner tavern just got a new owner.',
        scenario: 'Mind-reader question: it isn’t about politics, and it is. What do you hope she does?',
        labels: { a: 'Touch nothing. The Old Style sign and the jukebox stay.', b: 'Fix the bathroom and the books, but keep its soul.',
          c: 'New menu, new beer list. Give it a second act.', d: 'Gut it and start over. It was tired.' } },
      { title: 'The ballot has statewide officeholders, a congressman, a county treasurer and people who have never held office.',
        scenario: 'Running a city of 2.7 million: what matters more, knowing how government works or not owing it anything?' },
    ],
    options: [
      { id: 'a', label: 'Experience. Knowing how government works is the job.',
        short: 'experience and continuity', set: { change: -2 } },
      { id: 'b', label: 'Experience, with a real audit and real transparency.',
        short: 'experience with accountability', set: { change: -0.7 } },
      { id: 'c', label: 'Give a newcomer a shot. Fresh eyes find the leaks.',
        short: 'giving a newcomer a shot', set: { change: 1 } },
      { id: 'd', label: 'Clean house. The system itself is the problem.',
        short: 'a clean sweep of the old system', set: { change: 2 } },
    ],
  },
  {
    id: 'growth', emoji: '🏗️', topic: 'Housing & your block', axes: ['growth'],
    variants: [
      { title: 'A developer wants to put a six-story apartment building on the parking lot by your ’L’ stop.',
        scenario: 'Rents keep climbing. Some neighbors want the homes; others worry about traffic, shadows and their own rent. Your call.' },
      { title: 'Your two-flat neighbor wants to add a coach house in the back for her mother.',
        scenario: 'Mind-reader question: city rules decide how much can be built on a lot, and your alderperson often has the final word. What do you think?',
        labels: { a: 'Let the block decide, through the alderperson. That’s what they’re for.', b: 'Fine for her, but keep the big projects away.',
          c: 'Of course. And let everyone do it, without begging for a permit.', d: 'Let people build. Every new home helps someone.' } },
    ],
    options: [
      { id: 'a', label: 'Protect the neighborhood first. The alderperson and the block should have the final say.',
        short: 'protecting neighborhoods and local control', set: { growth: -2 } },
      { id: 'b', label: 'Some new housing, but affordable units and anti-displacement rules come first.',
        short: 'careful growth with anti-displacement rules', set: { growth: -0.6 } },
      { id: 'c', label: 'Build more near transit, and make permits faster and less political.',
        short: 'more housing near transit, faster permits', set: { growth: 1.2 } },
      { id: 'd', label: 'Build, build, build. Upzone the city and end the aldermanic veto.',
        short: 'upzoning and ending the aldermanic veto', set: { growth: 2 } },
    ],
  },
];

// Kept for the engine; this ballot has no public questions, so it never shows.
export const LIGHTNING_PROMPT = '';
