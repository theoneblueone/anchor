import { h } from './dom.js';
import { resolveIcon } from '../shared/cosmetics.js';
import { icon } from '../shared/icons.js';

const NS = 'http://www.w3.org/2000/svg';

/** Render a team icon reference like 'shapes:star' or 'animals:cat'. Decorative (the team name is always shown). */
export function iconEl(ref, size = 22) {
  const ic = resolveIcon(ref);
  if (!ic) return null;
  if (ic.kind === 'glyph') {
    return h('span', { class: 'ap-icon badge', 'aria-hidden': 'true', style: { width: size + 'px', height: size + 'px', background: ic.color } },
      icon(ic.id, { size: Math.round(size * 0.6), stroke: 2.25 }));
  }
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size); svg.setAttribute('height', size);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'ap-icon');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', ic.d); p.setAttribute('fill', ic.color);
  svg.append(p);
  return svg;
}
