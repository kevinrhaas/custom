// Standard direct text API prices, USD per million tokens (input, cached read, output).
// https://platform.claude.com/docs/en/about-claude/pricing
// https://developers.openai.com/api/docs/models
type Rate = readonly [number, number, number];
type Model = { provider: string; model: string };
export type Counts = {
  input: number;
  output: number;
  cached?: number;
  created?: number;
  long?: number;
};
const openAI: Record<string, Rate> = {
  "gpt-4.1": [2, 0.5, 8],
  "gpt-4.1-mini": [0.4, 0.1, 1.6],
  "gpt-4.1-nano": [0.1, 0.025, 0.4],
  "gpt-4o": [2.5, 1.25, 10],
  "gpt-4o-mini": [0.15, 0.075, 0.6],
  "gpt-5": [1.25, 0.125, 10],
  "gpt-5-mini": [0.25, 0.025, 2],
  "gpt-5-nano": [0.05, 0.005, 0.4],
  "gpt-5.4": [2.5, 0.25, 15],
  "gpt-5.4-mini": [0.75, 0.075, 4.5],
  "gpt-5.4-nano": [0.2, 0.02, 1.25],
};
const anthropic: Record<string, Rate> = {
  "claude-sonnet-4-6": [3, 0.3, 15],
  "claude-sonnet-4-5": [3, 0.3, 15],
  "claude-sonnet-4": [3, 0.3, 15],
  "claude-haiku-4-5": [1, 0.1, 5],
  "claude-opus-4-1": [15, 1.5, 75],
  "claude-opus-4-5": [5, 0.5, 25],
  "claude-opus-4-6": [5, 0.5, 25],
  "claude-opus-4-7": [5, 0.5, 25],
  "claude-opus-4-8": [5, 0.5, 25],
};
function rateKey(m: Model) {
  return JSON.stringify(["storyloom-prices", m.provider, m.model.trim()]);
}
export function customRate(m: Model): Rate | undefined {
  try {
    const rate = JSON.parse(localStorage.getItem(rateKey(m)) || "null");
    if (
      Array.isArray(rate) &&
      rate.length === 3 &&
      rate.every((v) => Number.isFinite(v) && v >= 0)
    )
      return rate as unknown as Rate;
  } catch {
    /* Storage can be blocked. */
  }
}
export function saveRate(m: Model, r?: Rate) {
  if (r) localStorage.setItem(rateKey(m), JSON.stringify(r));
  else localStorage.removeItem(rateKey(m));
}
export function rates(m: Model): Rate | undefined {
  if (m.provider === "Offline") return [0, 0, 0];
  const override = customRate(m);
  if (override) return override;
  const table =
    m.provider === "Anthropic"
      ? anthropic
      : m.provider === "OpenAI"
        ? openAI
        : {};
  const id = m.model.trim().replace(/-(?:\d{4}-\d{2}-\d{2}|\d{8})$/, "");
  return Object.hasOwn(table, id)
    ? (table as Record<string, Rate>)[id]
    : undefined;
}
export function usd(m: Model, u: Counts) {
  const r = rates(m);
  if (!r) return;
  const { input, output, cached = 0, created = 0, long = 0 } = u;
  // input already includes reads and writes. Anthropic's five-minute and
  // hour-long cache writes cost 1.25x and 2x input respectively.
  return (
    ((input - cached - created) * r[0] +
      cached * r[1] +
      ((created - long) * 1.25 + long * 2) * r[0] +
      output * r[2]) /
    1e6
  );
}
export function price(m: Model, u: Counts) {
  const n = usd(m, u);
  if (n == null) return "Rate unavailable";
  if (n > 0 && n < 0.0001) return "<$0.0001";
  return "$" + n.toFixed(n > 0 && n < 0.1 ? 4 : 2);
}
export function sumCounts(a: Counts, b: Counts, sign = 1): Counts {
  return {
    input: a.input + sign * b.input,
    output: a.output + sign * b.output,
    cached: (a.cached || 0) + sign * (b.cached || 0),
    created: (a.created || 0) + sign * (b.created || 0),
    long: (a.long || 0) + sign * (b.long || 0),
  };
}
export function totalCounts(counts: Counts[]): Counts {
  return counts.reduce<Counts>((sum, c) => sumCounts(sum, c), {
    input: 0,
    output: 0,
  });
}
export function estimateLabel(model: Model, entries: Counts[]) {
  const c = totalCounts(entries);
  return (c.input + c.output).toLocaleString() + " tokens · " + price(model, c);
}
