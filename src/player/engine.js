// Pure game engine: (game, state, action) -> new state. No DOM, no audio, no clocks.
// Every screen (the main display, the presenter window, and later phone buzzers over the
// network) sends the same actions here, so adding remote devices later does not change the rules.
import { uid, secondChancePoints } from '../shared/model.js';
import { defaultIcon, resolveIcon } from '../shared/cosmetics.js';

export const STATE_VERSION = 1;

export function questionIndex(game) {
  const map = new Map();
  game.categories.forEach((c, ci) => c.questions.forEach((q, qi) => map.set(q.id, { q, c, ci, qi })));
  return map;
}

export const maxBoardValue = (game) =>
  Math.max(0, ...game.categories.flatMap((c) => c.questions.map((q) => q.points)));

export function initialState(game, teamCount) {
  const n = teamCount ?? game.settings.defaultTeams;
  return {
    v: STATE_VERSION,
    gameId: game.id,
    started: false,
    teams: Array.from({ length: n }, (_, i) => ({ id: uid('t'), name: `Team ${i + 1}`, adj: 0, icon: defaultIcon(game.theme.iconPack, i) })),
    opts: {
      timer: game.settings.timer,
      finalTimer: game.settings.finalTimer,
      deductWrong: game.settings.deductWrong,
      secondChance: { ...game.settings.secondChance },
    },
    used: {},     // questionId -> true
    marks: {},    // questionId -> { teamId: { kind: 'correct'|'second'|'wrong', delta } }
    dd: {},       // questionId -> { teamId, wager }  (Double Down tiles)
    current: null, // { qid, phase: 'dd' | 'question' | 'answer' }
    timer: null,   // { total, startedAt, elapsed }  (ms timestamps; null = no timer)
    final: { phase: 'off', wagers: {}, marks: {} }, // phase: off | wagers | question | answer | done
    results: false,
  };
}

export function timerRemaining(timer, now) {
  if (!timer) return null;
  const ms = timer.elapsed + (timer.startedAt != null ? now - timer.startedAt : 0);
  return Math.max(0, timer.total - ms / 1000);
}

const startTimer = (secs, at) => (secs > 0 ? { total: secs, startedAt: at, elapsed: 0 } : null);
const pauseTimer = (t, at) => (t && t.startedAt != null ? { ...t, startedAt: null, elapsed: t.elapsed + (at - t.startedAt) } : t);

/** Score from the board only (used for wager limits) or including the final round. */
export function teamScore(state, teamId, { includeFinal = true } = {}) {
  const team = state.teams.find((t) => t.id === teamId);
  if (!team) return 0;
  let s = team.adj;
  for (const m of Object.values(state.marks)) if (m[teamId]) s += m[teamId].delta;
  if (includeFinal) {
    const r = state.final.marks[teamId], w = state.final.wagers[teamId] || 0;
    if (r === 'correct') s += w; else if (r === 'wrong') s -= w;
  }
  return s;
}

export const ddWagerLimit = (game, state, teamId) =>
  Math.max(teamScore(state, teamId, { includeFinal: false }), maxBoardValue(game));
export const finalWagerLimit = (state, teamId) => Math.max(0, teamScore(state, teamId, { includeFinal: false }));

export const allPlayed = (game, state) =>
  game.categories.every((c) => c.questions.every((q) => state.used[q.id]));

export const ranking = (state) =>
  [...state.teams].map((t) => ({ ...t, score: teamScore(state, t.id) })).sort((a, b) => b.score - a.score);

const clampInt = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(+v || 0)));

export function reduce(game, state, action) {
  const s = structuredClone(state);
  const at = action.at ?? Date.now();
  const idx = questionIndex(game);
  const cur = s.current && idx.get(s.current.qid);

  switch (action.type) {
    case 'SETUP': {
      const teams = (action.teams || []).slice(0, 10).map((t, i) => ({
        id: t.id || uid('t'), name: String(t.name || '').trim().slice(0, 30) || `Team ${i + 1}`, adj: +t.adj || 0,
        icon: resolveIcon(t.icon) ? t.icon : defaultIcon(game.theme.iconPack, i),
      }));
      if (!teams.length) return state;
      const keep = new Set(teams.map((t) => t.id));
      for (const m of Object.values(s.marks)) for (const id of Object.keys(m)) if (!keep.has(id)) delete m[id];
      for (const [q, d] of Object.entries(s.dd)) if (!keep.has(d.teamId)) delete s.dd[q];
      for (const k of ['wagers', 'marks']) for (const id of Object.keys(s.final[k])) if (!keep.has(id)) delete s.final[k][id];
      s.teams = teams;
      if (action.opts) {
        const o = action.opts;
        s.opts = {
          timer: clampInt(o.timer, 0, 600),
          finalTimer: clampInt(o.finalTimer ?? s.opts.finalTimer, 0, 600),
          deductWrong: !!o.deductWrong,
          secondChance: { enabled: !!(o.secondChance && o.secondChance.enabled), fraction: (o.secondChance && +o.secondChance.fraction) || 0.5 },
        };
        // Re-price existing marks so a settings change applies consistently.
        for (const [qid, m] of Object.entries(s.marks)) {
          const e = idx.get(qid); if (!e || s.dd[qid]) continue;
          for (const mk of Object.values(m)) mk.delta = markDelta(mk.kind, e.q.points, s.opts);
        }
      }
      s.started = true;
      return s;
    }
    case 'OPEN': {
      const e = idx.get(action.qid);
      if (!e) return state;
      s.used[e.q.id] = true;
      s.results = false;
      if (e.q.dailyDouble && !s.dd[e.q.id]) { s.current = { qid: e.q.id, phase: 'dd' }; s.timer = null; }
      else { s.current = { qid: e.q.id, phase: 'question' }; s.timer = startTimer(s.opts.timer, at); }
      return s;
    }
    case 'DD_WAGER': {
      if (!cur || s.current.phase !== 'dd' || !s.teams.some((t) => t.id === action.teamId)) return state;
      s.dd[cur.q.id] = { teamId: action.teamId, wager: clampInt(action.wager, 0, ddWagerLimit(game, state, action.teamId)) };
      s.current.phase = 'question';
      s.timer = startTimer(s.opts.timer, at);
      return s;
    }
    case 'REVEAL': {
      if (!cur || s.current.phase === 'dd') return state;
      s.current.phase = 'answer';
      s.timer = pauseTimer(s.timer, at);
      return s;
    }
    case 'AWARD': {
      if (!cur || s.current.phase === 'dd') return state;
      const { teamId, kind } = action;
      if (!s.teams.some((t) => t.id === teamId) || !['correct', 'second', 'wrong'].includes(kind)) return state;
      const qid = cur.q.id;
      const dd = s.dd[qid];
      if (dd && (dd.teamId !== teamId || kind === 'second')) return state; // only the wagering team answers a Double Down
      if (kind === 'second' && !s.opts.secondChance.enabled) return state;
      const m = (s.marks[qid] = s.marks[qid] || {});
      if (m[teamId] && m[teamId].kind === kind) delete m[teamId];
      else {
        m[teamId] = { kind, delta: dd ? (kind === 'correct' ? dd.wager : -dd.wager) : markDelta(kind, cur.q.points, s.opts) };
        if (kind !== 'wrong') { s.current.phase = 'answer'; s.timer = pauseTimer(s.timer, at); }
      }
      if (!Object.keys(m).length) delete s.marks[qid];
      return s;
    }
    case 'CLOSE': {
      s.current = null; s.timer = null;
      if (allPlayed(game, s) && s.final.phase === 'off') {
        if (game.final.enabled) s.final.phase = 'wagers';
        else s.results = true;
      }
      return s;
    }
    case 'TIMER': {
      if (!s.timer) {
        if (action.op === 'restart' && (s.current || s.final.phase === 'question'))
          s.timer = startTimer(s.current ? s.opts.timer : s.opts.finalTimer, at);
        return s;
      }
      if (action.op === 'pause') s.timer = pauseTimer(s.timer, at);
      else if (action.op === 'resume' && s.timer.startedAt == null) s.timer = { ...s.timer, startedAt: at };
      else if (action.op === 'restart') s.timer = startTimer(s.timer.total, at);
      return s;
    }
    case 'ADJUST': {
      const t = s.teams.find((x) => x.id === action.teamId);
      if (!t) return state;
      t.adj += Math.round(+action.delta || 0);
      return s;
    }
    case 'RENAME': {
      const t = s.teams.find((x) => x.id === action.teamId);
      const name = String(action.name || '').trim().slice(0, 30);
      if (!t || !name) return state;
      t.name = name;
      return s;
    }
    case 'FINAL_START': {
      if (!game.final.enabled) return state;
      s.current = null; s.timer = null; s.results = false;
      s.final = { phase: 'wagers', wagers: {}, marks: {} };
      return s;
    }
    case 'FINAL_WAGER': {
      if (s.final.phase !== 'wagers' || !s.teams.some((t) => t.id === action.teamId)) return state;
      s.final.wagers[action.teamId] = clampInt(action.wager, 0, finalWagerLimit(state, action.teamId));
      return s;
    }
    case 'FINAL_QUESTION': {
      if (s.final.phase !== 'wagers') return state;
      for (const t of s.teams) if (s.final.wagers[t.id] == null) s.final.wagers[t.id] = 0;
      s.final.phase = 'question';
      s.timer = startTimer(s.opts.finalTimer, at);
      return s;
    }
    case 'FINAL_REVEAL': {
      if (s.final.phase !== 'question') return state;
      s.final.phase = 'answer';
      s.timer = pauseTimer(s.timer, at);
      return s;
    }
    case 'FINAL_MARK': {
      if (!['question', 'answer'].includes(s.final.phase) || !['correct', 'wrong'].includes(action.result)) return state;
      if (s.final.marks[action.teamId] === action.result) delete s.final.marks[action.teamId];
      else s.final.marks[action.teamId] = action.result;
      if (s.final.phase === 'question') { s.final.phase = 'answer'; s.timer = pauseTimer(s.timer, at); }
      return s;
    }
    case 'FINAL_END': {
      if (s.final.phase === 'off') return state;
      s.final.phase = 'done'; s.timer = null; s.results = true;
      return s;
    }
    case 'RESULTS': {
      s.results = !!action.show;
      if (s.results) { s.current = null; s.timer = null; }
      return s;
    }
    case 'NEW_GAME': {
      const fresh = initialState(game, 0);
      return { ...fresh, started: true, opts: s.opts, teams: s.teams.map((t) => ({ ...t, adj: 0 })) };
    }
    default:
      return state;
  }
}

function markDelta(kind, points, opts) {
  if (kind === 'correct') return points;
  if (kind === 'second') return secondChancePoints(points, opts);
  return opts.deductWrong ? -points : 0;
}
