import { h } from './ui.js';

export function renderAbout(app) {
  document.title = 'About Anchor';
  const sec = (title, ...kids) => [h('h2', null, title), ...kids];
  app.append(h('div', { class: 'wrap' }, h('div', { class: 'prose' },
    h('h1', null, 'About Anchor'),
    h('p', { class: 'muted' }, 'Anchor lets anyone build a quiz-show board and host it: at a party, in a classroom, at church or at work. Like a news anchor, you run the show.'),

    ...sec('How it works',
      h('ol', null,
        h('li', null, 'Build a game: categories, questions, answers, points, Double Down tiles and an optional final round. Or import a spreadsheet.'),
        h('li', null, 'Press Play. The board opens in a new tab. Put that tab on your TV or projector.'),
        h('li', null, 'Press "Presenter" on the board to open a private window for you, the host. It shows every answer and where the Double Down tiles are, and its buttons control the big screen.'),
        h('li', null, 'Want to play without internet? Use "Download offline game" for a single file that plays in any browser.'))),

    ...sec('Your games stay on your device',
      h('p', null, 'Anchor has no accounts and no servers that store your games. Everything you make is saved in your browser on this device. That means it is private and free, but it also means:'),
      h('ul', null,
        h('li', null, 'Clearing your browsing data deletes your games. Use "Back up all games" on My games now and then.'),
        h('li', null, 'Your games will not appear on another computer or browser until you import a backup file there.'),
        h('li', null, 'Share links contain the whole game inside the link itself. Images and uploaded audio are not included, so send a backup file for those.'))),

    ...sec('Music and copyright',
      h('p', null, h('b', null, 'Built-in sounds: free to use anywhere. '), 'Every built-in track and sound effect is an original composition generated live in your browser by Anchor. There are no recordings or samples, and you can use them in any game, public or private.'),
      h('p', null, h('b', null, 'Your own uploads: your responsibility. '), 'You can upload audio for any moment of the game. Uploads stay on your device (and inside games you download or back up). Only upload music you have the right to use, such as:'),
      h('ul', null,
        h('li', null, 'Music you made yourself.'),
        h('li', null, 'Tracks licensed as royalty-free or Creative Commons (CC0 and CC BY are the easiest; follow any attribution the licence asks for).'),
        h('li', null, 'Music your school, church, venue or workplace is licensed to play.')),
      h('p', null, 'Famous TV theme songs, including the one you are probably thinking of, are copyrighted. Owning a copy, or finding it on another website, does not give you the right to play it at a public event or to share it inside a game. Anchor will never include copyrighted music.'),
      h('p', { class: 'muted small' }, 'This is general information, not legal advice.')),

    ...sec('Anchor Plus (coming soon)',
      h('p', null, 'Every game feature in Anchor is free, and will stay free. Anchor Plus will be an optional paid extra that only unlocks cosmetics, such as premium board styles and team icon packs. Games made with Plus cosmetics keep their look for everyone who plays them, Plus or not.')),

    ...sec('Trademarks',
      h('p', null, 'Anchor is an independent, free project. It is not affiliated with, sponsored by or endorsed by Jeopardy!, Jeopardy Productions or Sony Pictures Television. Anchor uses its own names for its game mechanics, such as Double Down and the final round.')),

    ...sec('Tips for hosting',
      h('ul', null,
        h('li', null, 'Keyboard: Space shows the answer, P pauses the timer, Esc goes back to the board.'),
        h('li', null, 'A team gets it wrong? Mark them wrong (the answer stays hidden), let the next team try, and mark them "2nd" if they get it.'),
        h('li', null, 'Click a team name on the scoreboard to rename it; use the − and + buttons to fix a score.'),
        h('li', null, 'Use "Print answer key" for a paper copy of every answer.'))),
    h('p', { class: 'site-foot' }, '© 2026 Anchor. All rights reserved.'))));
}
