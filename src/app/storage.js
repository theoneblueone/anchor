// Games live in the browser's IndexedDB: no server, no account, free forever.
// Images and audio are stored as Blobs next to the games.
// A future cloud-sync version can implement this same interface against a server.
import { normalizeGame, mediaIds, uid } from '../shared/model.js';

let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open('anchor', 1);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('games')) d.createObjectStore('games', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('media')) d.createObjectStore('media', { keyPath: 'id' }).createIndex('gameId', 'gameId');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('This browser blocked storage (private mode?).'));
  });
  return dbp;
}

function tx(store, mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction(store, mode);
    const s = t.objectStore(store);
    const out = Promise.resolve(fn(s, t));
    out.catch(() => {});
    t.oncomplete = () => resolve(out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Storage is full. Remove large images or audio, or delete old games.'));
  }));
}
const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const listGames = () =>
  tx('games', 'readonly', (s) => req(s.getAll())).then((gs) => gs.map(normalizeGame).sort((a, b) => b.updatedAt - a.updatedAt));
export const getGame = (id) => tx('games', 'readonly', (s) => req(s.get(id))).then((g) => (g ? normalizeGame(g) : null));
export function saveGame(game, { touch = true } = {}) {
  const g = structuredClone(game);
  delete g.media;
  if (touch) g.updatedAt = Date.now();
  return tx('games', 'readwrite', (s) => req(s.put(g))).then(() => g);
}

export async function deleteGame(id) {
  const ids = await tx('media', 'readonly', (s) => req(s.index('gameId').getAllKeys(id)));
  await tx('media', 'readwrite', (s) => Promise.all(ids.map((k) => req(s.delete(k)))));
  await tx('games', 'readwrite', (s) => req(s.delete(id)));
}

export async function addMedia(gameId, file) {
  const id = uid('m');
  await tx('media', 'readwrite', (s) => req(s.put({ id, gameId, name: file.name || 'file', type: file.type, size: file.size, blob: file })));
  return id;
}
export const getMedia = (id) => tx('media', 'readonly', (s) => req(s.get(id)));
export const deleteMedia = (id) => tx('media', 'readwrite', (s) => req(s.delete(id)));

/** Remove media that the game no longer references (e.g. after replacing an image). */
export async function pruneMedia(game) {
  const keep = new Set(mediaIds(game));
  const ids = await tx('media', 'readonly', (s) => req(s.index('gameId').getAllKeys(game.id)));
  const drop = ids.filter((k) => !keep.has(k));
  if (drop.length) await tx('media', 'readwrite', (s) => Promise.all(drop.map((k) => req(s.delete(k)))));
}

export const blobToDataURL = (blob) => new Promise((res, rej) => {
  const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob);
});
const dataURLToBlob = async (url) => (await fetch(url)).blob();

/** game + all its media as data URLs (for files, offline HTML and playing). */
export async function gameWithMedia(game) {
  const g = structuredClone(game);
  g.media = {};
  for (const id of mediaIds(game)) {
    const m = await getMedia(id);
    if (m) g.media[id] = await blobToDataURL(m.blob);
  }
  return g;
}

/** Store an imported game (with embedded media) under fresh ids so it never clashes with existing games. */
export async function importGame(raw) {
  const g = normalizeGame(raw);
  const media = g.media || {};
  delete g.media;
  g.id = uid('g');
  g.createdAt = g.updatedAt = Date.now();
  const remap = {};
  for (const [oldId, url] of Object.entries(media)) {
    if (typeof url !== 'string' || !url.startsWith('data:')) continue;
    try {
      const blob = await dataURLToBlob(url);
      remap[oldId] = await addMedia(g.id, new File([blob], oldId, { type: blob.type }));
    } catch (e) { /* skip broken media */ }
  }
  const fix = (id) => (id && remap[id]) || null;
  for (const c of g.categories) for (const q of c.questions) { q.questionImage = fix(q.questionImage); q.answerImage = fix(q.answerImage); }
  for (const [k, t] of Object.entries(g.audio.tracks)) if (t.type === 'media') g.audio.tracks[k] = remap[t.id] ? { ...t, id: remap[t.id] } : { type: 'none' };
  return saveGame(g, { touch: false });
}

export async function storageEstimate() {
  try { return await navigator.storage.estimate(); } catch (e) { return null; }
}
export async function requestPersistence() {
  try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; }
}
