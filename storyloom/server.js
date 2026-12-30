async function body(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 32000000) throw Error();
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}
export async function api(req, res, next) {
  const path = req.url.split("?")[0];
  if (!path.startsWith("/api/")) return next();
  const send = (code, data) => {
    res.writeHead(code, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  if (
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host) ||
    (req.headers.origin && req.headers.origin !== "http://" + req.headers.host)
  )
    return send(403, { error: "Local requests only" });
  if (path === "/api/status") return send(200, { storyloom: true });
  try {
    if (
      req.method === "POST" &&
      req.headers["content-type"] !== "application/json"
    )
      return send(400, { error: "Expected JSON" });
    if (path === "/api/write" && req.method === "POST") {
      const { provider, key, model, prompt } = await body(req);
      if (
        !["Anthropic", "OpenAI"].includes(provider) ||
        !key ||
        !model ||
        typeof prompt !== "string" ||
        prompt.length > 80000
      )
        return send(400, { error: "Check the model, key and prompt length." });
      const claude = provider === "Anthropic";
      const r = await fetch(
        claude
          ? "https://api.anthropic.com/v1/messages"
          : "https://api.openai.com/v1/responses",
        {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(90000),
          headers: {
            "Content-Type": "application/json",
            ...(claude
              ? { "x-api-key": key, "anthropic-version": "2023-06-01" }
              : { Authorization: "Bearer " + key }),
          },
          body: JSON.stringify(
            claude
              ? {
                  model,
                  max_tokens: 4096,
                  messages: [{ role: "user", content: prompt }],
                }
              : { model, input: prompt, max_output_tokens: 4096, store: false },
          ),
        },
      );
      if (!r.ok)
        return send(502, {
          error:
            provider +
            " returned " +
            r.status +
            ". Check model access, key and quota.",
        });
      const result = await r.json(),
        parts = claude
          ? result.content
          : result.output.flatMap((x) => x.content || []);
      const text = parts
        .map((p) => p.text)
        .filter(Boolean)
        .join("\n");
      return text
        ? send(200, { text })
        : send(502, { error: "No text returned." });
    }
    send(404, { error: "Unknown request" });
  } catch {
    send(500, {
      error: "Request failed. Check connectivity and request size.",
    });
  }
}
