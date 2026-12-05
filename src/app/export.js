import playerCode from '../../build-player/player.js?raw';
import { toCSV } from '../shared/csv.js';
import { formatPoints, secondChancePoints, normalizeGame } from '../shared/model.js';
import { gameWithMedia } from './storage.js';

const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = String.fromCharCode(0x2028), PS = String.fromCharCode(0x2029);
const safeJSON = (v) => JSON.stringify(v).replace(/</g, '\\u003c').split(LS).join('\\u2028').split(PS).join('\\u2029');
const safeScript = (code) => code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

export const fileName = (title, ext) =>
  (String(title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'game') + ext;

/** One self-contained HTML file: the player + the game + its media. Works offline, forever. */
export async function buildGameHtml(game) {
  const full = await gameWithMedia(game);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="Anchor">
<title>${escHtml(game.title)}</title>
<style>html,body{margin:0;background:${game.theme.bg};}</style>
</head>
<body>
<div id="anchor-root"></div>
<script>window.ANCHOR_GAME=${safeJSON(full)};</script>
<script>${safeScript(playerCode)}</script>
<script>AnchorPlayer.boot();</script>
</body>
</html>
`;
}

/** Read a game back out of an HTML file that Anchor exported. */
export function gameFromHtml(text) {
  const m = /window\.ANCHOR_GAME=(\{[\s\S]*?\});<\/script>/.exec(text);
  if (!m) throw new Error("That HTML file wasn't made with Anchor.");
  return normalizeGame(JSON.parse(m[1]));
}

export function download(name, content, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

/** Play in a new tab: exactly the same file you'd download, so it behaves identically. */
export async function playInNewTab(game, win) {
  const html = await buildGameHtml(game);
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  // Not revoked: the presenter window re-opens this same URL.
  if (win && !win.closed) win.location.href = url;
  else window.open(url, '_blank');
}

export async function downloadOffline(game) {
  download(fileName(game.title, '.html'), await buildGameHtml(game), 'text/html');
}
export async function downloadSaveFile(game) {
  const full = await gameWithMedia(game);
  download(fileName(game.title, '.anchor.json'), JSON.stringify({ anchor: 1, game: full }, null, 1), 'application/json');
}
export function downloadCSV(game) {
  download(fileName(game.title, '.csv'), toCSV(game), 'text/csv');
}

/** A printable answer key, so the host can check answers without revealing them on screen. */
export function printAnswerKey(game) {
  const s = game.settings;
  const fmt = (n) => escHtml(formatPoints(n, s));
  const sections = game.categories.map((c) => `
    <section><h2>${escHtml(c.title || 'Untitled category')}</h2>
    <table><thead><tr><th>Points</th>${s.secondChance.enabled ? '<th>2nd chance</th>' : ''}<th>Question</th><th>Answer</th></tr></thead><tbody>
    ${c.questions.map((q) => `<tr><td class="p">${fmt(q.points)}${q.dailyDouble ? '<span class="dd">Daily Double</span>' : ''}</td>
      ${s.secondChance.enabled ? `<td class="h">${fmt(secondChancePoints(q.points, s))}</td>` : ''}
      <td>${escHtml(q.question)}</td><td class="a">${escHtml(q.answer)}</td></tr>`).join('')}
    </tbody></table></section>`).join('');
  const fin = game.final.enabled ? `<section><h2>Final round: ${escHtml(game.final.category)}</h2>
    <table><tbody><tr><td>${escHtml(game.final.question)}</td><td class="a">${escHtml(game.final.answer)}</td></tr></tbody></table></section>` : '';
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escHtml(game.title)}: answer key</title><style>
    body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#111;margin:32px;}
    h1{color:#0b2566;margin:0}.sub{color:#555;margin:.3rem 0 1.4rem;font-size:13px}
    .note{background:#fff7e6;border:1px solid #f5c26b;padding:8px 12px;border-radius:8px;font-size:13px;margin-bottom:1rem}
    section{break-inside:avoid;margin-bottom:18px}
    h2{background:#0b2566;color:#fff;margin:0;padding:7px 10px;font-size:14px;text-transform:uppercase;border-bottom:3px solid #ffc928}
    table{width:100%;border-collapse:collapse;font-size:12.5px}th,td{border:1px solid #c9d3ea;padding:6px 8px;text-align:left;vertical-align:middle;white-space:pre-line}
    th{background:#eef2fb;color:#0b2566;font-size:10px;text-transform:uppercase}td.p{color:#1a4fd1;font-weight:800;white-space:nowrap;width:70px}
    td.h{color:#9a5b00;width:70px}td.a{font-weight:700;width:38%}.dd{display:block;font-size:9px;color:#9a5b00;text-transform:uppercase}
    @media print{body{margin:0}.note{display:none}}
  </style></head><body><h1>${escHtml(game.title)}: answer key</h1>
  <p class="sub">Host only. Keep this away from the players.</p>
  <p class="note">Use your browser's print dialog to print this or <b>Save as PDF</b>.</p>${sections}${fin}
  <script>addEventListener('load',()=>setTimeout(()=>print(),300));</script></body></html>`;
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  const w = window.open(url, '_blank');
  if (!w) download(fileName(game.title, '-answer-key.html'), html, 'text/html');
}
