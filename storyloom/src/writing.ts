import { auth, local } from "./store";
const host = "https://storyloom-writer-118884815809.us-central1.run.app";
export type Engine = { provider: string; token: string; model: string };
async function hosted(path: string, body: object, signal?: AbortSignal) {
  const user = auth.currentUser;
  if (!user) throw Error("Sign in with Google to use the hosted writer.");
  const r = await fetch(host + path, {
    method: "POST",
    redirect: "error",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + (await user.getIdToken()),
    },
    body: JSON.stringify(body),
  });
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "Writer unavailable");
  return result;
}
export async function availability(): Promise<string[]> {
  return (await hosted("/status", {})).providers;
}
export async function writeScene(
  { provider, model, token }: Engine,
  prompt: string,
  signal?: AbortSignal,
): Promise<string> {
  if (!local)
    return (await hosted("/write", { provider, model, prompt }, signal)).text;
  const response = await fetch("/api/write", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provider, model, key: token, prompt }),
    signal,
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error);
  return data.text;
}
