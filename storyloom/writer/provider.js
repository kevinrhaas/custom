export async function requestText({ provider, key, model, prompt }, send) {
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
  return text ? send(200, { text }) : send(502, { error: "No text returned." });
}
