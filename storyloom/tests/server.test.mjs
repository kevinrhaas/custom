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
