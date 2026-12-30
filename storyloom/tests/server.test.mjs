import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
test("local writer only sends explicit requests", async (t) => {
  const send = global.fetch;
  const writerCalls = [];
  // All outgoing requests in this process stay inside this fixture.
  global.fetch = async (url, init) => {
    const host = new URL(url).host;
    writerCalls.push({ host, body: JSON.parse(init.body) });
    if (host === "api.openai.com")
      return Response.json({
        output: [{ content: [{ text: "OpenAI fixture" }] }],
      });
    if (host === "api.anthropic.com")
      return Response.json({ content: [{ text: "Anthropic fixture" }] });
    throw Error("Unknown destination");
  };
  const { api } = await import("../server.js");
  const server = createServer((req, res) => api(req, res, () => res.end()));
  await new Promise((resolve) => server.listen(0, "localhost", resolve));
  const url = "http://localhost:" + server.address().port + "/api/";
  t.after(() => {
    server.close();
    global.fetch = send;
  });
  assert.equal(writerCalls.length, 0);
  for (const provider of ["Anthropic", "OpenAI"]) {
    const response = await send(url + "write", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider,
        key: "fixture",
        model: "fixture",
        prompt: "Draft",
      }),
    });
    assert.equal((await response.json()).text, provider + " fixture");
  }
  assert.equal(writerCalls.length, 2);
  assert.equal(writerCalls[0].body.messages[0].content, "Draft");
  assert.equal(writerCalls[1].body.input, "Draft");
});
test("writing feedback distinguishes credit exhaustion and throttling", async (t) => {
  const send = global.fetch;
  t.after(() => {
    global.fetch = send;
  });
  const { requestText } = await import("../writer/provider.js");
  for (const [code, expected] of [
    ["credit_balance_exhausted", /credits are exhausted/],
    ["rate_limit_exceeded", /rate limit/],
  ]) {
    global.fetch = async () =>
      Response.json({ error: { code } }, { status: 429 });
    await requestText(
      { provider: "OpenAI", key: "fixture", model: "fixture", prompt: "Draft" },
      (status, body) => {
        assert.equal(status, 429);
        assert.match(body.error, expected);
      },
    );
  }
});
test("writer meters cache, rate windows, truncated output and throttling without leaking headers", async (t) => {
  const original = global.fetch;
  t.after(() => {
    global.fetch = original;
  });
  const { requestText } = await import("../writer/provider.js");
  const usage = {
    input_tokens: 21,
    output_tokens: 11,
    cache_read_input_tokens: 100,
    cache_creation_input_tokens: 50,
  };
  const run = (provider, body, headers, status = 200) => {
    global.fetch = async () =>
      Response.json(body, {
        status,
        headers: { ...headers, secret: "never-echo" },
      });
    return requestText(
      { provider, model: "fixture", key: "fixture", prompt: "test" },
      (code, response) => {
        assert.ok(!JSON.stringify(response).includes("never-echo"));
        return { code, ...response };
      },
    );
  };
  const headers = {
    "x-ratelimit-limit-tokens": "10000",
    "x-ratelimit-remaining-tokens": "9980",
    "x-ratelimit-reset-tokens": "1m5.5s",
  };
  const now = Date.now();
  const open = await run(
    "OpenAI",
    { usage, output: [{ content: [{ text: "done" }] }] },
    headers,
  );
  assert.deepEqual(open.usage, { input: 21, output: 11 });
  assert.equal(open.windows[0].remaining, 9980);
  assert.ok(
    open.windows[0].resetAt >= now + 65500 &&
      open.windows[0].resetAt <= Date.now() + 65500,
  );
  const claude = await run(
    "Anthropic",
    { usage, content: [{ text: "done" }] },
    {
      "anthropic-ratelimit-input-tokens-limit": "2000",
      "anthropic-ratelimit-input-tokens-remaining": "0",
      "anthropic-ratelimit-input-tokens-reset": "2030-01-01T00:00:00Z",
    },
  );
  assert.deepEqual(claude.usage, {
    input: 171,
    output: 11,
    cached: 100,
    created: 50,
  });
  const cached = await run(
    "OpenAI",
    {
      usage: { ...usage, input_tokens_details: { cached_tokens: 15 } },
      output: [{ content: [{ text: "done" }] }],
    },
    headers,
  );
  assert.deepEqual(cached.usage, { input: 21, output: 11, cached: 15 });
  assert.equal(claude.windows[0].remaining, 0);
  assert.equal(claude.windows[0].resetAt, Date.UTC(2030, 0, 1));
  const partial = await run(
    "Anthropic",
    { usage, content: [{ text: "cut off" }], stop_reason: "max_tokens" },
    {},
  );
  assert.equal(partial.code, 422);
  assert.equal(partial.usage.output, 11);
  assert.equal(partial.text, undefined);
  const limited = await run("OpenAI", { error: {} }, headers, 429);
  assert.equal(limited.windows[0].limit, 10000);
  assert.equal(limited.usage, undefined);
});
