import { h, clear } from '../player/dom.js';
import { icon } from '../shared/icons.js';
export { h, clear, icon };

let toastTimer;
export function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

/** Open a native file picker and resolve with the chosen File (or null). */
export function pickFile(accept) {
  return new Promise((resolve) => {
    const inp = h('input', { type: 'file', accept, style: { display: 'none' } });
    inp.addEventListener('change', () => { resolve(inp.files[0] || null); inp.remove(); });
    document.body.append(inp);
    inp.click();
  });
}

export const readText = (file) => file.text();

/** A modal <dialog>. Returns { el, body, close }. */
export function modal(title, { onClose, wide } = {}) {
  const body = h('div', { class: 'db' });
  const foot = h('div', { class: 'df' });
  const dlg = h('dialog', { 'aria-label': title, style: wide ? { width: 'min(900px, calc(100vw - 32px))' } : null },
    h('div', { class: 'dh' }, h('h2', null, title), h('button', { class: 'btn ghost icon', 'aria-label': 'Close', onclick: () => dlg.close() }, icon('x', { size: 20 }))),
    body, foot);
  dlg.addEventListener('close', () => { dlg.remove(); if (onClose) onClose(); });
  document.body.append(dlg);
  dlg.showModal();
  return { el: dlg, body, foot, close: () => dlg.close() };
}

/** Dropdown menu button. items: [{label, hint, icon, onClick}] */
export function menuButton(label, items, cls = 'btn', ariaLabel) {
  const panel = h('div', { role: 'menu' });
  const wrap = h('div', { class: 'menu' });
  const btn = h('button', { class: cls, 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-label': ariaLabel, title: ariaLabel, onclick: (e) => { e.stopPropagation(); toggle(); } }, label);
  const toggle = (force) => {
    const open = force ?? !wrap.classList.contains('open');
    wrap.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    if (open) setTimeout(() => document.addEventListener('click', () => toggle(false), { once: true }));
  };
  for (const it of items) panel.append(h('button', { role: 'menuitem', class: it.danger ? 'danger' : '', onclick: () => { toggle(false); it.onClick(); } },
    it.icon ? icon(it.icon, { size: 18 }) : h('span'), h('span', null, it.label, it.hint ? h('small', null, it.hint) : null)));
  wrap.append(btn, panel);
  return wrap;
}

export const relTime = (ts) => {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(ts).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};
