// Forward only metering fields. Never relay raw provider headers, keys or errors.
function limits(headers, claude) {
  return (
    claude
      ? ["tokens", "input-tokens", "output-tokens"]
      : ["tokens", "project-tokens"]
  ).flatMap((kind) => {
    const get = (field) =>
      headers.get(
        claude
          ? "anthropic-ratelimit-" + kind + "-" + field
          : "x-ratelimit-" + field + "-" + kind,
      );
    const limit = Number(get("limit")),
      left = get("remaining");
    if (
      !Number.isSafeInteger(limit) ||
      limit <= 0 ||
      !left ||
      !/^\d+$/.test(left) ||
      !Number.isSafeInteger(+left)
    )
      return [];
    const reset = get("reset") || "";
    let resetAt;
    if (claude && Number.isFinite(Date.parse(reset)))
      resetAt = Date.parse(reset);
    if (!claude && /^(?:\d+(?:\.\d+)?(?:ms|[smhd]))+$/.test(reset)) {
      const units = { ms: 1, s: 1000, m: 60000, h: 3600000, d: 86400000 };
      resetAt = Date.now();
      for (const [, n, u] of reset.matchAll(/(\d+(?:\.\d+)?)(ms|[smhd])/g))
        resetAt += Number(n) * units[u];
    }
    return [{ kind, limit, remaining: Number(left), resetAt }];
  });
}

function usage(u, claude) {
  if (
    !u ||
    ![u.input_tokens, u.output_tokens].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    )
  )
    return;
  // OpenAI includes cached reads in input_tokens. Claude reports them separately.
  const input =
    u.input_tokens +
    (claude
      ? (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0)
      : 0);
  const cached = claude
    ? u.cache_read_input_tokens
    : u.input_tokens_details?.cached_tokens;
  const created = claude ? u.cache_creation_input_tokens : 0;
  const long = claude ? u.cache_creation?.ephemeral_1h_input_tokens : 0;
  const metering = { input, output: u.output_tokens };
  if (Number.isSafeInteger(cached) && cached > 0 && cached <= input)
    metering.cached = cached;
  if (Number.isSafeInteger(created) && created > 0) metering.created = created;
  if (Number.isSafeInteger(long) && long > 0 && long <= created)
    metering.long = long;
  return metering;
}
export async function requestText({ provider, key, model, prompt }, respond) {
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
  const windows = limits(r.headers, claude);
  const send = (code, body) => respond(code, { ...body, windows });
  if (!r.ok && r.status === 429) {
    const { error } = await r.json().catch(() => ({}));
    if (!claude && error?.code === "credit_balance_exhausted")
      return send(429, {
        error:
          "OpenAI API credits are exhausted. Use Anthropic or Offline, or add credits in OpenAI API billing.",
      });
    if (error?.type === "insufficient_quota")
      return send(429, {
        error: provider + " quota reached. Check billing and usage limits.",
      });
    return send(429, {
      error: provider + " rate limit reached. Wait before trying again.",
    });
  }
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
  const counts = usage(result.usage, claude);
  if (result.status === "incomplete" || result.stop_reason === "max_tokens")
    return send(422, {
      usage: counts,
      error: "The writer reached its output limit. Try a shorter scene.",
    });
  return text
    ? send(200, { text, usage: counts })
    : send(502, { usage: counts, error: "No text returned." });
}
