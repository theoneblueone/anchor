import { BOARD_STYLES, ICON_PACKS } from './cosmetics.js';

// The Anchor game format. Every saved game, share link and offline file uses it.
// `schema` lets future versions (accounts, cloud sync, phone buzzers) migrate old games.

export const SCHEMA = 1;

export const uid = (p = '') =>
  p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const AUDIO_EVENTS = [
  { key: 'intro', label: 'Game start', hint: 'Plays when the board first appears' },
  { key: 'think', label: 'Thinking music', hint: 'Loops while the question timer runs', loop: true },
  { key: 'dailyDouble', label: 'Double Down', hint: 'Plays when a Double Down tile is found' },
  { key: 'correct', label: 'Correct answer', hint: 'Plays when a team is marked right' },
  { key: 'wrong', label: 'Wrong answer', hint: 'Plays when a team is marked wrong' },
  { key: 'timeUp', label: "Time's up", hint: 'Plays when the timer runs out' },
  { key: 'final', label: 'Final round music', hint: 'Loops while teams answer the final question', loop: true },
  { key: 'winner', label: 'Winner', hint: 'Plays on the final scores screen' },
];

export const DEFAULT_AUDIO = {
  intro: { type: 'builtin', id: 'opening-bell' },
  think: { type: 'builtin', id: 'ticking-clock' },
  dailyDouble: { type: 'builtin', id: 'spotlight' },
  correct: { type: 'builtin', id: 'ding-ding' },
  wrong: { type: 'builtin', id: 'buzzer' },
  timeUp: { type: 'builtin', id: 'times-up' },
  final: { type: 'builtin', id: 'lounge-wait' },
  winner: { type: 'builtin', id: 'victory-lap' },
};

// tier 'plus' themes are Anchor Plus cosmetics (see cosmetics.js). Colours stay editable for everyone.
export const THEMES = {
  classic: { name: 'Classic Blue', tier: 'free', style: 'classic', bg: '#061640', tile: '#1a4fd1', points: '#ffc928', text: '#ffffff', accent: '#ffc928' },
  midnight: { name: 'Midnight', tier: 'free', style: 'classic', bg: '#0b0d17', tile: '#2a2f45', points: '#7dd3fc', text: '#f1f5f9', accent: '#38bdf8' },
  sunset: { name: 'Sunset', tier: 'free', style: 'classic', bg: '#3b0a2a', tile: '#c2410c', points: '#fde68a', text: '#fff7ed', accent: '#fbbf24' },
  forest: { name: 'Forest', tier: 'free', style: 'classic', bg: '#052e1c', tile: '#15803d', points: '#fef08a', text: '#f0fdf4', accent: '#facc15' },
  grape: { name: 'Grape', tier: 'free', style: 'classic', bg: '#1e0b3a', tile: '#7c3aed', points: '#fde047', text: '#faf5ff', accent: '#f0abfc' },
  daylight: { name: 'Daylight', tier: 'free', style: 'classic', bg: '#e8eef9', tile: '#ffffff', points: '#1d4ed8', text: '#0f172a', accent: '#1d4ed8' },
  neon: { name: 'Neon Arcade', tier: 'plus', style: 'neon', bg: '#07001a', tile: '#14002e', points: '#39ff14', text: '#f0e6ff', accent: '#ff2bd6' },
  goldrush: { name: 'Gold Rush', tier: 'plus', style: 'gold', bg: '#120d02', tile: '#3a2a05', points: '#2a1d00', text: '#fff6dc', accent: '#ffcf4d' },
  glass: { name: 'Frosted Glass', tier: 'plus', style: 'glass', bg: '#101935', tile: '#5b8def', points: '#ffffff', text: '#ffffff', accent: '#7dd3fc' },
};

// display = points, categories and headings; stack = question text and UI.
// "Broadcast" fonts are bundled into the player (they work offline); the rest are system fonts.
const SANS = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
export const FONTS = {
  broadcast: { name: 'Broadcast', stack: SANS, display: '"Bebas Neue", Impact, "Arial Narrow Bold", sans-serif' },
  modern: { name: 'Modern', stack: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif', display: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif' },
  showtime: { name: 'Showtime', stack: SANS, display: 'Impact, Haettenschweiler, "Arial Narrow Bold", "Franklin Gothic Bold", sans-serif' },
  rounded: { name: 'Rounded', stack: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Nunito", "Varela Round", system-ui, sans-serif', display: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Nunito", system-ui, sans-serif' },
  classic: { name: 'Classic serif', stack: 'Georgia, "Times New Roman", Times, serif', display: 'Georgia, "Times New Roman", Times, serif' },
  typewriter: { name: 'Typewriter', stack: '"Courier New", Courier, ui-monospace, monospace', display: '"Courier New", Courier, ui-monospace, monospace' },
};

export function themeFromPreset(key, keep = {}) {
  const th = THEMES[key] || THEMES.classic;
  return {
    preset: THEMES[key] ? key : 'classic', style: th.style,
    bg: th.bg, tile: th.tile, points: th.points, text: th.text, accent: th.accent,
    font: keep.font || 'broadcast', iconPack: keep.iconPack || 'shapes',
  };
}

export const defaultSettings = () => ({
  timer: 30,
  finalTimer: 30,
  deductWrong: false,
  secondChance: { enabled: true, fraction: 0.5 },
  currency: '$',
  currencyAfter: false,
  defaultTeams: 3,
});

export function newQuestion(points = 100) {
  return { id: uid('q'), points, question: '', answer: '', questionImage: null, answerImage: null, dailyDouble: false };
}

export function newCategory(title = 'New category', rows = 5, step = 100) {
  return { id: uid('c'), title, questions: Array.from({ length: rows }, (_, i) => newQuestion(step * (i + 1))) };
}

export function newGame(title = 'Untitled game') {
  const now = Date.now();
  return {
    schema: SCHEMA,
    id: uid('g'),
    title,
    createdAt: now,
    updatedAt: now,
    categories: Array.from({ length: 5 }, (_, i) => newCategory(`Category ${i + 1}`)),
    final: { enabled: false, category: '', question: '', answer: '' },
    settings: defaultSettings(),
    theme: themeFromPreset('classic'),
    audio: { volume: 0.7, tracks: { ...DEFAULT_AUDIO } },
  };
}

const str = (v, d = '') => (typeof v === 'string' ? v : v == null ? d : String(v));
const num = (v, d) => (Number.isFinite(+v) && v !== '' && v != null ? +v : d);
const color = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d);

/** Accept any (possibly old, partial or hand-edited) game object and return a valid one. */
export function normalizeGame(input) {
  if (!input || typeof input !== 'object') throw new Error('Not an Anchor game file.');
  const base = newGame();
  const g = { ...base, ...input };
  g.schema = SCHEMA;
  g.id = str(input.id) || base.id;
  g.title = str(input.title, 'Untitled game').slice(0, 120) || 'Untitled game';
  g.createdAt = num(input.createdAt, base.createdAt);
  g.updatedAt = num(input.updatedAt, base.updatedAt);
  const cats = Array.isArray(input.categories) ? input.categories : [];
  g.categories = cats.map((c) => ({
    id: str(c && c.id) || uid('c'),
    title: str(c && (c.title ?? c.category)),
    questions: (Array.isArray(c && c.questions) ? c.questions : []).map((q) => ({
      id: str(q && q.id) || uid('q'),
      points: Math.max(0, Math.round(num(q && q.points, 0))),
      question: str(q && q.question),
      answer: str(q && q.answer),
      questionImage: (q && q.questionImage) || null,
      answerImage: (q && q.answerImage) || null,
      dailyDouble: !!(q && q.dailyDouble),
    })),
  }));
  const f = input.final || {};
  g.final = { enabled: !!f.enabled, category: str(f.category), question: str(f.question), answer: str(f.answer) };
  const s = { ...defaultSettings(), ...(input.settings || {}) };
  const sc = { ...defaultSettings().secondChance, ...((input.settings && input.settings.secondChance) || {}) };
  g.settings = {
    timer: Math.min(600, Math.max(0, Math.round(num(s.timer, 30)))),
    finalTimer: Math.min(600, Math.max(0, Math.round(num(s.finalTimer, 30)))),
    deductWrong: !!s.deductWrong,
    secondChance: { enabled: !!sc.enabled, fraction: Math.min(1, Math.max(0.05, num(sc.fraction, 0.5))) },
    currency: str(s.currency, '$').slice(0, 4),
    currencyAfter: !!s.currencyAfter,
    defaultTeams: Math.min(10, Math.max(1, Math.round(num(s.defaultTeams, 3)))),
  };
  const t = input.theme || {};
  const preset = THEMES[t.preset] ? t.preset : 'custom';
  const tb = THEMES[t.preset] || THEMES.classic;
  g.theme = {
    preset,
    bg: color(t.bg, tb.bg), tile: color(t.tile, tb.tile), points: color(t.points, tb.points),
    text: color(t.text, tb.text), accent: color(t.accent, tb.accent),
    font: FONTS[t.font] ? t.font : 'broadcast',
    style: BOARD_STYLES[t.style] ? t.style : (THEMES[t.preset] ? THEMES[t.preset].style : 'classic'),
    iconPack: ICON_PACKS[t.iconPack] ? t.iconPack : 'shapes',
  };
  const a = input.audio || {};
  const tracks = { ...DEFAULT_AUDIO };
  for (const { key } of AUDIO_EVENTS) {
    const tr = a.tracks && a.tracks[key];
    if (tr && ['builtin', 'media', 'none'].includes(tr.type)) tracks[key] = { ...tr };
  }
  g.audio = { volume: Math.min(1, Math.max(0, num(a.volume, 0.7))), tracks };
  if (input.media && typeof input.media === 'object') g.media = input.media; else delete g.media;
  return g;
}

/** Every media id the game refers to (images + uploaded audio). */
export function mediaIds(game) {
  const ids = new Set();
  for (const c of game.categories) for (const q of c.questions) {
    if (q.questionImage) ids.add(q.questionImage);
    if (q.answerImage) ids.add(q.answerImage);
  }
  for (const t of Object.values(game.audio.tracks)) if (t.type === 'media' && t.id) ids.add(t.id);
  return [...ids];
}

export function formatPoints(n, settings) {
  const sym = settings.currency || '';
  const abs = Math.abs(n).toLocaleString('en-US');
  const s = settings.currencyAfter ? abs + sym : sym + abs;
  return (n < 0 ? '−' : '') + s;
}

export const secondChancePoints = (points, settings) =>
  Math.round(points * settings.secondChance.fraction);

export function gameStats(game) {
  const qs = game.categories.flatMap((c) => c.questions);
  return {
    categories: game.categories.length,
    questions: qs.length,
    filled: qs.filter((q) => q.question.trim() && q.answer.trim()).length,
    dailyDoubles: qs.filter((q) => q.dailyDouble).length,
  };
}
