import { requestText } from "./writer/provider.js";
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
      const { provider, key: supplied, model, prompt } = await body(req);
      const key =
        supplied ||
        process.env[
          provider === "Anthropic" ? "ANTHROPIC_API_KEY" : "OPENAI_API_KEY"
        ];
      if (
        !["Anthropic", "OpenAI"].includes(provider) ||
        !key ||
        !model ||
        typeof prompt !== "string" ||
        prompt.length > 80000
      )
        return send(400, { error: "Check the model, key and prompt length." });
      return await requestText({ provider, key, model, prompt }, send);
    }
    send(404, { error: "Unknown request" });
  } catch {
    send(500, {
      error: "Request failed. Check connectivity and request size.",
    });
  }
}
