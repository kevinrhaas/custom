import { timeEvidence } from "./timing";
import type { repairPlan, Revision } from "./repair";
import type { Impact } from "./simulation";

type Plan = ReturnType<typeof repairPlan>;
const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? [];
const stop = new Set(
  "that this with from their which when what should would have then them they into there after before about than more other will were must again could".split(
    " ",
  ),
);

// Keep evidence of decisions and handoffs intact, including the adjoining
// scenes on either side. For distant ripples rank passages by relevant terms,
// keeping literal date evidence regardless of the word ranking.
export function focus(
  plan: Plan,
  proposals: ReadonlyMap<string, Revision>,
  flagged: Set<number>,
) {
  const critical = new Set<string>();
  const terms = new Set<string>();
  for (const d of plan.decisions) {
    for (const word of words(
      [d.actor, d.original, d.chosen, d.immediate, d.later?.event].join(" "),
    ))
      if (!stop.has(word)) terms.add(word);
  }
  const timingTerms = new Set(
    plan.affected
      .filter((i) => plan.chosen.has(i.source.id))
      .flatMap((i) =>
        words(
          i.source.text +
            " " +
            (proposals.get(i.source.id)?.text || "") +
            " " +
            (i.resolved ? i.proposal : ""),
        ),
      )
      .filter((w) =>
        /^(january|february|march|april|june|july|august|september|october|november|december|months|weeks|hours|days)$/.test(
          w,
        ),
      ),
  );
  const core = new Set(
    plan.affected
      .filter(
        (i) =>
          i.anchor ||
          plan.chosen.has(i.source.id) ||
          i.status === "Check fit" ||
          flagged.has(i.number) ||
          proposals.has(i.source.id) ||
          (i.resolved && i.change),
      )
      .map((i) => i.source.id),
  );
  for (const id of core) {
    critical.add(id);
    for (const n of plan.neighbors(id)) critical.add(n);
  }
  function excerpt(i: Impact, text: string) {
    if (critical.has(i.source.id) || text.length <= 600) return;
    const timing = timeEvidence(text);
    const parts = text.split(/\n\s*\n/).map((p, k) => {
      const hits = words(p).filter((w) => terms.has(w));
      return { p, k, score: new Set(hits).size };
    });
    const best = parts.sort((a, b) => b.score - a.score || a.k - b.k)[0];
    // If an important exchange would be cut, send the scene intact.
    if (
      best.score >= 5 ||
      timing.length > 550 ||
      words(timing).some((w) => timingTerms.has(w))
    )
      return;
    const at = best.score ? best.p.search(/[\p{L}\p{N}]{4,}/u) : 0;
    const key = best.score
      ? words(best.p).find((w) => terms.has(w))
      : undefined;
    const start = Math.max(
      0,
      (key ? best.p.toLowerCase().indexOf(key) : at) - 155,
    );
    const passage = best.p.slice(start, start + (best.score ? 425 : 175));
    return [
      i.source.title,
      passage,
      timing && !passage.includes(timing) ? timing : "",
    ]
      .filter(Boolean)
      .join(" … ");
  }
  return excerpt;
}
