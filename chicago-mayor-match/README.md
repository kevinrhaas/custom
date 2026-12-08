# Chicago Mayor Match 2027

`site/chicago-mayor-match/` is published at https://custom.polecat.live/chicago-mayor-match/.

It is a short, adaptive scenario survey for Chicago's **February 23, 2027** city election (runoff April 6, 2027), set for a Ward 30 · Precinct 04 voter.

## What's on the ballot

- **Mayor**: the whole mayoral field, ranked live as you answer.
- **City Clerk** and **City Treasurer**.
- **30th Ward alderperson**.
- The **citywide advisory questions**.

## What it does

- **About six scenario cards**, each measuring one issue axis:
  - the budget
  - public safety
  - immigration and Washington
  - schools
  - who runs City Hall
  - housing
  - the CTA

  A "what matters most" card makes one issue count for more. The engine picks the next card by how much it could still separate your leading candidates, and it stops when nothing left would change the result.
- **A live leaderboard** of the mayoral field. Rows slide to their new rank after every answer and the percentages count up. A "what changed" report says who took the lead and why.
- **The result**:
  - your match for mayor, with the answers behind it
  - your next-best match for a runoff
  - a "where you stand" map that places every candidate and you on each issue (tap a candidate to see why they sit there)
  - a printable cheat sheet for every race

It uses the same engine and Chicago styling as [Chicago Voter](../chicago-voter/) (the November 2026 ballot): the flag stars, CTA station-sign cards and 'L' line colors.

## Data

`research/*.json` holds the cited research. Every candidate record carries its source URLs, a bio, qualifications, positions, endorsements, gaps, and a score from -2 to +2 on each axis, with a one-line reason.

`build.mjs` merges the research with the editorial layout and writes `site/chicago-mayor-match/js/data.js`. The layout covers race order, the axes each office touches, and how each ballot question is asked.

```
node chicago-mayor-match/build.mjs     # regenerate data.js
node chicago-mayor-match/smoke.mjs     # Playwright: 390×780 and 1280×800, four answer patterns, zero page errors
```

Candidates the Board of Elections removed, or who withdrew, are dropped at build time. Candidates whose petitions are still challenged stay in, with their status shown.
