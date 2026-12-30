import type { Impact } from "./simulation";
// Preserve evidence from the middle of a decision even if it has fallen
// outside the trailing excerpt or the five most recent revised scenes.
const date =
  /\b(?:January|February|March|April|May|June|July|August|September|October|November|December|\d{4}-\d\d-\d\d|\d{1,2}\/\d{1,2}\/\d{2,4}|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)\s+(?:hours?|days?|weeks?|months?|years?))\b/gi;
export function timeEvidence(text: string) {
  const spans: number[][] = [];
  for (const m of text.matchAll(date)) {
    const start = Math.max(0, m.index - 50),
      end = m.index + m[0].length + 48;
    const prev = spans.at(-1);
    if (prev && prev[1] >= start) prev[1] = end;
    else spans.push([start, end]);
  }
  return spans.map(([a, b]) => text.slice(a, b)).join(" … ");
}

const months =
  "January February March April May June July August September October November December".split(
    " ",
  );
const ordinals =
  "first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth twenty-first twenty-second twenty-third twenty-fourth twenty-fifth twenty-sixth twenty-seventh twenty-eighth twenty-ninth thirtieth thirty-first".split(
    " ",
  );
const day = "(?:\\d{1,2}(?:st|nd|rd|th)?|" + ordinals.join("|") + ")";
const month = "(?:" + months.join("|") + ")";
const dateRE = new RegExp(
  "\\b(?:(" +
    day +
    ") (?:of )?(" +
    month +
    ")|(" +
    month +
    ") (" +
    day +
    "))\\b",
  "gi",
);
function dates(text: string) {
  const found = new Map<string, { day: number; month: string }>();
  for (const m of text.matchAll(dateRE)) {
    const d = (m[1] || m[4]).toLowerCase(),
      day = parseInt(d, 10) || ordinals.indexOf(d) + 1;
    const month = months.find(
      (v) => v.toLowerCase() === (m[2] || m[3]).toLowerCase(),
    )!;
    found.set(day + month, { day, month });
  }
  return found;
}
// Only infer a shift when the removed and added dates are unambiguous.
// Leave unrelated dates alone. A scene can legitimately compare both dates.
function shift(before: string, after: string) {
  const a = dates(before),
    b = dates(after);
  const gone = [...a].filter(([k]) => !b.has(k)),
    added = [...b].filter(([k]) => !a.has(k));
  if (gone.length === 1 && added.length === 1)
    return { old: gone[0][1], next: added[0][1] };
}
export function calendarFlags(
  rows: Impact[],
  chosen: Set<string>,
  text: (i: Impact) => string,
) {
  const flags: { scene: number; issue: string }[] = [];
  for (const pivot of rows) {
    if (!chosen.has(pivot.source.id)) continue;
    const delta = shift(pivot.source.text, text(pivot));
    if (!delta) continue;
    const { old, next } = delta;
    for (const i of rows) {
      if (
        i === pivot ||
        !i.causes.some((c) => c.startsWith("#" + pivot.number + " "))
      )
        continue;
      const days = dates(text(i));
      if (days.has(next.day + next.month)) continue;
      const adjacent =
        i.source.refs.some((k) => pivot.source.refs.includes(k)) &&
        Math.abs(i.number - pivot.number) <= 12;
      if (
        days.has(old.day + old.month) ||
        (adjacent && days.has(old.day - 1 + old.month))
      ) {
        flags.push({
          scene: i.number,
          issue:
            "Check the date against #" +
            pivot.number +
            ". The event moved from " +
            old.month +
            " " +
            old.day +
            " to " +
            next.month +
            " " +
            next.day +
            ".",
        });
      }
    }
  }
  return flags;
}
export function revisedTitle(title: string, before: string, after: string) {
  const delta = shift(before, after);
  if (
    !delta ||
    delta.old.day !== delta.next.day ||
    delta.old.month === delta.next.month ||
    after.includes(delta.old.month)
  )
    return title;
  return title.replace(
    new RegExp("\\b" + delta.old.month + "\\b", "g"),
    delta.next.month,
  );
}
