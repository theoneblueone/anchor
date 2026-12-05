import { h } from './dom.js';
import { resolveIcon } from '../shared/cosmetics.js';

const NS = 'http://www.w3.org/2000/svg';

/** Render a team icon reference like 'shapes:star' or 'animals:fox'. */
export function iconEl(ref, size = 22) {
  const ic = resolveIcon(ref);
  if (!ic) return null;
  if (ic.kind === 'emoji') return h('span', { class: 'ap-icon emoji', 'aria-hidden': 'true', style: { fontSize: size * 0.9 + 'px', width: size + 'px', height: size + 'px' } }, ic.ch);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size); svg.setAttribute('height', size);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'ap-icon');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', ic.d); p.setAttribute('fill', ic.color);
  p.setAttribute('stroke', 'rgba(0,0,0,.25)'); p.setAttribute('stroke-width', '1');
  svg.append(p);
  return svg;
}
