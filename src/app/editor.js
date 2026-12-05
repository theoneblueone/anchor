import { h, clear, toast, pickFile, modal, menuButton } from './ui.js';
import { getGame, saveGame, addMedia, getMedia, pruneMedia } from './storage.js';
import {
  newCategory, newQuestion, gameStats, THEMES, FONTS, AUDIO_EVENTS, DEFAULT_AUDIO, formatPoints, secondChancePoints, themeFromPreset,
} from '../shared/model.js';
import { ICON_PACKS, packIcons, plusItemsUsed } from '../shared/cosmetics.js';
import { iconEl } from '../player/icons.js';
import { icon } from '../shared/icons.js';
import { currentPlan, canUse, activateLicense, PLUS_PERKS } from './entitlements.js';
import { builtinList, createAudio } from '../player/audio.js';
import { encodeShare } from '../shared/share.js';
import { playInNewTab, downloadOffline, downloadSaveFile, downloadCSV, printAnswerKey } from './export.js';

const MAX_IMAGE_MB = 8;
const MAX_AUDIO_MB = 20;
const TABS = [['board', 'Board', 'grid'], ['final', 'Final round', 'flag'], ['rules', 'Rules', 'settings'], ['look', 'Look', 'palette'], ['music', 'Music & sound', 'music']];

export async function renderEditor(app, id) {
  const game = await getGame(id);
  const wrap = h('div', { class: 'wrap' });
  app.append(wrap);
  if (!game) {
    wrap.append(h('div', { class: 'panel' }, h('h2', null, 'Game not found'),
      h('p', { class: 'muted' }, 'It may have been deleted, or it was saved in a different browser.'), h('a', { class: 'btn', href: '#/' }, 'Back to my games')));
    return null;
  }
  document.title = game.title + ' · Anchor';

  // ---------- saving ----------
  const status = h('span', { class: 'saved', 'aria-live': 'polite' }, 'Saved');
  let saveTimer = null, saving = Promise.resolve();
  const flush = () => {
    clearTimeout(saveTimer); saveTimer = null;
    saving = saving.then(() => saveGame(game)).then(() => pruneMedia(game))
      .then(() => { status.textContent = 'Saved'; })
      .catch((e) => { status.textContent = 'Not saved!'; alert('Could not save: ' + e.message); });
    return saving;
  };
  const changed = () => { status.textContent = 'Saving…'; clearTimeout(saveTimer); saveTimer = setTimeout(flush, 400); };
  const beforeUnload = (e) => { if (saveTimer) { flush(); e.preventDefault(); } };
  window.addEventListener('beforeunload', beforeUnload);

  // ---------- media previews ----------
  const urlCache = new Map();
  async function mediaURL(mid) {
    if (!mid) return null;
    if (urlCache.has(mid)) return urlCache.get(mid);
    const m = await getMedia(mid);
    const u = m ? URL.createObjectURL(m.blob) : null;
    urlCache.set(mid, u);
    return u;
  }

  // ---------- top bar ----------
  const play = async () => {
    const w = window.open('', '_blank');
    if (w) w.document.write('<p style="font:16px system-ui;padding:2rem">Loading your game…</p>');
    await flush();
    const st = gameStats(game);
    if (st.filled < st.questions) toast(`Heads up: ${st.questions - st.filled} question(s) are missing a question or answer.`, 4000);
    await playInNewTab(game, w);
  };
  const share = async () => {
    await flush();
    const { code, removed } = await encodeShare(game);
    const url = location.href.split('#')[0] + '#/import/' + code;
    try { await navigator.clipboard.writeText(url); } catch (e) { prompt('Copy this link:', url); }
    toast(removed ? `Link copied. Note: images and uploaded audio (${removed}) aren't included in links; send the backup file for those.` : 'Share link copied to your clipboard', 5000);
    if (url.length > 8000) setTimeout(() => toast('This link is very long; some apps may cut it off. If it fails, send the backup file instead.', 5000), 5200);
  };
  const titleInput = h('input', {
    type: 'text', class: 'title', value: game.title, maxlength: 120, 'aria-label': 'Game title',
    oninput: (e) => { game.title = e.target.value || 'Untitled game'; document.title = game.title + ' · Anchor'; changed(); },
  });
  wrap.append(h('div', { class: 'ed-top' },
    h('a', { class: 'btn ghost icon', href: '#/', 'aria-label': 'Back to my games', title: 'My games' }, icon('back', { size: 20 })),
    titleInput, status,
    menuButton([icon('share', { size: 17 }), h('span', { class: 'hide-sm' }, 'Share & download'), icon('down', { size: 16 })], [
      { icon: 'offline', label: 'Download offline game', hint: 'One .html file. Plays anywhere with no internet', onClick: async () => { await flush(); downloadOffline(game); } },
      { icon: 'print', label: 'Print answer key', hint: 'For the host, or save it as a PDF', onClick: () => printAnswerKey(game) },
      { icon: 'copy', label: 'Copy share link', hint: 'Anyone with the link can add a copy of this game', onClick: share },
      { icon: 'save', label: 'Save a backup file', hint: '.json with images and audio included', onClick: async () => { await flush(); downloadSaveFile(game); } },
      { icon: 'csv', label: 'Export spreadsheet (.csv)', hint: 'Edit questions in Excel or Google Sheets', onClick: () => downloadCSV(game) },
    ]),
    h('button', { class: 'btn primary', onclick: play }, icon('play', { size: 17 }), 'Play')));

  // ---------- tabs ----------
  const tabBar = h('div', { class: 'tabs', role: 'tablist' });
  const panel = h('div', { role: 'tabpanel' });
  let tab = sessionStorageGet('anchor:tab:' + game.id) || 'board';
  const renders = { board: renderBoard, final: renderFinal, rules: renderRules, look: renderLook, music: renderMusic };
  const showTab = (k) => {
    tab = renders[k] ? k : 'board';
    sessionStorageSet('anchor:tab:' + game.id, tab);
    for (const b of tabBar.children) b.setAttribute('aria-selected', String(b.dataset.k === tab));
    clear(panel);
    renders[tab]();
  };
  for (const [k, label, ic] of TABS) tabBar.append(h('button', { role: 'tab', dataset: { k }, onclick: () => showTab(k) }, icon(ic, { size: 17 }), label));
  wrap.append(tabBar, panel);

  // ===== Board =====
  function renderBoard() {
    const st = gameStats(game);
    let start = 100, step = 100, ddCount = Math.max(1, st.dailyDoubles || 2);
    panel.append(h('div', { class: 'toolbar' },
      h('span', { class: 'muted' }, `${st.categories} categories · ${st.questions} questions · ${st.filled} complete · ${st.dailyDoubles} Double Down${st.dailyDoubles === 1 ? '' : 's'}`),
      h('span', { class: 'inline' }, 'Points: start',
        h('input', { type: 'number', value: start, min: 0, step: 50, 'aria-label': 'Starting points', oninput: (e) => { start = +e.target.value; } }), 'step',
        h('input', { type: 'number', value: step, min: 0, step: 50, 'aria-label': 'Points step', oninput: (e) => { step = +e.target.value; } }),
        h('button', { class: 'btn', onclick: () => { for (const c of game.categories) c.questions.forEach((q, i) => { q.points = Math.max(0, start + step * i); }); changed(); showTab('board'); } }, 'Apply to every row')),
      h('span', { class: 'inline' }, 'Double Downs:',
        h('input', { type: 'number', value: ddCount, min: 0, max: 10, 'aria-label': 'Number of Double Down tiles', oninput: (e) => { ddCount = +e.target.value; } }),
        h('button', { class: 'btn', onclick: () => { randomDD(ddCount); changed(); showTab('board'); } }, 'Place at random'),
        h('button', { class: 'btn ghost', onclick: () => { for (const c of game.categories) for (const q of c.questions) q.dailyDouble = false; changed(); showTab('board'); } }, 'Clear'))));

    const board = h('div', { class: 'board-ed' });
    game.categories.forEach((c, ci) => {
      const col = h('div', { class: 'col' });
      col.append(h('textarea', {
        class: 'cat', rows: 2, value: c.title, placeholder: 'Category name', 'aria-label': `Category ${ci + 1} name`,
        oninput: (e) => { c.title = e.target.value; changed(); },
      }));
      col.append(h('div', { class: 'ctools' },
        h('button', { class: 'btn ghost icon', 'aria-label': 'Move category left', disabled: ci === 0, onclick: () => { move(game.categories, ci, -1); changed(); showTab('board'); } }, icon('left', { size: 18 })),
        h('button', {
          class: 'btn ghost icon danger', 'aria-label': `Delete category ${c.title}`,
          onclick: () => {
            const has = c.questions.some((q) => q.question || q.answer);
            if (game.categories.length <= 1) return toast('A game needs at least one category');
            if (!has || confirm(`Delete the category "${c.title}" and its questions?`)) { game.categories.splice(ci, 1); changed(); showTab('board'); }
          },
        }, icon('trash', { size: 16 })),
        h('button', { class: 'btn ghost icon', 'aria-label': 'Move category right', disabled: ci === game.categories.length - 1, onclick: () => { move(game.categories, ci, 1); changed(); showTab('board'); } }, icon('right', { size: 18 }))));
      c.questions.forEach((q, qi) => {
        const empty = !q.question && !q.answer;
        const incomplete = !empty && (!q.question.trim() || !q.answer.trim());
        col.append(h('button', {
          class: 'tile-ed' + (empty ? ' empty-tile' : '') + (incomplete ? ' incomplete' : ''),
          'aria-label': `Edit ${c.title || 'category'} for ${q.points}`,
          onclick: () => editTile(ci, qi),
        },
        h('b', null, formatPoints(q.points, game.settings),
          h('span', null, q.dailyDouble ? h('span', { class: 'tag', title: 'Double Down' }, icon('zap', { size: 11, stroke: 2.5 }), 'DD') : null, q.questionImage || q.answerImage ? h('span', { class: 'tag img', title: 'Has an image' }, icon('image', { size: 12 })) : null)),
        h('span', { class: 'q' }, empty ? 'Empty: click to write' : q.question || '(no question yet)')));
      });
      col.append(h('button', {
        class: 'btn ghost', disabled: c.questions.length >= 10,
        onclick: () => { const last = c.questions[c.questions.length - 1]; c.questions.push(newQuestion((last ? last.points : 0) + 100)); changed(); showTab('board'); },
      }, icon('plus', { size: 16 }), 'Question'));
      board.append(col);
    });
    if (game.categories.length < 12) board.append(h('button', {
      class: 'add-col',
      onclick: () => { const rows = Math.max(1, ...game.categories.map((c) => c.questions.length)); game.categories.push(newCategory('', rows)); changed(); showTab('board'); board.scrollLeft = 1e6; },
    }, icon('plus', { size: 22 }), h('span', null, 'Add category')));
    panel.append(board,
      h('p', { class: 'muted small' }, 'Tip: you can also write your questions in a spreadsheet and import the CSV from My games. Dashed tiles are missing a question or an answer.'));
  }

  function randomDD(n) {
    const all = game.categories.flatMap((c) => c.questions);
    for (const q of all) q.dailyDouble = false;
    // Prefer the higher-value rows, like the TV show.
    const pool = all.filter((q) => q.points >= Math.min(...all.map((x) => x.points)) * 2);
    const src = pool.length >= n ? pool : all;
    for (let i = 0; i < Math.min(n, src.length); i++) {
      const pick = src.splice(Math.floor(Math.random() * src.length), 1)[0];
      pick.dailyDouble = true;
    }
  }

  function editTile(ci, qi) {
    const c = game.categories[ci], q = c.questions[qi];
    const m = modal(`${c.title || 'Category'} · ${formatPoints(q.points, game.settings)}`, { onClose: () => showTab('board') });
    const imgField = (label, key) => {
      const box = h('div', { class: 'imgfield' });
      const draw = async () => {
        clear(box);
        if (q[key]) {
          box.append(h('img', { src: await mediaURL(q[key]), alt: label }),
            h('button', { class: 'btn', onclick: () => { q[key] = null; changed(); draw(); } }, 'Remove'));
        } else box.append(h('button', {
          class: 'btn', onclick: async () => {
            const f = await pickFile('image/*');
            if (!f) return;
            if (f.size > MAX_IMAGE_MB * 1048576) return alert(`That image is over ${MAX_IMAGE_MB} MB. Please use a smaller one.`);
            q[key] = await addMedia(game.id, f); changed(); draw();
          },
        }, 'Add image'));
      };
      draw();
      return h('div', { class: 'field' }, h('span', null, label), box);
    };
    const qa = h('textarea', { rows: 3, value: q.question, placeholder: 'e.g. This planet is known as the Red Planet', oninput: (e) => { q.question = e.target.value; changed(); } });
    m.body.append(
      h('label', { class: 'field' }, h('span', null, 'Question (the clue shown to players)'), qa),
      h('label', { class: 'field' }, h('span', null, 'Answer'),
        h('textarea', { rows: 2, value: q.answer, placeholder: 'e.g. Mars', oninput: (e) => { q.answer = e.target.value; changed(); } })),
      h('div', { class: 'two' },
        h('label', { class: 'field' }, h('span', null, 'Points'),
          h('input', { type: 'number', min: 0, step: 50, value: q.points, oninput: (e) => { q.points = Math.max(0, Math.round(+e.target.value || 0)); changed(); } })),
        h('label', { class: 'check', style: { marginTop: '1.6rem' } },
          h('input', { type: 'checkbox', checked: q.dailyDouble, onchange: (e) => { q.dailyDouble = e.target.checked; changed(); } }),
          'Double Down (the team wagers before seeing the question)')),
      h('div', { class: 'two' }, imgField('Image with the question', 'questionImage'), imgField('Image with the answer', 'answerImage')));
    const nav = (d) => {
      const flat = game.categories.flatMap((cc, a) => cc.questions.map((_, b) => [a, b]));
      const i = flat.findIndex(([a, b]) => a === ci && b === qi);
      const nx = flat[(i + d + flat.length) % flat.length];
      m.close();
      setTimeout(() => editTile(nx[0], nx[1]));
    };
    m.foot.append(
      h('button', {
        class: 'btn danger',
        onclick: () => { if (c.questions.length <= 1) return toast('A category needs at least one question'); if (confirm('Delete this question?')) { c.questions.splice(qi, 1); changed(); m.close(); } },
      }, 'Delete question'),
      h('span', { class: 'inline' },
        h('button', { class: 'btn', onclick: () => nav(-1) }, icon('left', { size: 16 }), 'Previous'),
        h('button', { class: 'btn', onclick: () => nav(1) }, 'Next', icon('right', { size: 16 })),
        h('button', { class: 'btn primary', onclick: () => m.close() }, 'Done')));
    qa.focus();
  }

  // ===== Final round =====
  function renderFinal() {
    const f = game.final;
    const fields = h('div', { style: { opacity: f.enabled ? 1 : 0.55 } },
      h('label', { class: 'field' }, h('span', null, 'Category (shown while teams wager)'),
        h('input', { type: 'text', value: f.category, placeholder: 'e.g. World Capitals', oninput: (e) => { f.category = e.target.value; changed(); } })),
      h('label', { class: 'field' }, h('span', null, 'Question'),
        h('textarea', { rows: 3, value: f.question, oninput: (e) => { f.question = e.target.value; changed(); } })),
      h('label', { class: 'field' }, h('span', null, 'Answer'),
        h('textarea', { rows: 2, value: f.answer, oninput: (e) => { f.answer = e.target.value; changed(); } })));
    panel.append(h('div', { class: 'panel', style: { maxWidth: '720px' } },
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: f.enabled, onchange: (e) => { f.enabled = e.target.checked; changed(); showTab('final'); } }),
        h('b', null, 'Play a final round after the board')),
      h('p', { class: 'muted' }, 'Every team sees the category, secretly wagers up to their score, then answers one last question. Right answers win the wager; wrong answers lose it.'),
      fields));
  }

  // ===== Rules =====
  function renderRules() {
    const s = game.settings;
    const fr = [[0.5, 'Half'], [0.25, 'A quarter'], [1 / 3, 'A third'], [0.75, 'Three quarters'], [1, 'Full points']];
    const ex = h('small', null);
    const upd = () => { ex.textContent = `Example: a ${formatPoints(400, s)} question pays ${formatPoints(secondChancePoints(400, s), s)} on a 2nd chance.`; };
    upd();
    panel.append(h('div', { class: 'two' },
      h('div', { class: 'panel' },
        h('h3', { style: { marginBottom: '1rem' } }, 'Timing'),
        h('label', { class: 'field' }, h('span', null, 'Seconds per question'),
          h('input', { type: 'number', min: 0, max: 600, value: s.timer, oninput: (e) => { s.timer = clamp(e.target.value, 0, 600); changed(); } }),
          h('small', null, '0 turns the timer off. Thinking music plays while it runs.')),
        h('label', { class: 'field' }, h('span', null, 'Seconds for the final question'),
          h('input', { type: 'number', min: 0, max: 600, value: s.finalTimer, oninput: (e) => { s.finalTimer = clamp(e.target.value, 0, 600); changed(); } })),
        h('label', { class: 'field' }, h('span', null, 'Teams to start with'),
          h('input', { type: 'number', min: 1, max: 10, value: s.defaultTeams, oninput: (e) => { s.defaultTeams = clamp(e.target.value, 1, 10); changed(); } }),
          h('small', null, 'Hosts can rename, add or remove teams when the game starts.'))),
      h('div', { class: 'panel' },
        h('h3', { style: { marginBottom: '1rem' } }, 'Scoring'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.deductWrong, onchange: (e) => { s.deductWrong = e.target.checked; changed(); } }), 'Take away points for wrong answers'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.secondChance.enabled, onchange: (e) => { s.secondChance.enabled = e.target.checked; changed(); } }),
          '2nd chance: after a wrong answer, the next team can try'),
        h('label', { class: 'field' }, h('span', null, '2nd chance is worth'),
          h('select', { onchange: (e) => { s.secondChance.fraction = +e.target.value; upd(); changed(); } },
            fr.map(([v, l]) => h('option', { value: v, selected: Math.abs(v - s.secondChance.fraction) < 0.01 }, l))), ex),
        h('div', { class: 'inline' },
          h('label', { class: 'field', style: { flex: '0 0 7rem' } }, h('span', null, 'Score symbol'),
            h('input', { type: 'text', maxlength: 4, value: s.currency, placeholder: 'none', oninput: (e) => { s.currency = e.target.value; upd(); changed(); } })),
          h('label', { class: 'check', style: { marginTop: '.6rem' } }, h('input', { type: 'checkbox', checked: s.currencyAfter, onchange: (e) => { s.currencyAfter = e.target.checked; upd(); changed(); } }), 'Put the symbol after the number (500 pts)')))));
  }

  // ===== Look =====
  async function renderLook() {
    const { plan } = await currentPlan();
    if (tab !== 'look') return;
    const t = game.theme;
    const lock = (tier) => (tier === 'plus' ? h('span', { class: 'plus-tag' }, plan === 'plus' ? icon('sparkles', { size: 10, stroke: 2.5 }) : icon('lock', { size: 10, stroke: 2.5 }), 'PLUS') : null);

    const preview = h('div', { class: 'preview' });
    const drawPreview = () => {
      clear(preview);
      preview.dataset.style = t.style;
      preview.style.background = t.bg; preview.style.color = t.text; preview.style.fontFamily = FONTS[t.font].stack; preview.style.setProperty('--pv-display', FONTS[t.font].display);
      preview.style.setProperty('--pv-tile', t.tile); preview.style.setProperty('--pv-accent', t.accent);
      preview.style.setProperty('--pv-points', t.points); preview.style.setProperty('--pv-bg', t.bg);
      const icons = packIcons(t.iconPack).slice(0, 3);
      preview.append(h('h4', null, game.title), h('div', { class: 'pv' },
        ['History', 'Science', 'Movies', 'Sports'].map((n) => h('div', { class: 'h' }, n)),
        [100, 200].flatMap((p) => [0, 1, 2, 3].map(() => h('div', { class: 't' }, String(p))))),
      h('div', { class: 'pv-teams' }, icons.map((ic, i) => h('span', null, iconEl(ic, 18), `Team ${i + 1}`))));
    };

    const swatches = h('div', { class: 'swatches' });
    for (const [k, th] of Object.entries(THEMES)) swatches.append(h('button', {
      class: 'swatch', 'aria-pressed': String(t.preset === k),
      onclick: () => {
        if (!canUse(plan, 'theme', k)) return showUpgrade(th.name);
        Object.assign(t, themeFromPreset(k, t)); changed(); showTab('look');
      },
    }, h('div', { class: 'chip', dataset: { style: th.style }, style: { background: th.tile, color: th.points, boxShadow: `inset 0 0 0 6px ${th.bg}` } }, '400'),
    h('span', { class: 'sw-name' }, th.name, lock(th.tier))));

    const packs = h('div', { class: 'packs' });
    for (const [k, p] of Object.entries(ICON_PACKS)) packs.append(h('button', {
      class: 'swatch pack', 'aria-pressed': String(t.iconPack === k),
      onclick: () => {
        if (!canUse(plan, 'icons', k)) return showUpgrade(p.name + ' icons');
        t.iconPack = k; changed(); showTab('look');
      },
    }, h('div', { class: 'pack-row' }, packIcons(k).slice(0, 5).map((ic) => iconEl(ic, 22))), h('span', { class: 'sw-name' }, p.name, lock(p.tier))));

    const colorInput = (label, key) => h('label', null, h('input', {
      type: 'color', value: t[key],
      oninput: (e) => { t[key] = e.target.value; t.preset = 'custom'; drawPreview(); changed(); },
    }), label);
    drawPreview();

    const used = plusItemsUsed(game).filter((x) => !canUse(plan, x.type, x.id));
    panel.append(h('div', { class: 'two' },
      h('div', null,
        used.length ? h('div', { class: 'notice', style: { marginBottom: '1rem' } }, h('p', null,
          `This game uses Plus cosmetics (${used.map((x) => x.name).join(', ')}) from whoever made it. It keeps them, and they show for everyone who plays it; choosing other Plus items needs Anchor Plus.`)) : null,
        h('h3', { style: { marginBottom: '.8rem' } }, 'Theme'), swatches,
        h('h3', { style: { marginBottom: '.8rem' } }, 'Team icons'), packs,
        h('h3', { style: { margin: '1.2rem 0 .8rem' } }, 'Custom colours'),
        h('div', { class: 'colors' }, colorInput('Background', 'bg'), colorInput('Tiles', 'tile'), colorInput('Points', 'points'), colorInput('Text', 'text'), colorInput('Buttons', 'accent')),
        h('label', { class: 'field', style: { marginTop: '1.2rem' } }, h('span', null, 'Font'),
          h('select', { onchange: (e) => { t.font = e.target.value; drawPreview(); changed(); } },
            Object.entries(FONTS).map(([k, f]) => h('option', { value: k, selected: t.font === k }, f.name))),
          h('small', null, 'Broadcast is built into every game file. The others use fonts that come with your computer.'))),
      h('div', { class: 'sticky' }, h('h3', { style: { marginBottom: '.8rem' } }, 'Preview'), preview,
        plan !== 'plus' ? h('button', { class: 'btn gold', style: { marginTop: '1rem' }, onclick: () => showUpgrade() }, icon('sparkles', { size: 16 }), 'See Anchor Plus') : null)));
  }

  function showUpgrade(item) {
    const m = modal('Anchor Plus');
    const keyInput = h('input', { type: 'text', placeholder: 'Licence key', 'aria-label': 'Licence key' });
    const msg = h('p', { class: 'small', role: 'status' });
    m.body.append(
      item ? h('p', null, h('b', null, item), ' is part of Anchor Plus.') : null,
      h('p', null, 'Anchor is free, and every game feature always will be. Plus is an optional extra that unlocks cosmetics and helps keep Anchor running:'),
      h('ul', null, PLUS_PERKS.map((p) => h('li', null, p))),
      h('div', { class: 'notice', style: { margin: '1rem 0' } }, h('p', null, h('b', null, 'Coming soon. '), "Plus isn't on sale yet. Everything else in Anchor works fully without it.")),
      h('label', { class: 'field' }, h('span', null, 'Already have a licence key?'),
        h('div', { class: 'inline' }, keyInput, h('button', {
          class: 'btn', onclick: async () => {
            msg.textContent = 'Checking…';
            try { await activateLicense(keyInput.value); msg.textContent = 'Plus is active. Thank you!'; showTab('look'); } catch (e) { msg.textContent = e.message; }
          },
        }, 'Activate'))), msg);
    m.foot.append(h('span'), h('button', { class: 'btn primary', onclick: () => m.close() }, 'OK'));
  }

  // ===== Music =====
  let previewAudio = null;
  const previewMedia = {};
  function stopPreview() { if (previewAudio) previewAudio.stopAll(); }
  function renderMusic() {
    const a = game.audio;
    const builtins = builtinList();
    panel.append(h('div', { class: 'notice', style: { marginBottom: '1.2rem' } }, h('div', null,
      h('p', null, h('b', null, 'Built-in sounds are original and free to use anywhere. '),
        'They are made up by Anchor in your browser, with no recordings involved.'),
      h('p', { style: { marginTop: '.4rem' } }, 'If you upload your own audio, only use music you own or have permission to play (for example, tracks licensed as royalty-free or CC0). Famous TV theme songs are copyrighted. ',
        h('a', { href: '#/about' }, 'More about music rights')))));
    panel.append(h('div', { class: 'inline', style: { marginBottom: '1rem' } }, h('b', null, 'Volume'),
      h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: a.volume, 'aria-label': 'Volume', style: { width: '220px' }, oninput: (e) => { a.volume = +e.target.value; if (previewAudio) previewAudio.setVolume(a.volume); changed(); } }),
      h('button', { class: 'btn', onclick: stopPreview }, icon('stop', { size: 14 }), 'Stop'),
      h('button', { class: 'btn ghost', onclick: () => { a.tracks = { ...DEFAULT_AUDIO }; changed(); showTab('music'); } }, 'Reset to defaults')));
    const list = h('div', { class: 'tracks' });
    for (const ev of AUDIO_EVENTS) {
      const tr = a.tracks[ev.key];
      const fileLabel = h('span', { class: 'file' }, tr.type === 'media' ? `Your file: ${tr.name || 'uploaded audio'}` : '');
      const upload = async () => {
        const f = await pickFile('audio/*');
        if (!f) return false;
        if (f.size > MAX_AUDIO_MB * 1048576) { alert(`That file is over ${MAX_AUDIO_MB} MB. Try a shorter clip or a lower-quality MP3.`); return false; }
        a.tracks[ev.key] = { type: 'media', id: await addMedia(game.id, f), name: f.name };
        changed(); showTab('music');
        return true;
      };
      const sel = h('select', {
        'aria-label': ev.label + ' sound',
        onchange: async (e) => {
          const v = e.target.value;
          if (v === 'upload') { if (!(await upload())) showTab('music'); return; }
          a.tracks[ev.key] = v === 'none' ? { type: 'none' } : v === 'media' ? tr : { type: 'builtin', id: v.slice(8) };
          changed();
          if (v !== 'none') previewEvent(ev.key);
        },
      },
      h('optgroup', { label: 'Built-in (free to use)' }, builtins.map((b) => h('option', { value: 'builtin:' + b.id, selected: tr.type === 'builtin' && tr.id === b.id }, `${b.name}${b.kind === 'loop' ? ' (loops)' : ''}`))),
      h('optgroup', { label: 'Other' },
        tr.type === 'media' ? h('option', { value: 'media', selected: true }, 'Your uploaded file') : null,
        h('option', { value: 'upload' }, 'Upload your own…'),
        h('option', { value: 'none', selected: tr.type === 'none' }, 'No sound')));
      list.append(h('div', { class: 'track' },
        h('div', { class: 'lbl' }, h('b', null, ev.label), h('small', null, ev.hint)),
        h('div', { class: 'src' }, sel, fileLabel),
        h('div', { class: 'inline' },
          h('button', { class: 'btn', 'aria-label': `Play ${ev.label}`, disabled: tr.type === 'none', onclick: () => previewEvent(ev.key) }, icon('play', { size: 16 })),
          h('button', { class: 'btn', onclick: upload }, 'Upload'))));
    }
    panel.append(list);
  }
  async function previewEvent(key) {
    stopPreview();
    const tr = game.audio.tracks[key];
    if (tr.type === 'media') previewMedia[tr.id] = await mediaURL(tr.id);
    previewAudio = previewAudio || createAudio({ volume: game.audio.volume, media: previewMedia });
    previewAudio.setVolume(game.audio.volume);
    previewAudio.play(key, tr);
  }

  showTab(tab);
  return () => {
    stopPreview();
    if (saveTimer) flush();
    window.removeEventListener('beforeunload', beforeUnload);
    for (const u of urlCache.values()) if (u) URL.revokeObjectURL(u);
  };
}

function move(arr, i, d) { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; }
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(+v || 0)));
function sessionStorageGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
function sessionStorageSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } }
