// How windows talk to each other. Today: the main screen and a presenter window on the same
// computer, via postMessage (works on the website, in blob: tabs and in offline file:// pages).
// Version 2 (phone buzzers) can add a network transport with the same send/onMessage shape.

const TAG = 'anchor-v1';

export function createLocalTransport({ role, gameId, onMessage }) {
  let peer = role === 'presenter' ? window.opener : null;

  const send = (msg) => {
    if (!peer || peer.closed) return false;
    try { peer.postMessage({ tag: TAG, gameId, ...msg }, '*'); return true; } catch (e) { return false; }
  };

  const listener = (e) => {
    const d = e.data;
    if (!d || d.tag !== TAG || d.gameId !== gameId) return;
    if (role === 'display' && e.source && e.source !== peer) { if (d.kind === 'hello') peer = e.source; else return; }
    if (role === 'presenter' && e.source !== window.opener) return;
    onMessage(d);
  };
  window.addEventListener('message', listener);

  return {
    send,
    get connected() { return !!peer && !peer.closed; },
    /** Display only: open (or focus) the presenter window. */
    openPresenter() {
      const base = location.href.split('#')[0];
      const w = window.open(base + '#presenter', 'anchor-presenter-' + gameId, 'popup,width=1100,height=800');
      if (w) { peer = w; w.focus(); }
      return !!w;
    },
  };
}
