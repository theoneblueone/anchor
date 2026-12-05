import css from './player.css?inline';
import { h, clear } from './dom.js';
import { normalizeGame, formatPoints, secondChancePoints, FONTS } from '../shared/model.js';
import {
  reduce, initialState, questionIndex, teamScore, timerRemaining, ddWagerLimit,
  finalWagerLimit, allPlayed, ranking, STATE_VERSION,
} from './engine.js';
import { createAudio } from './audio.js';
import { iconEl } from './icons.js';
import { packIcons, defaultIcon } from '../shared/cosmetics.js';
import { createLocalTransport } from './transport.js';

/**
 * Mount a playable game.
 * role: 'display' (the main/projector screen, owns the game state and plays audio)
 *       'presenter' (host's private window: always shows answers, sends actions to the display)
 */
export function mount(root, rawGame, { role = location.hash === '#presenter' ? 'presenter' : 'display' } = {}) {
  const game = normalizeGame(rawGame);
  const media = game.media || {};
  const idx = questionIndex(game);
  const fmt = (n) => formatPoints(n, game.settings);
  const teamIcon = (t, size) => iconEl(t.icon || defaultIcon(game.theme.iconPack, state.teams.indexOf(t)), size);
  const isPresenter = role === 'presenter';
  const KEY = 'anchor:play:' + game.id;

  injectStyles();
  applyTheme(document.documentElement, game.theme);
  document.title = (isPresenter ? 'Presenter · ' : '') + game.title;

  let state = isPresenter ? null : loadState() || initialState(game);
  let presenterLive = false;
  let showControlsOnMain = false; // with a presenter connected, keep the projector clean by default
  let lastExpired = null;
  let lastHello = 0;

  const audio = isPresenter ? null : createAudio({ tracks: game.audio.tracks, volume: game.audio.volume, media });
  try { if (!isPresenter && localStorage.getItem('anchor:muted') === '1') audio.setMuted(true); } catch (e) { /* ignore */ }

  const transport = createLocalTransport({
    role, gameId: game.id,
    onMessage(msg) {
      if (isPresenter) {
        if (msg.kind === 'state') { state = msg.state; showControlsOnMain = msg.controls; render(); }
        return;
      }
      if (msg.kind === 'hello') {
        lastHello = Date.now(); broadcast();
        if (!presenterLive) { presenterLive = true; render(); }
      } else if (msg.kind === 'bye') { presenterLive = false; render(); }
      else if (msg.kind === 'action') dispatch(msg.action);
      else if (msg.kind === 'controls') { showControlsOnMain = !!msg.value; broadcast(); render(); }
    },
  });

  function loadState() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === STATE_VERSION && s.gameId === game.id && Array.isArray(s.teams) && s.teams.length) {
        for (const qid of Object.keys(s.used)) if (!idx.has(qid)) delete s.used[qid];
        if (s.current && !idx.has(s.current.qid)) { s.current = null; s.timer = null; }
        return s;
      }
    } catch (e) { /* ignore */ }
    return null;
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked */ } };
  const broadcast = () => transport.send({ kind: 'state', state, controls: showControlsOnMain });

  function dispatch(action) {
    action = { at: Date.now(), ...action };
    if (isPresenter) { transport.send({ kind: 'action', action }); return; }
    const prev = state;
    state = reduce(game, state, action);
    if (state === prev) return;
    sounds(action, prev, state);
    save(); broadcast(); render();
  }

  // ---------- sound cues (display only) ----------
  function sounds(a, prev, next) {
    const musicFor = () => (next.final.phase === 'question' ? 'final' : 'think');
    switch (a.type) {
      case 'SETUP': if (!prev.started) audio.play('intro'); break;
      case 'OPEN':
        audio.stopMusic();
        if (next.current.phase === 'dd') audio.play('dailyDouble');
        else if (next.timer) audio.play('think');
        break;
      case 'DD_WAGER': if (next.timer) audio.play('think'); break;
      case 'REVEAL': case 'CLOSE': case 'FINAL_REVEAL': case 'FINAL_START': audio.stopMusic(); break;
      case 'AWARD': {
        const qid = prev.current.qid;
        const was = prev.marks[qid] && prev.marks[qid][a.teamId];
        const now = next.marks[qid] && next.marks[qid][a.teamId];
        if (now && (!was || was.kind !== now.kind)) {
          if (now.kind === 'wrong') audio.play('wrong');
          else { audio.stopMusic(); audio.play('correct'); }
        }
        break;
      }
      case 'FINAL_MARK': {
        const r = next.final.marks[a.teamId];
        if (prev.final.phase === 'question') audio.stopMusic();
        if (r && r !== prev.final.marks[a.teamId]) audio.play(r === 'correct' ? 'correct' : 'wrong');
        break;
      }
      case 'TIMER':
        if (a.op === 'pause') audio.stopMusic();
        else if (next.timer && next.timer.startedAt != null) audio.play(musicFor());
        break;
      case 'FINAL_QUESTION': if (next.timer) audio.play('final'); break;
      default: break;
    }
    if (next.results && !prev.results) { audio.stopMusic(); audio.play('winner'); }
  }

  // ---------- layout ----------
  root.classList.add('anchor-player', isPresenter ? 'is-presenter' : 'is-display');
  const header = h('header', { class: 'ap-top' });
  const main = h('main', { class: 'ap-main' });
  const footer = h('footer', { class: 'ap-scores' });
  const layer = h('div', { class: 'ap-layer' });
  clear(root).append(header, main, footer, layer);

  function render() {
    if (isPresenter && !state) { renderWaiting(); return; }
    renderHeader();
    isPresenter ? renderPresenterMain() : renderBoard(main, false);
    renderScores();
    renderOverlay();
  }

  function renderWaiting() {
    clear(header); clear(footer); clear(layer);
    clear(main).append(h('div', { class: 'ap-empty' },
      h('h2', null, 'Presenter view'),
      h('p', null, window.opener ? 'Connecting to the main screen…' : 'Open the presenter view from the main game screen (the "Presenter view" button).')));
  }

  function renderHeader() {
    clear(header);
    const btn = (label, onclick, opts = {}) => h('button', { class: 'ap-btn' + (opts.primary ? ' primary' : ''), onclick, title: opts.title, 'aria-label': opts.aria }, label);
    const actions = h('div', { class: 'ap-actions' });
    if (isPresenter) {
      actions.append(
        h('label', { class: 'ap-toggle' },
          h('input', { type: 'checkbox', checked: showControlsOnMain, onchange: (e) => transport.send({ kind: 'controls', value: e.target.checked }) }),
          ' Show host buttons on main screen'),
      );
    } else {
      actions.append(
        btn(audio.muted ? '🔇' : '🔊', () => {
          audio.setMuted(!audio.muted);
          try { localStorage.setItem('anchor:muted', audio.muted ? '1' : '0'); } catch (e) { /* ignore */ }
          renderHeader();
        }, { aria: audio.muted ? 'Unmute' : 'Mute', title: audio.muted ? 'Unmute' : 'Mute' }),
        btn(presenterLive ? 'Presenter ✓' : 'Presenter view', () => {
          if (!transport.openPresenter()) alert('Your browser blocked the presenter window. Allow pop-ups for this page and try again.');
        }, { title: 'Open a private host window with the answers' }),
        btn('Teams & settings', () => openSetup()),
      );
      if (game.final.enabled && state.final.phase === 'off')
        actions.append(btn('Final round', () => {
          if (allPlayed(game, state) || confirm('Some questions have not been played yet. Go to the final round now?')) dispatch({ type: 'FINAL_START' });
        }));
      actions.append(
        btn('New game', () => { if (confirm('Start over? Scores and played questions will be cleared. Teams are kept.')) dispatch({ type: 'NEW_GAME' }); }),
        btn('⛶', toggleFullscreen, { aria: 'Full screen', title: 'Full screen' }),
      );
    }
    header.append(h('h1', null, isPresenter ? 'Presenter · ' : '', game.title), actions);
  }

  function renderBoard(el, mini) {
    const rows = Math.max(0, ...game.categories.map((c) => c.questions.length));
    const board = h('div', { class: 'ap-board' + (mini ? ' mini' : ''), style: { gridTemplateColumns: `repeat(${Math.max(1, game.categories.length)}, minmax(0,1fr))` } });
    game.categories.forEach((c, ci) => board.append(h('div', { class: 'ap-cat', style: { gridColumn: ci + 1, gridRow: 1 } }, c.title)));
    game.categories.forEach((c, ci) => c.questions.forEach((q, qi) => {
      const used = !!state.used[q.id];
      const cur = state.current && state.current.qid === q.id;
      board.append(h('button', {
        class: 'ap-tile' + (used ? ' used' : '') + (cur ? ' current' : ''),
        style: { gridColumn: ci + 1, gridRow: qi + 2 },
        'aria-label': `${c.title} for ${q.points}${used ? ', played' : ''}${mini && q.dailyDouble ? ', Daily Double' : ''}`,
        onclick: () => dispatch({ type: 'OPEN', qid: q.id }),
      }, String(q.points), mini && q.dailyDouble ? h('span', { class: 'ap-dd-dot', title: 'Daily Double' }, 'DD') : null));
    }));
    board.style.gridTemplateRows = `auto repeat(${rows}, minmax(${mini ? 34 : 52}px, 1fr))`;
    clear(el).append(board);
  }

  function renderScores() {
    clear(footer);
    for (const t of state.teams) {
      const s = teamScore(state, t.id);
      footer.append(h('div', { class: 'ap-team' },
        h('button', { class: 'ap-team-name', title: 'Rename', onclick: () => { const v = prompt('Team name', t.name); if (v) dispatch({ type: 'RENAME', teamId: t.id, name: v }); } }, teamIcon(t, 22), t.name),
        h('div', { class: 'ap-team-score' + (s < 0 ? ' neg' : '') }, fmt(s)),
        h('div', { class: 'ap-adj' },
          h('button', { 'aria-label': `Subtract 100 from ${t.name}`, onclick: () => dispatch({ type: 'ADJUST', teamId: t.id, delta: -100 }) }, '−'),
          h('button', { 'aria-label': `Add 100 to ${t.name}`, onclick: () => dispatch({ type: 'ADJUST', teamId: t.id, delta: 100 }) }, '+'))));
    }
  }

  // ---------- overlays ----------
  const controlsVisible = () => isPresenter || !presenterLive || showControlsOnMain;

  function renderOverlay() {
    clear(layer);
    if (isPresenter) return; // the presenter shows everything inline
    let card = null;
    if (!state.started) card = setupCard();
    else if (setupOpen) card = setupCard();
    else if (state.results) card = resultsCard();
    else if (state.final.phase !== 'off' && state.final.phase !== 'done') card = finalCard(false);
    else if (state.current) card = questionCard(false);
    if (card) {
      layer.append(h('div', { class: 'ap-overlay', role: 'dialog', 'aria-modal': 'true' }, card));
      const f = card.querySelector('[data-autofocus]'); if (f) f.focus();
    }
  }

  let setupOpen = false;
  function openSetup() { setupOpen = true; render(); }

  function setupCard() {
    const draft = state.teams.map((t) => ({ ...t }));
    const opts = structuredClone(state.opts);
    const list = h('div', { class: 'ap-team-inputs' });
    const drawTeams = () => {
      clear(list);
      const icons = packIcons(game.theme.iconPack);
      draft.forEach((t, i) => list.append(h('div', { class: 'ap-row' },
        h('button', {
          class: 'ap-icon-btn', title: 'Change icon', 'aria-label': `Change ${t.name || 'team'} icon`,
          onclick: () => {
            const taken = new Set(draft.filter((x) => x !== t).map((x, j) => x.icon || defaultIcon(game.theme.iconPack, j)));
            let k = icons.indexOf(t.icon || defaultIcon(game.theme.iconPack, i));
            for (let n = 0; n < icons.length; n++) { k = (k + 1) % icons.length; if (!taken.has(icons[k])) break; }
            t.icon = icons[k]; drawTeams();
          },
        }, iconEl(t.icon || defaultIcon(game.theme.iconPack, i), 26)),
        h('input', { type: 'text', value: t.name, maxlength: 30, 'aria-label': `Team ${i + 1} name`, oninput: (e) => { t.name = e.target.value; } }),
        h('button', { class: 'ap-x', 'aria-label': `Remove ${t.name}`, disabled: draft.length <= 1, onclick: () => { draft.splice(i, 1); drawTeams(); } }, '✕'))));
    };
    drawTeams();
    const num = (label, key, max = 600) => h('label', { class: 'ap-opt' },
      h('input', { type: 'number', min: 0, max, value: opts[key], oninput: (e) => { opts[key] = +e.target.value; } }), label);
    const fractions = [[0.5, 'half'], [0.25, 'a quarter'], [1 / 3, 'a third'], [0.75, 'three quarters'], [1, 'full']];
    return h('div', { class: 'ap-card ap-setup' },
      h('h2', null, game.title),
      h('p', { class: 'ap-sub' }, state.started ? 'Change teams or rules. Scores are kept.' : 'Set up your teams, then start the game.'),
      h('div', { class: 'ap-label' }, 'Teams'), list,
      h('button', { class: 'ap-btn', onclick: () => { if (draft.length < 10) { draft.push({ name: `Team ${draft.length + 1}`, adj: 0, icon: defaultIcon(game.theme.iconPack, draft.length) }); drawTeams(); list.lastChild.querySelector('input').select(); } } }, '+ Add team'),
      h('div', { class: 'ap-label' }, 'Rules'),
      num('second timer per question (0 = no timer)', 'timer'),
      game.final.enabled ? num('second timer for the final question', 'finalTimer') : null,
      h('label', { class: 'ap-opt' }, h('input', { type: 'checkbox', checked: opts.deductWrong, onchange: (e) => { opts.deductWrong = e.target.checked; } }), 'Take away points for wrong answers'),
      h('label', { class: 'ap-opt' },
        h('input', { type: 'checkbox', checked: opts.secondChance.enabled, onchange: (e) => { opts.secondChance.enabled = e.target.checked; } }),
        '2nd chance: the next team can answer for ',
        h('select', { onchange: (e) => { opts.secondChance.fraction = +e.target.value; }, 'aria-label': '2nd chance points' },
          fractions.map(([v, l]) => h('option', { value: v, selected: Math.abs(v - opts.secondChance.fraction) < 0.01 }, l))),
        ' points'),
      h('div', { class: 'ap-card-actions' },
        state.started ? h('button', { class: 'ap-btn', onclick: () => { setupOpen = false; render(); } }, 'Cancel') : h('span', { class: 'ap-brand' }, 'Made with Anchor'),
        h('button', {
          class: 'ap-btn primary', 'data-autofocus': true,
          onclick: () => { audio.unlock(); setupOpen = false; dispatch({ type: 'SETUP', teams: draft, opts }); render(); },
        }, state.started ? 'Save' : 'Start game')));
  }

  function timerBlock() {
    if (!state.timer) return null;
    const paused = state.timer.startedAt == null;
    return h('div', { class: 'ap-timer' },
      h('div', { class: 'ap-timer-row' },
        controlsVisible() ? h('button', { class: 'ap-btn small', onclick: () => dispatch({ type: 'TIMER', op: paused ? 'resume' : 'pause' }) }, paused ? 'Resume' : 'Pause') : null,
        controlsVisible() ? h('button', { class: 'ap-btn small', onclick: () => dispatch({ type: 'TIMER', op: 'restart' }) }, 'Restart') : null,
        h('span', { class: 'ap-timer-num', 'data-timer-num': true })),
      h('div', { class: 'ap-bar' }, h('i', { 'data-timer-bar': true })));
  }

  function img(id, alt) {
    const src = id && media[id];
    return src ? h('img', { class: 'ap-img', src, alt }) : null;
  }

  function questionCard(inline) {
    const e = idx.get(state.current.qid);
    const { q, c } = e;
    const phase = state.current.phase;
    const dd = state.dd[q.id];
    const ctl = controlsVisible();
    const showAnswer = isPresenter || phase === 'answer';
    const card = h('div', { class: 'ap-card ap-q' + (inline ? ' inline' : '') });
    card.append(h('div', { class: 'ap-q-top' },
      h('div', { class: 'ap-q-meta' }, c.title, h('b', null, dd ? `Daily Double · ${fmt(dd.wager)}` : fmt(q.points))),
      phase !== 'dd' ? timerBlock() : null));

    if (phase === 'dd') {
      card.append(h('div', { class: 'ap-dd' }, h('div', { class: 'ap-dd-title' }, 'Daily Double!')));
      if (ctl) card.append(ddWagerForm(q));
      else card.append(h('p', { class: 'ap-sub center' }, 'Waiting for the wager…'));
      return card;
    }

    card.append(h('div', { class: 'ap-q-body' },
      h('div', { class: 'ap-q-text' }, q.question || '(No question written)'),
      img(q.questionImage, 'Question image'),
      showAnswer ? h('div', { class: 'ap-answer' + (isPresenter && phase !== 'answer' ? ' private' : '') },
        h('small', null, isPresenter && phase !== 'answer' ? 'Answer (only you can see this)' : 'Answer'),
        h('div', null, q.answer || '(No answer written)'), img(q.answerImage, 'Answer image')) : null));

    if (ctl) {
      card.append(h('div', { class: 'ap-q-controls' },
        phase !== 'answer' ? h('button', { class: 'ap-btn primary', 'data-autofocus': true, onclick: () => dispatch({ type: 'REVEAL' }) }, isPresenter ? 'Reveal answer on main screen' : 'Show answer') : null,
        h('button', { class: 'ap-btn', onclick: () => dispatch({ type: 'CLOSE' }) }, 'Back to board')));
      card.append(awardsBlock(q, dd));
      card.append(h('div', { class: 'ap-hint' }, h('kbd', null, 'Space'), ' show answer · ', h('kbd', null, 'P'), ' pause · ', h('kbd', null, 'Esc'), ' back to board'));
    }
    return card;
  }

  function awardsBlock(q, dd) {
    const marks = state.marks[q.id] || {};
    const o = state.opts;
    const half = secondChancePoints(q.points, o);
    const teams = dd ? state.teams.filter((t) => t.id === dd.teamId) : state.teams;
    const hint = dd
      ? `${teams[0] ? teams[0].name : 'The team'} wagered ${fmt(dd.wager)}: ✓ wins it, ✗ loses it.`
      : [`✓ correct = ${fmt(q.points)}`, o.secondChance.enabled ? `2nd chance = ${fmt(half)}` : null,
        `✗ wrong = ${o.deductWrong ? '−' + fmt(q.points) : 'no points'}`, 'click again to undo'].filter(Boolean).join(' · ');
    return h('div', { class: 'ap-awards' },
      h('p', null, hint),
      h('div', { class: 'ap-award-row' }, teams.map((t) => {
        const k = marks[t.id] && marks[t.id].kind;
        const b = (kind, label, aria, cls) => h('button', {
          class: cls + (k === kind ? ' on' : ''), 'aria-label': `${t.name}: ${aria}`, 'aria-pressed': k === kind ? 'true' : 'false',
          onclick: () => dispatch({ type: 'AWARD', teamId: t.id, kind }),
        }, label);
        return h('div', { class: 'ap-award' }, h('span', null, teamIcon(t, 18), t.name),
          b('correct', '✓', 'correct', 'ok'),
          !dd && o.secondChance.enabled ? b('second', `2nd +${half}`, `correct on 2nd chance, ${half} points`, 'half') : null,
          b('wrong', '✗', 'wrong', 'no'));
      })));
  }

  function ddWagerForm(q) {
    let teamId = state.teams[0].id;
    const input = h('input', { type: 'number', min: 0, step: 100, value: q.points, 'aria-label': 'Wager' });
    const limit = h('small', null);
    const upd = () => { const max = ddWagerLimit(game, state, teamId); input.max = max; limit.textContent = `Up to ${fmt(max)}`; };
    const sel = h('select', { 'aria-label': 'Team that found the Daily Double', onchange: (e) => { teamId = e.target.value; upd(); } },
      state.teams.map((t) => h('option', { value: t.id }, `${t.name} (${fmt(teamScore(state, t.id))})`)));
    upd();
    return h('form', {
      class: 'ap-dd-form',
      onsubmit: (e) => { e.preventDefault(); dispatch({ type: 'DD_WAGER', teamId, wager: +input.value }); },
    }, h('label', null, 'Which team found it?', sel), h('label', null, 'Their wager', input, limit),
    h('button', { class: 'ap-btn primary', type: 'submit', 'data-autofocus': true }, 'Show the question'));
  }

  function finalCard(inline) {
    const f = state.final, ctl = controlsVisible();
    const card = h('div', { class: 'ap-card ap-q ap-final' + (inline ? ' inline' : '') });
    card.append(h('div', { class: 'ap-q-top' },
      h('div', { class: 'ap-q-meta' }, 'Final round', h('b', null, game.final.category)), f.phase !== 'wagers' ? timerBlock() : null));
    if (f.phase === 'wagers') {
      card.append(h('div', { class: 'ap-q-body' }, h('div', { class: 'ap-dd-title' }, game.final.category || 'Final round'),
        h('p', { class: 'ap-sub center' }, 'Each team writes down a wager, up to their current score.')));
      if (ctl) {
        card.append(h('div', { class: 'ap-final-wagers' }, state.teams.map((t) => {
          const max = finalWagerLimit(state, t.id);
          return h('label', { class: 'ap-final-wager' }, h('span', null, t.name),
            h('input', { type: 'number', min: 0, max, step: 100, value: f.wagers[t.id] ?? '', placeholder: '0', 'aria-label': `${t.name} wager`, onchange: (e) => dispatch({ type: 'FINAL_WAGER', teamId: t.id, wager: +e.target.value }) }),
            h('small', null, `max ${fmt(max)}`));
        })));
        card.append(h('div', { class: 'ap-q-controls' },
          h('button', { class: 'ap-btn primary', onclick: () => dispatch({ type: 'FINAL_QUESTION' }) }, 'Show the final question'),
          h('button', { class: 'ap-btn', onclick: () => dispatch({ type: 'RESULTS', show: true }) }, 'Skip to scores')));
      }
      return card;
    }
    const showAnswer = isPresenter || f.phase === 'answer';
    card.append(h('div', { class: 'ap-q-body' },
      h('div', { class: 'ap-q-text' }, game.final.question || '(No final question written)'),
      showAnswer ? h('div', { class: 'ap-answer' + (isPresenter && f.phase !== 'answer' ? ' private' : '') },
        h('small', null, isPresenter && f.phase !== 'answer' ? 'Answer (only you can see this)' : 'Answer'),
        h('div', null, game.final.answer || '(No answer written)')) : null));
    if (ctl) {
      card.append(h('div', { class: 'ap-q-controls' },
        f.phase === 'question' ? h('button', { class: 'ap-btn primary', onclick: () => dispatch({ type: 'FINAL_REVEAL' }) }, isPresenter ? 'Reveal answer on main screen' : 'Show answer') : null,
        h('button', { class: 'ap-btn primary', onclick: () => dispatch({ type: 'FINAL_END' }) }, 'Final scores')));
      card.append(h('div', { class: 'ap-awards' }, h('p', null, 'Mark each team. They win or lose what they wagered.'),
        h('div', { class: 'ap-award-row' }, state.teams.map((t) => {
          const r = f.marks[t.id];
          return h('div', { class: 'ap-award' }, h('span', null, teamIcon(t, 18), `${t.name} · ${fmt(f.wagers[t.id] || 0)}`),
            h('button', { class: 'ok' + (r === 'correct' ? ' on' : ''), 'aria-label': `${t.name} correct`, onclick: () => dispatch({ type: 'FINAL_MARK', teamId: t.id, result: 'correct' }) }, '✓'),
            h('button', { class: 'no' + (r === 'wrong' ? ' on' : ''), 'aria-label': `${t.name} wrong`, onclick: () => dispatch({ type: 'FINAL_MARK', teamId: t.id, result: 'wrong' }) }, '✗'));
        }))));
    }
    return card;
  }

  function resultsCard(inline) {
    const r = ranking(state);
    const top = r.length ? r[0].score : 0;
    const winners = r.filter((t) => t.score === top);
    return h('div', { class: 'ap-card ap-results' + (inline ? ' inline' : '') },
      h('h2', null, winners.length > 1 ? "It's a tie!" : `${winners[0].name} wins!`),
      h('ol', null, r.map((t) => h('li', null, h('span', null, iconEl(t.icon || defaultIcon(game.theme.iconPack, 0), 24), t.name), h('span', null, fmt(t.score))))),
      h('div', { class: 'ap-card-actions' },
        h('button', { class: 'ap-btn', onclick: () => dispatch({ type: 'RESULTS', show: false }) }, 'Back to board'),
        game.final.enabled && state.final.phase === 'off' ? h('button', { class: 'ap-btn', onclick: () => dispatch({ type: 'FINAL_START' }) }, 'Play final round') : null,
        h('button', { class: 'ap-btn primary', onclick: () => { if (confirm('Play again? Scores will be cleared. Teams are kept.')) dispatch({ type: 'NEW_GAME' }); } }, 'Play again')));
  }

  function renderPresenterMain() {
    const wrap = h('div', { class: 'ap-presenter' });
    let focus;
    if (!state.started) focus = h('div', { class: 'ap-card inline' }, h('h2', null, 'Waiting for teams'), h('p', { class: 'ap-sub' }, 'Set up the teams on the main screen and press Start game.'));
    else if (state.results) focus = resultsCard(true);
    else if (state.final.phase !== 'off' && state.final.phase !== 'done') focus = finalCard(true);
    else if (state.current) focus = questionCard(true);
    else focus = h('div', { class: 'ap-card inline ap-idle' }, h('h2', null, 'Pick a question'),
      h('p', { class: 'ap-sub' }, 'Choose a tile on the board below. Its answer will appear here, and only here. Tiles marked DD are Daily Doubles.'));
    const boardEl = h('div', { class: 'ap-presenter-board' });
    renderBoard(boardEl, true);
    wrap.append(focus, boardEl);
    clear(main).append(wrap);
  }

  // ---------- timer tick ----------
  function tick() {
    if (state && state.timer) {
      const rem = timerRemaining(state.timer, Date.now());
      for (const n of root.querySelectorAll('[data-timer-num]')) { n.textContent = rem > 0 ? Math.ceil(rem) : "Time's up!"; n.classList.toggle('low', rem <= 5); }
      for (const b of root.querySelectorAll('[data-timer-bar]')) b.style.width = (state.timer.total ? (rem / state.timer.total) * 100 : 0) + '%';
      const key = state.timer.total + ':' + state.timer.startedAt + ':' + state.timer.elapsed;
      if (!isPresenter && rem <= 0 && state.timer.startedAt != null && lastExpired !== key) {
        lastExpired = key; audio.stopMusic(); audio.play('timeUp');
      }
    }
    requestAnimationFrame(tick);
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  }

  document.addEventListener('keydown', (e) => {
    if (!state || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const inQ = state.current && state.current.phase !== 'dd';
    if (e.key === 'Escape' && setupOpen && state.started) { setupOpen = false; render(); }
    else if (e.key === 'Escape' && state.current) { e.preventDefault(); dispatch({ type: 'CLOSE' }); }
    else if (e.key === ' ' && inQ && state.current.phase === 'question' && controlsVisible()) { e.preventDefault(); dispatch({ type: 'REVEAL' }); }
    else if (e.key === ' ' && state.final.phase === 'question' && controlsVisible()) { e.preventDefault(); dispatch({ type: 'FINAL_REVEAL' }); }
    else if (e.key.toLowerCase() === 'p' && state.timer) dispatch({ type: 'TIMER', op: state.timer.startedAt == null ? 'resume' : 'pause' });
  });

  if (isPresenter) {
    // Heartbeat: lets the main screen know we're here, and re-syncs if the main screen reloads.
    const hello = () => transport.send({ kind: 'hello' });
    hello(); setInterval(hello, 2000);
    window.addEventListener('beforeunload', () => transport.send({ kind: 'bye' }));
  } else {
    setInterval(() => {
      if (presenterLive && Date.now() - lastHello > 7000) { presenterLive = false; render(); }
    }, 2000);
  }
  render();
  requestAnimationFrame(tick);
  return { get state() { return state; }, dispatch };
}

function injectStyles() {
  if (document.getElementById('anchor-player-css')) return;
  document.head.append(h('style', { id: 'anchor-player-css' }, css));
}

export function applyTheme(el, t) {
  el.style.setProperty('--ap-bg', t.bg);
  el.style.setProperty('--ap-tile', t.tile);
  el.style.setProperty('--ap-points', t.points);
  el.style.setProperty('--ap-text', t.text);
  el.style.setProperty('--ap-accent', t.accent);
  el.style.setProperty('--ap-font', (FONTS[t.font] || FONTS.modern).stack);
  el.dataset.apStyle = t.style || 'classic';
}

/** Entry used by offline/exported game files. */
export function boot() {
  const data = window.ANCHOR_GAME;
  const root = document.getElementById('anchor-root');
  try { mount(root, data); } catch (e) {
    root.textContent = 'This game file could not be loaded: ' + e.message;
  }
}
