// The cosmetics catalogue. Everything here is purely visual: no gameplay feature is ever paid.
// tier: 'free' (everyone) or 'plus' (Anchor Plus). The player can DISPLAY every item, because a
// game made by a Plus member should look right for everyone who plays it. Only CHOOSING Plus
// items in the editor is gated (see app/entitlements.js).

export const TIERS = ['free', 'plus'];

/** Board styles change how tiles and headers are drawn (beyond colours). */
export const BOARD_STYLES = {
  classic: { name: 'Classic', tier: 'free' },
  neon: { name: 'Neon glow', tier: 'plus' },
  gold: { name: 'Gold foil', tier: 'plus' },
  glass: { name: 'Frosted glass', tier: 'plus' },
};

const shape = (id, color, d) => ({ id, kind: 'svg', color, d });
/** A Lucide line icon drawn white on a coloured badge (name must exist in shared/icons.js). */
const glyph = (id, color) => ({ id, kind: 'glyph', color });

/** Team icon packs. A game picks one pack; each team picks an icon from it. */
export const ICON_PACKS = {
  shapes: {
    name: 'Shapes', tier: 'free',
    icons: [
      shape('circle', '#ef4444', 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18z'),
      shape('triangle', '#f97316', 'M12 3l10 17H2z'),
      shape('star', '#eab308', 'M12 2l2.9 6.6 7.1.6-5.4 4.7 1.7 7-6.3-3.8-6.3 3.8 1.7-7L1.9 9.2 9.1 8.6z'),
      shape('square', '#22c55e', 'M4 4h16v16H4z'),
      shape('diamond', '#3b82f6', 'M12 2l10 10-10 10L2 12z'),
      shape('heart', '#a855f7', 'M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z'),
      shape('hexagon', '#ec4899', 'M7 3h10l5 9-5 9H7l-5-9z'),
      shape('bolt', '#14b8a6', 'M13 2L4 14h7l-1 8 9-12h-7z'),
    ],
  },
  animals: {
    name: 'Animals', tier: 'plus',
    icons: [['cat', '#f97316'], ['dog', '#a16207'], ['bird', '#0ea5e9'], ['fish', '#06b6d4'], ['rabbit', '#ec4899'], ['squirrel', '#b45309'], ['turtle', '#16a34a'], ['bug', '#dc2626'], ['snail', '#a855f7'], ['panda', '#334155']].map(([i, c]) => glyph(i, c)),
  },
  space: {
    name: 'Space', tier: 'plus',
    icons: [['rocket', '#ef4444'], ['orbit', '#8b5cf6'], ['moon', '#6366f1'], ['sun', '#f59e0b'], ['star', '#eab308'], ['satellite', '#0ea5e9'], ['telescope', '#14b8a6'], ['globe', '#22c55e'], ['sparkle', '#ec4899'], ['atom', '#3b82f6']].map(([i, c]) => glyph(i, c)),
  },
  snacks: {
    name: 'Snacks', tier: 'plus',
    icons: [['pizza', '#ea580c'], ['sandwich', '#ca8a04'], ['cookie', '#a16207'], ['icecream', '#ec4899'], ['croissant', '#d97706'], ['donut', '#db2777'], ['popcorn', '#dc2626'], ['cake', '#c026d3'], ['cherry', '#e11d48'], ['grape', '#7c3aed']].map(([i, c]) => glyph(i, c)),
  },
};

/** 'animals:fox' -> icon object (or null). */
export function resolveIcon(ref) {
  if (typeof ref !== 'string') return null;
  const [pack, id] = ref.split(':');
  const p = ICON_PACKS[pack];
  return (p && p.icons.find((i) => i.id === id)) || null;
}

export function packIcons(packId) {
  const p = ICON_PACKS[packId] || ICON_PACKS.shapes;
  const key = ICON_PACKS[packId] ? packId : 'shapes';
  return p.icons.map((i) => `${key}:${i.id}`);
}

export const defaultIcon = (packId, index) => { const l = packIcons(packId); return l[index % l.length]; };

/** Which Plus cosmetics a game uses (for badges and the "this game uses Plus" note). */
export function plusItemsUsed(game) {
  const out = [];
  const t = game.theme || {};
  if (BOARD_STYLES[t.style] && BOARD_STYLES[t.style].tier === 'plus') out.push({ type: 'style', id: t.style, name: BOARD_STYLES[t.style].name });
  if (ICON_PACKS[t.iconPack] && ICON_PACKS[t.iconPack].tier === 'plus') out.push({ type: 'icons', id: t.iconPack, name: ICON_PACKS[t.iconPack].name + ' icons' });
  return out;
}
