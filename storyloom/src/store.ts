import { get, getMany, keys, set, update, createStore } from "idb-keyval";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  type User,
} from "firebase/auth";
import {
  collection,
  doc,
  getDocs,
  getDoc,
  runTransaction,
  getFirestore,
  Bytes,
  type DocumentSnapshot,
} from "firebase/firestore/lite";
import { gzipSync, gunzipSync, strToU8, strFromU8 } from "fflate";
import { uid, type Story } from "./model";
import { readJSON } from "./files";

const host = location.hostname;
export const local = ["localhost", "127.0.0.1"].includes(host);
const app = initializeApp(
  {
    apiKey: "AIzaSyBB4E3LhalKpGFRyt0sfbOtYGGNPrV1PZE",
    authDomain:
      host === "custom.polecat.live"
        ? host
        : "favorable-beach-192305.firebaseapp.com",
    projectId: "favorable-beach-192305",
    appId: "1:118884815809:web:3ceaf6ffc90d07d7fd1540",
  },
  "storyloom",
);
export const auth = getAuth(app);
const cloud = getFirestore(app, "storyloom");
export const redirectResult = getRedirectResult(auth).catch((e) =>
  String(e.code),
);
export async function login() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  if (
    host === "custom.polecat.live" &&
    /iPhone|iPad|Android/i.test(navigator.userAgent)
  )
    return signInWithRedirect(auth, provider);
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    if ((e as { code?: string }).code === "auth/popup-blocked")
      return signInWithRedirect(auth, provider);
    throw e;
  }
}

const db = createStore("storyloom", "library");
type Row = {
  id: string;
  updated: number;
  story: Story | null;
  revision: string;
  base: string;
  dirty: boolean;
};
const ownerKey = (user: User | null) => (user?.uid || "guest") + ":";
const revisions = new Map<string, string>();
const dirty = new Set<string>();
const conflicts = new Set<string>();
const tasks = new Map<string, Promise<void>>();
const size = 800000;
function pack(story: Story | null) {
  if (!story) return [];
  const data = gzipSync(strToU8(JSON.stringify(story)), { level: 3 });
  if (data.length > size * 10) throw Error("Draft exceeds 8 MB compressed");
  const parts = [];
  for (let i = 0; i < data.length; i += size)
    parts.push(Bytes.fromUint8Array(data.subarray(i, i + size)));
  return parts;
}
const storiesFor = (user: User) =>
  collection(cloud, "users", user.uid, "stories");
async function unpack(snapshot: DocumentSnapshot): Promise<Row> {
  const { revision, updated, parts, body } = snapshot.data()!;
  const row = {
    id: snapshot.id,
    updated,
    revision,
    base: revision,
    dirty: false,
    story: null,
  };
  if (!parts) return row;
  const buffers = [body.toUint8Array()];
  for (let i = 1; i < parts; i++) {
    const chunk = (await getDoc(doc(snapshot.ref, "chunks", String(i)))).data();
    if (!chunk || chunk.revision !== revision)
      throw Error("Story changed while loading. Refresh to retry.");
    buffers.push(chunk.body.toUint8Array());
  }
  const data = new Uint8Array(buffers.reduce((n, b) => n + b.length, 0));
  buffers.forEach((b, i) => data.set(b, i * size));
  const story = readJSON(strFromU8(gunzipSync(data)));
  return { ...row, story: { ...story, id: snapshot.id, updated } };
}

class Conflict extends Error {}
async function upload(user: User, row: Row) {
  const key = ownerKey(user) + row.id;
  const ref = doc(storiesFor(user), row.id);
  const chunks = pack(row.story);
  const base = revisions.get(key) ?? row.base;
  await runTransaction(cloud, async (tx) => {
    const old = (await tx.get(ref)).data();
    if (old?.revision === row.revision) return;
    if ((old?.revision || "") !== base) throw new Conflict();
    tx.set(ref, {
      revision: row.revision,
      updated: row.updated,
      parts: chunks.length,
      body: chunks[0] ?? Bytes.fromUint8Array(new Uint8Array()),
    });
    for (let i = 1; i < Math.max(chunks.length, old?.parts || 0); i++) {
      const part = doc(ref, "chunks", String(i));
      if (i < chunks.length)
        tx.set(part, { revision: row.revision, body: chunks[i] });
      else tx.delete(part);
    }
  });
  revisions.set(key, row.revision);
  await update<Row>(
    key,
    (current) => {
      if (current && current.revision !== row.revision)
        return { ...current, base: row.revision };
      dirty.delete(key);
      return { ...row, base: row.revision, dirty: false };
    },
    db,
  );
}

// Every edit reaches IndexedDB first. Coalesce typing bursts and serialize writes per story.
async function flush(user: User, key: string) {
  if (tasks.has(key)) return tasks.get(key)!;
  const task = (async () => {
    while (dirty.has(key) && !conflicts.has(key)) {
      const row = await get<Row>(key, db);
      if (!row?.dirty) {
        dirty.delete(key);
        break;
      }
      try {
        await upload(user, row);
      } catch (e) {
        if (e instanceof Conflict) conflicts.add(key);
        else
          console.warn(
            "Story sync unavailable",
            e instanceof Error ? e.message : "",
          );
        break;
      }
    }
  })().finally(() => tasks.delete(key));
  tasks.set(key, task);
  return task;
}
export function syncStatus(user: User) {
  const mine = (k: string) => k.startsWith(ownerKey(user));
  if ([...conflicts].some(mine)) return "Conflict · reload";
  if ([...dirty].some(mine)) return "Device only";
  return "Synced";
}
export async function retry(user: User) {
  await Promise.all(
    [...dirty]
      .filter((k) => k.startsWith(ownerKey(user)))
      .map((k) => flush(user, k)),
  );
  return syncStatus(user);
}
export async function load(user: User | null) {
  const prefix = ownerKey(user);
  const records = new Map<string, Row>();
  const owned = (await keys<string>(db)).filter((k) => k.startsWith(prefix));
  for (const row of await getMany<Row>(owned, db))
    if (row) {
      records.set(row.id, row);
      if (user) {
        revisions.set(prefix + row.id, row.base || "");
        if (row.dirty) dirty.add(prefix + row.id);
      }
    }
  let synced = false,
    recovered = false;
  if (user && navigator.onLine)
    try {
      const docs = await getDocs(storiesFor(user));
      for (const snapshot of docs.docs) {
        const key = prefix + snapshot.id,
          cache = records.get(snapshot.id),
          remote = snapshot.data();
        if (cache?.dirty && cache.base === remote.revision) continue;
        if (cache?.dirty && cache.revision !== remote.revision && cache.story) {
          // Another device saved while offline. Keep both versions instead of overwriting.
          const story = {
            ...cache.story,
            id: uid(),
            parent: cache.story.parent || snapshot.id,
            version: "Recovered draft",
            title: cache.story.title + " · Recovered",
          };
          const copy = {
            ...cache,
            story,
            id: story.id,
            base: "",
            revision: uid(),
          };
          await set(prefix + copy.id, copy, db);
          records.set(copy.id, copy);
          dirty.add(prefix + copy.id);
          recovered = true;
        }
        const row =
          cache && cache.revision === remote.revision
            ? { ...cache, base: remote.revision, dirty: false }
            : await unpack(snapshot);
        await set(key, row, db);
        records.set(snapshot.id, row);
        revisions.set(key, row.revision);
        dirty.delete(key);
        conflicts.delete(key);
      }
      synced = (await retry(user)) === "Synced";
    } catch (e) {
      console.warn(
        "Could not refresh Storyloom library",
        e instanceof Error ? e.message : "",
      );
    }
  return {
    synced,
    recovered,
    stories: [...records.values()]
      .flatMap((row) => (row.story ? [row.story] : []))
      .sort((a, b) => b.updated - a.updated),
  };
}
export async function save(user: User | null, story: Story, remove = false) {
  const key = ownerKey(user) + story.id;
  const row: Row = {
    id: story.id,
    updated: remove ? Date.now() : story.updated,
    story: remove ? null : story,
    revision: uid(),
    base: revisions.get(key) || "",
    dirty: !!user,
  };
  await set(key, row, db);
  if (!user) return "Saved locally";
  dirty.add(key);
  if (!navigator.onLine) return "Device only";
  if (!remove) await new Promise((resolve) => setTimeout(resolve, 450));
  const latest = await get<Row>(key, db);
  if (latest?.revision === row.revision) await flush(user, key);
  return syncStatus(user);
}
