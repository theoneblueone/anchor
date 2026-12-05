import { newGame, uid } from './model.js';

/** RFC 4180 CSV parser: handles quotes, escaped quotes, commas and newlines inside cells. */
export function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const cell = (v) => {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

export function toCSV(game) {
  const out = [['Category', 'Points', 'Question', 'Answer', 'Double Down']];
  for (const c of game.categories) for (const q of c.questions)
    out.push([c.title, q.points, q.question, q.answer, q.dailyDouble ? 'yes' : '']);
  if (game.final.enabled || game.final.question)
    out.push(['FINAL: ' + game.final.category, '', game.final.question, game.final.answer, '']);
  return '﻿' + out.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/**
 * Build a game from a CSV. Needs columns named Category, Question and Answer
 * (Points and Double Down are optional). A category starting with "FINAL:" becomes the final round.
 */
export function gameFromCSV(text, title = 'Imported game') {
  const rows = parseCSV(text);
  if (rows.length < 2) throw new Error('That CSV has no questions in it.');
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (...names) => head.findIndex((h) => names.includes(h));
  const ci = col('category', 'categories', 'topic');
  const pi = col('points', 'point', 'value', 'score');
  const qi = col('question', 'clue', 'prompt');
  const ai = col('answer', 'response', 'solution');
  const di = col('double down', 'doubledown', 'daily double', 'dailydouble', 'dd');
  if (ci < 0 || qi < 0 || ai < 0)
    throw new Error('The first row must have column headings including Category, Question and Answer.');
  const g = newGame(title);
  g.categories = [];
  const byName = new Map();
  for (const r of rows.slice(1)) {
    const cat = (r[ci] || '').trim();
    const question = (r[qi] || '').trim(), answer = (r[ai] || '').trim();
    if (/^final\s*:/i.test(cat)) {
      g.final = { enabled: true, category: cat.replace(/^final\s*:\s*/i, ''), question, answer };
      continue;
    }
    if (!cat && !question) continue;
    let c = byName.get(cat);
    if (!c) { c = { id: uid('c'), title: cat, questions: [] }; byName.set(cat, c); g.categories.push(c); }
    const pts = parseInt(String(r[pi] ?? '').replace(/[^0-9]/g, ''), 10);
    c.questions.push({
      id: uid('q'),
      points: Number.isFinite(pts) ? pts : (c.questions.length + 1) * 100,
      question, answer, questionImage: null, answerImage: null,
      dailyDouble: di >= 0 && /^(y|yes|true|1|x)$/i.test((r[di] || '').trim()),
    });
  }
  if (!g.categories.length) throw new Error('No questions were found in that CSV.');
  return g;
}
