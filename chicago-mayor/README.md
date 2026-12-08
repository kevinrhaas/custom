# Chicago Mayor 2027 — Ballot Match

A short, adaptive scenario survey for Chicago's municipal election on
**Tuesday, February 23, 2027** (runoff Tuesday, April 6, 2027). It fills in a Ward 30
ballot (Mayor, City Clerk, City Treasurer, 30th Ward Alderperson), ranks the whole
mayoral field so you have backups for a likely April runoff, and says why.

Built on the same engine and look as `chicago-voter/` (the November 2026 guide).
Live at `site/chicago-mayor/` → `https://custom.polecat.live/chicago-mayor/`.

## How it works

- **Axes.** Six survey axes: City Hall's budget and taxes, public safety, standing up
  to Washington, unions and City Hall labor, experience vs. shake-up, and growth and
  housing. Each candidate is scored −2…+2 where the record supports it, with a one-line
  evidence note. Where the record is thin, the axis is left blank rather than guessed.
- **Questions** (`site/chicago-mayor/js/questions.js`): six scenarios, each with two or
  three variants, including oblique "mind-reader" ones (the dinner check, the corner
  tavern, the coach house).
- **Adaptive order** works as in Chicago Voter: the next question is whichever could
  still move the most undecided races, and the survey stops when more answers would
  not change the ballot (usually 4 to 6 questions).
- **Runoff backups.** The mayor race shows your top three, so you know where to go if
  your first pick misses the top two.
- **Ballot status.** Every candidate card shows their petition status (filed,
  challenged or removed) with sources. Removed candidates stay listed for reference
  and are never recommended.

## Data and provenance

`research/*.json` is the cited research, gathered December 7–8, 2026 from the Chicago
Board of Election Commissioners (its November 25, 2026 candidate list and 2027 election
calendar), candidate sites, CBS Chicago, NBC Chicago, WBEZ/Sun-Times, ABC7, Axios,
Chicago City Wire and Wikipedia's 2027 mayoral election page. Every record carries its
source URLs, and the app shows them.

`build.mjs` turns the research into `site/chicago-mayor/js/data.js`
(`node chicago-mayor/build.mjs`). It adds only editorial layout: the order (the Board's
list order, since ballot positions are set at certification), which axes each office
touches and how much, and the status labels.

**The field is not final.** Many petition objections were still pending as of
December 8, 2026, and the Board certifies the ballot by December 17, 2026. Rebuild
after certification and after any ruling: update `ballot_status` in the research files
and run the build.

## Checks

```
node chicago-mayor/build.mjs
node chicago-mayor/smoke.mjs [--shots DIR]   # 390×780 and 1280×800, four answer patterns, zero page errors
```

This is a mirror of the user's own answers, not an endorsement.
