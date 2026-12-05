import '@fontsource-variable/plus-jakarta-sans/wght.css';
import '@fontsource/bebas-neue/400.css';
import './app.css';
import { clear } from './ui.js';
import { renderLibrary } from './library.js';
import { renderEditor } from './editor.js';
import { renderAbout } from './about.js';
import { renderShareImport } from './library.js';

const app = document.getElementById('app');
let cleanup = null;

async function route() {
  for (const d of document.querySelectorAll('dialog')) d.close();
  if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; }
  const hash = location.hash.replace(/^#/, '') || '/';
  const [, view, arg] = hash.split('/');
  for (const a of document.querySelectorAll('header.site nav a'))
    a.toggleAttribute('aria-current', a.getAttribute('href') === '#/' + (view || ''));
  clear(app);
  window.scrollTo(0, 0);
  try {
    if (view === 'edit' && arg) cleanup = await renderEditor(app, decodeURIComponent(arg));
    else if (view === 'about') renderAbout(app);
    else if (view === 'import' && arg) await renderShareImport(app, arg);
    else await renderLibrary(app);
  } catch (e) {
    console.error(e);
    app.textContent = 'Something went wrong: ' + e.message;
  }
}

window.addEventListener('hashchange', route);
route();
