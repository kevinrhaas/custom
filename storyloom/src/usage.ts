type WindowLimit = {
  kind: string;
  limit: number;
  remaining: number;
  resetAt?: number;
};
type Counts = { input: number; output: number };
type Report = { usage?: Counts; windows?: WindowLimit[] };
type Ledger = Counts & {
  last?: Counts;
  at?: number;
  windows: WindowLimit[];
  budget: number;
  missing: number;
};
const empty = (): Ledger => ({
  input: 0,
  output: 0,
  windows: [],
  budget: 0,
  missing: 0,
});
const ledgers = new Map<string, Ledger>();
const listeners = new Set<() => void>();
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function ledger(key: string) {
  if (!ledgers.has(key)) {
    let v = empty();
    try {
      const stored = JSON.parse(sessionStorage.getItem(key) || "null");
      if (stored && Array.isArray(stored.windows)) v = stored;
    } catch {
      /* private browsing */
    }
    ledgers.set(key, v);
  }
  return ledgers.get(key)!;
}
function update(key: string, value: Ledger) {
  ledgers.set(key, value);
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* in memory */
  }
  listeners.forEach((f) => f());
}
export function record(key: string, result: Report, ok: boolean) {
  const old = ledger(key),
    u = result.usage;
  if (!ok && !u && !result.windows) return;
  update(key, {
    ...old,
    windows: result.windows ?? [],
    at: Date.now(),
    input: old.input + (u?.input ?? 0),
    output: old.output + (u?.output ?? 0),
    last: u,
    missing: old.missing + Number(ok && !u),
  });
}
export function budget(key: string, value: number) {
  update(key, { ...ledger(key), budget: value });
}
export function clearUsage(key: string) {
  const { budget, windows, at } = ledger(key);
  update(key, { ...empty(), budget, windows, at });
}
