// Anchor Plus entitlements (cosmetics only).
//
// How it will work once payments launch:
//   1. Someone buys Plus through a payment provider and gets a licence key.
//   2. They paste it into Anchor; a small server function (see LICENSE_ENDPOINT) checks the key with the
//      provider and returns a SIGNED licence token: base64url(payload) + "." + base64url(ECDSA signature).
//   3. The browser verifies that signature with the public key below and stores the token. After that,
//      Plus works offline; nobody can make a valid token without the private key, which never ships.
//
// Limits (be honest about these): any browser-side check can be patched by a determined person with
// developer tools. For low-priced cosmetics that's an accepted trade-off; nothing here protects gameplay.

import { THEMES } from '../shared/model.js';
import { BOARD_STYLES, ICON_PACKS } from '../shared/cosmetics.js';

/** ECDSA P-256 public key (JWK) that signs licences. null until payments launch = everyone is on Free. */
export const LICENSE_PUBLIC_KEY = null;
/** Server function that exchanges a purchase key for a signed token. null = not on sale yet. */
export const LICENSE_ENDPOINT = null;

const STORE_KEY = 'anchor:license';

const b64urlBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Verify a licence token. Returns the payload ({ plan, sub, iat, exp? }) or null. */
export async function verifyLicenseToken(token, jwk = LICENSE_PUBLIC_KEY, now = Date.now()) {
  if (!jwk || typeof token !== 'string') return null;
  const [p, s] = token.split('.');
  if (!p || !s) return null;
  try {
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, b64urlBytes(s), new TextEncoder().encode(p));
    if (!ok) return null;
    const payload = JSON.parse(new TextDecoder().decode(b64urlBytes(p)));
    if (payload.plan !== 'plus') return null;
    if (payload.exp && payload.exp * 1000 < now) return null;
    return payload;
  } catch (e) {
    return null;
  }
}

let cached = null;
/** { plan: 'free' | 'plus', license?: payload, onSale: boolean } */
export async function currentPlan() {
  if (cached) return cached;
  let license = null;
  try { license = await verifyLicenseToken(localStorage.getItem(STORE_KEY)); } catch (e) { /* ignore */ }
  let plan = license ? 'plus' : 'free';
  // Local development only: `localStorage.setItem('anchor:dev-plus','1')` previews Plus. Compiled out of production builds.
  if (import.meta.env.DEV) { try { if (localStorage.getItem('anchor:dev-plus') === '1') plan = 'plus'; } catch (e) { /* ignore */ } }
  cached = { plan, license, onSale: !!(LICENSE_PUBLIC_KEY && LICENSE_ENDPOINT) };
  return cached;
}

/** Exchange a purchase key for a signed token and store it. */
export async function activateLicense(key) {
  if (!LICENSE_ENDPOINT || !LICENSE_PUBLIC_KEY) throw new Error('Anchor Plus is not on sale yet. Check back soon!');
  const res = await fetch(LICENSE_ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: String(key).trim() }) });
  if (!res.ok) throw new Error(res.status === 404 ? "That licence key wasn't found." : 'Could not check the licence right now. Try again later.');
  const { token } = await res.json();
  if (!(await verifyLicenseToken(token))) throw new Error('The licence server sent an invalid licence.');
  localStorage.setItem(STORE_KEY, token);
  cached = null;
  return currentPlan();
}

export function signOutLicense() { try { localStorage.removeItem(STORE_KEY); } catch (e) { /* ignore */ } cached = null; }

/** Is this catalogue item available to choose on this plan? */
export function canUse(plan, kind, id) {
  const tier = kind === 'theme' ? THEMES[id] && THEMES[id].tier
    : kind === 'style' ? BOARD_STYLES[id] && BOARD_STYLES[id].tier
      : kind === 'icons' ? ICON_PACKS[id] && ICON_PACKS[id].tier : 'free';
  return tier !== 'plus' || plan === 'plus';
}

export const PLUS_PERKS = [
  'Premium board styles: Neon glow, Gold foil and Frosted glass',
  'Team icon packs: Animals, Space and Snacks',
  'Every new cosmetic as it is added',
  'Games you make keep their Plus look for everyone who plays them',
];
