import { h, clear, toast, pickFile, relTime, menuButton } from './ui.js';
import { listGames, saveGame, deleteGame, importGame, getGame, storageEstimate, requestPersistence, gameWithMedia } from './storage.js';
import { newGame, gameStats, normalizeGame } from '../shared/model.js';
import { gameFromCSV } from '../shared/csv.js';
import { decodeShare } from '../shared/share.js';
import { gameFromHtml, playInNewTab, downloadOffline, downloadSaveFile, download } from './export.js';
import { sampleGame } from './sample.js';

const titleFromFile = (name) =>
  name.replace(/\.csv$/i, '').replace(/[-_]+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase()) || 'Imported game';

/** Turn any supported file into a stored game. */
export async function importFile(file) {
  const text = await file.text();
  const name = file.name.toLowerCase();
  let raw;
  if (name.endsWith('.csv')) raw = gameFromCSV(text, titleFromFile(file.name));
  else if (name.endsWith('.html') || name.endsWith('.htm')) raw = gameFromHtml(text);
  else {
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error("That file isn't a game file Anchor can read."); }
    if (data && data.anchor && data.game) raw = data.game;
    else if (data && Array.isArray(data.categories)) raw = data;
    else if (data && Array.isArray(data.games)) { // full backup
      for (const g of data.games) await importGame(g);
      return { count: data.games.length };
    } else throw new Error("That file isn't a game file Anchor can read.");
  }
  return { game: await importGame(raw) };
}

function thumb(game) {
  const cols = Math.max(1, Math.min(6, game.categories.length));
  const t = game.theme;
  const el = h('div', { class: 'thumb', style: { background: t.bg, gridTemplateColumns: `repeat(${cols}, 1fr)` } });
  for (let i = 0; i < cols * 4; i++) el.append(h('i', { style: { background: i < cols ? `color-mix(in srgb, ${t.tile} 60%, ${t.bg})` : t.tile } }));
  return el;
}

export async function renderLibrary(app) {
  document.title = 'Anchor: host your own quiz show';
  let games;
  try { games = await listGames(); } catch (e) {
    app.append(h('div', { class: 'wrap' }, h('div', { class: 'notice' }, h('p', null,
      "This browser isn't letting Anchor save games (it may be in private mode, or storage is blocked). Try a normal window in Chrome, Edge, Firefox or Safari."))));
    return;
  }
  const wrap = h('div', { class: 'wrap' });
  app.append(wrap);

  const create = async (g) => { const s = await saveGame(g, { touch: false }); location.hash = '#/edit/' + s.id; };
  const doImport = async () => {
    const f = await pickFile('.json,.csv,.html,.htm,application/json,text/csv,text/html');
    if (!f) return;
    try {
      const r = await importFile(f);
      if (r.game) { toast(`Imported "${r.game.title}"`); location.hash = '#/edit/' + r.game.id; }
      else { toast(`Restored ${r.count} games`); renderLibrary(clear(app)); }
    } catch (e) { alert(e.message); }
  };

  wrap.append(h('div', { class: 'hero' },
    h('div', null, h('h1', null, games.length ? 'My games' : 'Host your own quiz show'),
      h('p', null, 'Build a board of categories and questions, then run it on any screen. Free, no account, and it works offline.')),
    h('div', { class: 'inline' },
      h('button', { class: 'btn', onclick: doImport, title: 'Anchor save files (.json), spreadsheets (.csv) or downloaded games (.html)' }, 'Import'),
      h('button', { class: 'btn primary', onclick: () => create(newGame()) }, '+ New game'))));

  if (!games.length) {
    wrap.append(h('div', { class: 'empty' },
      h('h2', null, 'No games yet'),
      h('p', { class: 'muted' }, 'Start from scratch, import a spreadsheet, or try a ready-made game to see how it works.'),
      h('div', { class: 'inline', style: { justifyContent: 'center', marginTop: '1rem' } },
        h('button', { class: 'btn', onclick: () => create(sampleGame()) }, 'Try the sample game'),
        h('button', { class: 'btn', onclick: doImport }, 'Import a CSV'),
        h('button', { class: 'btn primary', onclick: () => create(newGame()) }, '+ New game')),
      h('p', { class: 'muted small', style: { marginTop: '1.2rem' } },
        'Spreadsheet format: a header row with Category, Points, Question, Answer (and optionally Daily Double).')));
  } else {
    const grid = h('div', { class: 'grid' });
    for (const g of games) {
      const st = gameStats(g);
      grid.append(h('article', { class: 'card' },
        thumb(g),
        h('div', { class: 'body' },
          h('h3', null, g.title),
          h('div', { class: 'meta' }, `${st.categories} categories · ${st.questions} questions`, st.filled < st.questions ? ` · ${st.questions - st.filled} unfinished` : '', ' · edited ', relTime(g.updatedAt))),
        h('div', { class: 'acts' },
          h('a', { class: 'btn', href: '#/edit/' + g.id }, 'Edit'),
          h('button', { class: 'btn primary', onclick: async () => { const w = window.open('', '_blank'); await playInNewTab(await getGame(g.id), w); } }, '▶ Play'),
          menuButton('More ▾', [
            { label: 'Download offline game', hint: 'One .html file that plays anywhere, no internet', onClick: () => downloadOffline(g) },
            { label: 'Save a backup file', hint: '.json you can import later or on another computer', onClick: () => downloadSaveFile(g) },
            { label: 'Duplicate', onClick: async () => { const full = await gameWithMedia(g); full.title += ' (copy)'; await importGame(full); renderLibrary(clear(app)); } },
            { label: 'Delete…', onClick: async () => { if (confirm(`Delete "${g.title}"? This can't be undone.`)) { await deleteGame(g.id); toast('Deleted'); renderLibrary(clear(app)); } } },
          ], 'btn ghost'))));
    }
    wrap.append(grid);
  }

  // Honest storage notice + one-click backup.
  const est = await storageEstimate();
  const used = est && est.usage ? ` (${(est.usage / 1048576).toFixed(1)} MB used)` : '';
  wrap.append(h('div', { class: 'notice' },
    h('div', null,
      h('p', null, h('b', null, 'Your games are saved in this browser only'), used, '. Clearing your browsing data, or switching computers or browsers, leaves them behind, so save a backup now and then.'),
      games.length ? h('p', { style: { marginTop: '.6rem' } }, h('button', {
        class: 'btn', onclick: async () => {
          const all = [];
          for (const g of games) all.push(await gameWithMedia(g));
          download(`anchor-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ anchor: 1, games: all }), 'application/json');
        },
      }, 'Back up all games')) : null)));
  requestPersistence();

  wrap.append(h('p', { class: 'site-foot' }, 'Anchor is free to use. It is not affiliated with or endorsed by Jeopardy! or Sony Pictures Television. ',
    h('a', { href: '#/about' }, 'About & music rights')));
}

export async function renderShareImport(app, code) {
  const wrap = h('div', { class: 'wrap' });
  app.append(wrap);
  let game;
  try { game = normalizeGame(await decodeShare(code)); } catch (e) {
    wrap.append(h('div', { class: 'panel' }, h('h2', null, 'This link is broken'), h('p', { class: 'muted' }, 'It may have been cut off when it was copied. Ask for the link again, or for a game file instead.'), h('a', { class: 'btn', href: '#/' }, 'Go to my games')));
    return;
  }
  const st = gameStats(game);
  wrap.append(h('div', { class: 'panel', style: { maxWidth: '560px', margin: '0 auto' } },
    thumb(game),
    h('h2', { style: { marginTop: '1rem' } }, game.title),
    h('p', { class: 'muted' }, `${st.categories} categories · ${st.questions} questions${game.final.enabled ? ' · final round' : ''}`),
    h('p', null, 'Someone shared this game with you. Add it to your games to play it or make your own version.'),
    h('div', { class: 'inline' },
      h('a', { class: 'btn', href: '#/' }, 'Cancel'),
      h('button', { class: 'btn primary', onclick: async () => { const g = await importGame(game); history.replaceState(null, '', '#/'); location.hash = '#/edit/' + g.id; } }, 'Add to my games'))));
}
