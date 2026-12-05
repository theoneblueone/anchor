// Share links: the whole game is compressed into the link itself, so nothing is stored on a server.
// Uploaded images and audio are left out (they are too big for a link).

const b64url = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64url = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

async function pipe(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export function stripMedia(game) {
  const g = structuredClone(game);
  delete g.media;
  let removed = 0;
  for (const c of g.categories) for (const q of c.questions) {
    if (q.questionImage) { q.questionImage = null; removed++; }
    if (q.answerImage) { q.answerImage = null; removed++; }
  }
  for (const [k, t] of Object.entries(g.audio.tracks)) if (t.type === 'media') { g.audio.tracks[k] = { type: 'none' }; removed++; }
  return { game: g, removed };
}

export async function encodeShare(game) {
  const { game: g, removed } = stripMedia(game);
  const json = new TextEncoder().encode(JSON.stringify(g));
  return { code: b64url(await pipe(json, new CompressionStream('deflate-raw'))), removed };
}

export async function decodeShare(code) {
  const bytes = await pipe(fromB64url(code), new DecompressionStream('deflate-raw'));
  return JSON.parse(new TextDecoder().decode(bytes));
}
