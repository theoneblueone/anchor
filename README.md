# Anchor

**Host your own quiz show.** Build a board of categories and questions in your browser, then run it on a TV or projector, with teams, a timer, Double Down tiles, a final round, 2nd-chance scoring and music.

Free, no account, no server. Games are saved in the browser and can be downloaded as a single offline `.html` file.

> Anchor is an independent project. It is not affiliated with or endorsed by Jeopardy! or Sony Pictures Television.

## Features

- **Editor:** any number of categories and questions, custom points, Double Down tiles (by hand or at random), optional final round, images on questions and answers.
- **Import and export:** CSV spreadsheets (`Category, Points, Question, Answer, Double Down`), backup files, share links (the game is compressed into the link itself), and printable answer keys.
- **Hosting:** a board for the big screen plus a private **presenter view** for the host, with the answers, Double Down locations and all controls. The two windows sync without a server.
- **Scoring:** correct, wrong (optional deduction), 2nd chance (adjustable fraction), Double Down wagers, final-round wagers, manual score adjustments, and undo by clicking again.
- **Look:** six themes, custom colours, offline-safe fonts.
- **Sound:** original built-in music and effects synthesised in the browser (no third-party recordings), or the host's own uploads.
- **Anchor Plus (planned):** optional paid *cosmetics only* (premium board styles and team icon packs). Every game feature stays free.
- **Offline:** "Download offline game" gives one self-contained file that plays in any browser forever.

## How it's built

Plain JavaScript and [Vite](https://vitejs.dev), with no framework and no backend.

```
src/
  shared/   game format (model.js), CSV import/export, share links
  player/   the game you play: engine.js (pure rules), audio.js, index.js (screens), transport.js
  app/      the website: library, editor, storage (IndexedDB), export
tests/      unit tests for the rules, CSV and share links
```

- The **player** is built into one script (`build-player/player.js`). The site embeds that exact script in every game it plays *and* every game it downloads, so the website and offline files can never behave differently.
- **engine.js** is a pure `(game, state, action) → state` function. Screens only send actions. That's what makes the planned **phone buzzers** possible without rewriting the rules: remote devices will send the same actions over a network transport (see `transport.js`).
- Every game carries a `schema` version so later versions (accounts, cloud sync) can upgrade old files.
- **Cosmetics** live in one catalogue (`src/shared/cosmetics.js`, plus themes in `model.js`), each marked `free` or `plus`. The player can *display* every item; only *choosing* Plus items in the editor is gated by `src/app/entitlements.js`, which verifies an ECDSA-signed licence token in the browser. Payments are not connected yet (`LICENSE_PUBLIC_KEY` / `LICENSE_ENDPOINT` are `null`).

## Develop

```bash
npm install
npm run dev     # http://localhost:5173
npm test
npm run build   # outputs dist/
```

Pushing to `main` runs the tests and publishes `dist/` to GitHub Pages (see `.github/workflows/deploy.yml`).

## Roadmap (version 2)

- Phone buzzers: players join from their phones and buzz in (WebRTC or a free realtime tier).
- Optional accounts and cloud sync across devices.
- A public library of shared games.

## Licence

Copyright © 2026 Anchor. All rights reserved. The source is visible here for transparency, but it is **not** open source: no permission is granted to copy, modify or redistribute it. See `LICENSE`.
