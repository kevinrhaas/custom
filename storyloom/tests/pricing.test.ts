import { test } from "node:test";
import assert from "node:assert/strict";
import { usd, price, totalCounts } from "../src/pricing";
import { record, ledger } from "../src/usage";
const claude = { provider: "Anthropic", model: "claude-sonnet-4-6" };
const open = { provider: "OpenAI", model: "gpt-4.1-mini" };
test("The Red Purse metered costs preserve fractions through aggregation", () => {
  const counts = { input: 687060, output: 22137 };
  assert.equal(usd(claude, counts), 2.393235);
  assert.equal(price(claude, counts), "$2.39");
  assert.equal(usd(open, counts), 0.3102432);
  assert.equal(usd({ ...open, model: "custom-unknown" }, counts), undefined);
  assert.equal(
    usd({ ...open, model: "gpt-4.1-mini-2025-04-14" }, counts),
    usd(open, counts),
  );
});
test("Cached input is only counted once, including one-hour writes and truncated calls", () => {
  const u = { input: 1000, cached: 500, created: 300, long: 100, output: 20 };
  assert.equal(usd(claude, u), 0.0024);
  assert.equal(usd(open, { input: 1000, cached: 500, output: 20 }), 0.000282);
  record("money", { usage: u }, false);
  record("money", { usage: u }, true);
  assert.equal(usd(claude, ledger("money")), usd(claude, totalCounts([u, u])));
});
