import { describe, it, expect } from 'vitest';
import { newGame, normalizeGame } from '../src/shared/model.js';
import { reduce, initialState, teamScore, ddWagerLimit, ranking } from '../src/player/engine.js';
import { gameFromCSV, toCSV, parseCSV } from '../src/shared/csv.js';

function setup(mod = (g) => g) {
  const game = mod(newGame('Test'));
  let st = initialState(game, 3);
  const [a, b, c] = st.teams.map((t) => t.id);
  const run = (action) => (st = reduce(game, st, { at: 1000, ...action }));
  run({ type: 'SETUP', teams: st.teams });
  return { game, run, get st() { return st; }, a, b, c };
}

describe('scoring', () => {
  it('awards full points and toggles off on second click', () => {
    const t = setup();
    const q = t.game.categories[0].questions[2]; // 300
    t.run({ type: 'OPEN', qid: q.id });
    t.run({ type: 'AWARD', teamId: t.a, kind: 'correct' });
    expect(teamScore(t.st, t.a)).toBe(300);
    expect(t.st.current.phase).toBe('answer');
    t.run({ type: 'AWARD', teamId: t.a, kind: 'correct' });
    expect(teamScore(t.st, t.a)).toBe(0);
  });

  it('2nd chance gives half points and a wrong answer does not reveal', () => {
    const t = setup();
    const q = t.game.categories[0].questions[2];
    t.run({ type: 'OPEN', qid: q.id });
    t.run({ type: 'AWARD', teamId: t.a, kind: 'wrong' });
    expect(t.st.current.phase).toBe('question');
    expect(teamScore(t.st, t.a)).toBe(0); // no deduction by default
    t.run({ type: 'AWARD', teamId: t.b, kind: 'second' });
    expect(teamScore(t.st, t.b)).toBe(150);
  });

  it('deducts for wrong answers when enabled, and re-prices when settings change', () => {
    const t = setup();
    const q = t.game.categories[1].questions[0];
    t.run({ type: 'OPEN', qid: q.id });
    t.run({ type: 'AWARD', teamId: t.a, kind: 'wrong' });
    t.run({ type: 'AWARD', teamId: t.b, kind: 'second' });
    t.run({ type: 'SETUP', teams: t.st.teams, opts: { ...t.st.opts, deductWrong: true, secondChance: { enabled: true, fraction: 0.25 } } });
    expect(teamScore(t.st, t.a)).toBe(-100);
    expect(teamScore(t.st, t.b)).toBe(25);
  });

  it('daily double: only the wagering team, capped wager, plus or minus the wager', () => {
    const t = setup((g) => { g.categories[0].questions[0].dailyDouble = true; return g; });
    const q = t.game.categories[0].questions[0];
    t.run({ type: 'OPEN', qid: q.id });
    expect(t.st.current.phase).toBe('dd');
    expect(ddWagerLimit(t.game, t.st, t.a)).toBe(500);
    t.run({ type: 'DD_WAGER', teamId: t.a, wager: 99999 });
    expect(t.st.dd[q.id].wager).toBe(500);
    t.run({ type: 'AWARD', teamId: t.b, kind: 'correct' }); // ignored
    expect(teamScore(t.st, t.b)).toBe(0);
    t.run({ type: 'AWARD', teamId: t.a, kind: 'wrong' });
    expect(teamScore(t.st, t.a)).toBe(-500);
  });

  it('final round flows from the last tile to results', () => {
    const t = setup((g) => {
      g.categories = [g.categories[0]]; g.categories[0].questions = g.categories[0].questions.slice(0, 1);
      g.final = { enabled: true, category: 'X', question: 'Q', answer: 'A' };
      return g;
    });
    const q = t.game.categories[0].questions[0];
    t.run({ type: 'OPEN', qid: q.id });
    t.run({ type: 'AWARD', teamId: t.a, kind: 'correct' });
    t.run({ type: 'CLOSE' });
    expect(t.st.final.phase).toBe('wagers');
    t.run({ type: 'FINAL_WAGER', teamId: t.a, wager: 1000 });
    expect(t.st.final.wagers[t.a]).toBe(100); // capped at current score
    t.run({ type: 'FINAL_QUESTION' });
    t.run({ type: 'FINAL_MARK', teamId: t.a, result: 'correct' });
    t.run({ type: 'FINAL_END' });
    expect(t.st.results).toBe(true);
    expect(ranking(t.st)[0]).toMatchObject({ id: t.a, score: 200 });
  });

  it('new game keeps teams and clears scores', () => {
    const t = setup();
    t.run({ type: 'ADJUST', teamId: t.a, delta: 300 });
    t.run({ type: 'NEW_GAME' });
    expect(t.st.teams.map((x) => x.id)).toEqual([t.a, t.b, t.c]);
    expect(teamScore(t.st, t.a)).toBe(0);
  });
});

describe('csv', () => {
  it('round-trips quotes, commas and newlines', () => {
    const g = newGame('CSV');
    g.categories[0].title = 'He said, "hi"';
    g.categories[0].questions[0].question = 'Line one\nLine two';
    g.final = { enabled: true, category: 'Last', question: 'FQ', answer: 'FA' };
    const back = gameFromCSV(toCSV(g));
    expect(back.categories[0].title).toBe('He said, "hi"');
    expect(back.categories[0].questions[0].question).toBe('Line one\nLine two');
    expect(back.final).toMatchObject({ enabled: true, category: 'Last', question: 'FQ' });
  });
  it('reads the old Anchor Trivia export format', () => {
    const csv = '﻿Category,Points,Question,Answer,Wrong1,Wrong2,Wrong3\r\nA,100,Q1,A1,,,\r\nA,200,Q2,A2,,,\r\nB,100,"Q, 3",A3,,,\r\n';
    const g = gameFromCSV(csv);
    expect(g.categories.map((c) => c.title)).toEqual(['A', 'B']);
    expect(g.categories[1].questions[0].question).toBe('Q, 3');
    expect(parseCSV('a,b\n"x""y",z')[1]).toEqual(['x"y', 'z']);
  });
});

describe('normalizeGame', () => {
  it('repairs a partial or hand-edited file', () => {
    const g = normalizeGame({ title: 'Hi', categories: [{ category: 'Old', questions: [{ question: 'q', answer: 'a', points: '200' }] }], theme: { bg: 'red' } });
    expect(g.categories[0].title).toBe('Old');
    expect(g.categories[0].questions[0].points).toBe(200);
    expect(g.theme.bg).toMatch(/^#/);
    expect(g.audio.tracks.think.type).toBe('builtin');
  });
});

import { encodeShare, decodeShare } from '../src/shared/share.js';
describe('share links', () => {
  it('round-trips a game and strips media', async () => {
    const g = newGame('Share');
    g.categories[0].questions[0].question = 'Ünïcödé ✓ question';
    g.categories[0].questions[1].questionImage = 'm123';
    g.audio.tracks.think = { type: 'media', id: 'm9' };
    const { code, removed } = await encodeShare(g);
    expect(removed).toBe(2);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    const back = normalizeGame(await decodeShare(code));
    expect(back.categories[0].questions[0].question).toBe('Ünïcödé ✓ question');
    expect(back.categories[0].questions[1].questionImage).toBeNull();
    expect(back.audio.tracks.think.type).toBe('none');
  });
});

import { verifyLicenseToken, canUse } from '../src/app/entitlements.js';
import { resolveIcon, plusItemsUsed } from '../src/shared/cosmetics.js';
describe('Anchor Plus licences', () => {
  const b64u = (bytes) => Buffer.from(bytes).toString('base64url');
  async function sign(payload, privateKey) {
    const p = b64u(new TextEncoder().encode(JSON.stringify(payload)));
    const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, new TextEncoder().encode(p));
    return p + '.' + b64u(new Uint8Array(sig));
  }
  it('accepts a correctly signed token and rejects tampered, expired or unsigned ones', async () => {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = await crypto.subtle.exportKey('jwk', kp.publicKey);
    const good = await sign({ plan: 'plus', sub: 'lic_1', iat: 1 }, kp.privateKey);
    expect(await verifyLicenseToken(good, jwk)).toMatchObject({ plan: 'plus', sub: 'lic_1' });
    const [p, s] = good.split('.');
    const forged = b64u(new TextEncoder().encode(JSON.stringify({ plan: 'plus', sub: 'hacker' }))) + '.' + s;
    expect(await verifyLicenseToken(forged, jwk)).toBeNull();
    const expired = await sign({ plan: 'plus', exp: 1000 }, kp.privateKey);
    expect(await verifyLicenseToken(expired, jwk)).toBeNull();
    expect(await verifyLicenseToken(good, null)).toBeNull(); // no key configured = free
    expect(await verifyLicenseToken('garbage', jwk)).toBeNull();
    expect(p.length).toBeGreaterThan(0);
  });
  it('gates only Plus cosmetics', () => {
    expect(canUse('free', 'theme', 'classic')).toBe(true);
    expect(canUse('free', 'theme', 'neon')).toBe(false);
    expect(canUse('plus', 'theme', 'neon')).toBe(true);
    expect(canUse('free', 'icons', 'shapes')).toBe(true);
    expect(canUse('free', 'icons', 'animals')).toBe(false);
  });
  it('teams get icons and Plus items are detected', () => {
    const g = newGame('Icons');
    g.theme.iconPack = 'animals'; g.theme.style = 'neon';
    const st = initialState(g, 3);
    expect(resolveIcon(st.teams[0].icon)).toMatchObject({ id: 'cat', kind: 'glyph' });
    expect(plusItemsUsed(g).map((x) => x.type)).toEqual(['style', 'icons']);
    const n = normalizeGame({ ...g, theme: { ...g.theme, iconPack: 'nope', style: 'nope' } });
    expect(n.theme.iconPack).toBe('shapes');
    expect(n.theme.style).toBe('classic');
  });
});
