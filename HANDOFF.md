# Anchor: handoff

Notes for picking this project up in a local Claude Code session, where a real browser is available for testing.

## Get it running

```bash
git clone https://github.com/theoneblueone/anchor.git
cd anchor
npm ci
npm run dev        # builds the player, then starts Vite at http://localhost:5173
npm test           # 13 unit tests (Vitest)
npm run build      # production build into dist/ (what GitHub Pages serves)
npx vite preview --port 4173   # serve dist/ locally
```

Needs Node 20+ (CI uses 22).

**Important:** the game player is a separate bundle (`build-player/player.js`) that gets embedded into every game. After editing anything in `src/player/` or `src/shared/`, run `npm run build:player` (or restart `npm run dev`) or the website will keep playing the old player.

## Where things stand

- Live site: https://theoneblueone.github.io/anchor/. It deploys automatically on every push to `main` via `.github/workflows/deploy.yml`, which runs the tests, builds, and publishes to Pages.
- Latest work (commit `6d85bf4`):
  - A full UI redesign: Plus Jakarta Sans and Bebas Neue fonts, Lucide icons, timer ring, Double Down splash, results card, and a welcome page.
  - "Daily Double" renamed to **Double Down** everywhere users see it. The internal field is still `dailyDouble`, for compatibility with saved games.
- A Jekyll workflow GitHub auto-added was removed. Only `deploy.yml` should deploy.

## Architecture in one minute

| Path | What it is |
|---|---|
| `src/app/` | The website: library, editor, about page, import/export, storage (IndexedDB), Plus entitlements |
| `src/player/` | The game player. One IIFE bundle used for in-site play (blob URL in a new tab) and for offline `.html` downloads |
| `src/player/engine.js` | Pure reducer `reduce(game, state, action)`. All scoring rules live here and are unit-tested |
| `src/player/transport.js` | Main screen ↔ presenter window sync via `postMessage`, with a 2 s heartbeat |
| `src/shared/` | Game model and normalisation, CSV, share links, cosmetics catalogue, icon set |
| `tests/engine.test.js` | Unit tests |

Key facts:
- **Storage:** games are saved in IndexedDB (database `anchor`). Live play state is in `localStorage` under the key `anchor:play:<gameId>`.
- **Presenter:** the main screen owns the game state. The presenter window only sends actions to it.
- **Anchor Plus:** it is cosmetics only.
  - `entitlements.js` verifies ECDSA-signed licence tokens. `LICENSE_PUBLIC_KEY` and `LICENSE_ENDPOINT` are still `null` because Plus is not on sale yet.
  - In dev builds, `localStorage.setItem('anchor:dev-plus', '1')` previews Plus.

## Browser test checklist (the reason for going local)

Automated Playwright scripts covered these flows headlessly. Please verify them by hand in a real browser, especially the ones headless mode can't judge:

1. **Welcome page:** the light and dark OS themes both look right, and the phone width (~390px) has no sideways scroll.
2. **Try the sample game → editor:** tabs, the tile edit dialog, the Look tab (Plus locks show the upgrade dialog), and the Music tab previews play sound.
3. **Play → setup:**
   - Team icons cycle.
   - Start game plays the intro sound.
   - Audio only starts after a click, which is a browser autoplay rule.
4. **Presenter:**
   - Pop-ups must be allowed.
   - The presenter shows answers privately, and its actions update the main screen.
   - The "show host buttons" toggle works.
   - Closing the presenter brings the main-screen buttons back within ~7 s.
5. **Question flow:**
   - The timer ring counts down and the thinking music loops.
   - P pauses, Space reveals, Esc goes back.
   - The time's-up sound plays.
6. **Double Down:** the splash screen shows, the wager is capped, and only the wagering team can be marked.
7. **2nd chance:** wrong, then 2nd, gives half points. Cards should not re-animate on each click.
8. **Final round → results:** the winner's row and its icon are clearly visible.
9. **Full screen** button and icon swap; **mute** survives a reload.
10. **Reload mid-game:** state is restored.
11. **Downloads:**
    - The offline `.html` file works when opened from disk with Wi-Fi off, and its fonts still load.
    - The answer key opens the print dialog.
    - The CSV round-trips.
    - The share link imports.
12. **Browsers:** Safari and Firefox. Check `color-mix()`, `backdrop-filter`, and `<dialog>`.

## Open items / ideas

- **Plus launch:** pick a payment provider, add the public key and endpoint, then add activation limits and periodic re-validation.
  - Later, serve Plus assets from a server rather than shipping them to everyone. That is the only strong protection against bypassing.
  - Making the repo private is a minor deterrent.
- **v2:** phone buzzers and accounts. The engine's action model is already transport-agnostic.
- **CI:** the GitHub Actions in `deploy.yml` still target Node 20. Bump them to versions that support Node 24 to clear the deprecation warning.
- The README still describes v1 in general terms; refresh it after testing.

## Conventions

- Commit as `theoneblueone <theoneblueone@users.noreply.github.com>`.
- Never put personal email addresses in commits or requests.
- Original, royalty-free audio only. The UI must not imply affiliation with Jeopardy! or use its theme or assets.
