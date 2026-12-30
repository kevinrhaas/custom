import { createServer } from "node:http";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { requestText } from "./provider.js";
const project = "favorable-beach-192305";
const keys = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);
const providers = ["OpenAI", "Anthropic"];
const origin = "https://custom.polecat.live";
async function readKey(name) {
  const credentials = await fetch(
    "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
    {
      headers: { "Metadata-Flavor": "Google" },
      signal: AbortSignal.timeout(5000),
    },
  );
  if (!credentials.ok) throw Error();
  const token = (await credentials.json()).access_token;
  const r = await fetch(
    "https://secretmanager.googleapis.com/v1/projects/" +
      project +
      "/secrets/storyloom-" +
      name.toLowerCase() +
      "/versions/latest:access",
    {
      headers: { Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(6000),
    },
  );
  if (r.status === 404) return "";
  if (!r.ok) throw Error();
  return Buffer.from((await r.json()).payload.data, "base64").toString("utf8");
}
const recent = [];
createServer(async (req, res) => {
  const send = (code, data) => {
    res.writeHead(code, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  if (req.headers.origin !== origin)
    return send(403, { error: "Unknown site" });
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  if (req.method === "OPTIONS") return send(204, {});
  if (
    !["/write", "/status"].includes(req.url) ||
    req.method !== "POST" ||
    req.headers["content-type"] !== "application/json"
  )
    return send(400, { error: "Invalid request" });
  try {
    const token = req.headers.authorization?.match(/^Bearer ([^ ]+)$/)?.[1];
    if (!token) throw Error();
    const { payload: p } = await jwtVerify(token, keys, {
      issuer: "https://securetoken.google.com/" + project,
      audience: project,
      algorithms: ["RS256"],
      requiredClaims: ["sub", "iat", "exp", "auth_time"],
    });
    if (
      !p.sub ||
      p.iat > Date.now() / 1000 + 30 ||
      p.auth_time > Date.now() / 1000 + 30 ||
      p.firebase?.sign_in_provider !== "google.com" ||
      p.email_verified !== true ||
      !process.env.OWNER ||
      p.email !== process.env.OWNER
    )
      throw Error();
  } catch {
    return send(403, {
      error: "Only the configured Google account can use hosted keys.",
    });
  }
  try {
    if (req.url === "/status") {
      const enabled = await Promise.all(
        providers.map(async (name) => Boolean(await readKey(name))),
      );
      return send(200, { providers: providers.filter((_, i) => enabled[i]) });
    }
    let size = 0;
    const chunks = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 350000) return send(413, { error: "Shorten the scene." });
      chunks.push(chunk);
    }
    const { provider, model, prompt } = JSON.parse(
      Buffer.concat(chunks).toString(),
    );
    if (
      !providers.includes(provider) ||
      typeof model !== "string" ||
      !/^[\w.:-]{1,100}$/.test(model) ||
      typeof prompt !== "string" ||
      !prompt.trim() ||
      prompt.length > 80000
    )
      return send(400, { error: "Check the model and prompt length." });
    while (recent.length && recent[0] < Date.now() - 60000) recent.shift();
    if (recent.length >= 25)
      return send(429, { error: "Pause for a minute before drafting more." });
    recent.push(Date.now());
    const key = await readKey(provider);
    if (!key)
      return send(409, {
        error: provider + " is not connected. Check Writer settings.",
      });
    return await requestText({ provider, key, model, prompt }, send);
  } catch {
    return send(502, { error: "Could not complete the writer request." });
  }
}).listen(Number(process.env.PORT) || 8080);
