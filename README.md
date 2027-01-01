# TouchChess

Accessible chess for blind, deaf, deafblind and sensory-sensitive learners, in English and Spanish.

**Use it now:** https://adiganesh23.github.io/TouchChess/ (add `?lang=es` for Spanish)

- **Every way in:** speech, braille displays, screen readers (VoiceOver, TalkBack, NVDA, JAWS), vibration patterns, spatial tones, captions, high contrast and large print.
- **Learn:** 17 step-by-step lessons, 24 puzzles in three sets, and an interactive tour.
- **Play:** against a friend or the computer, from gentle to Stockfish at master strength, running on the device and offline.
- **Real boards:** play on your own tactile set and use the app as referee and coach.
- **Phone overlay mode:** for a 3D-printed 4 × 4 grid on an iPhone 17. One quarter of the board at a time, 16 mm squares that never move, calibrated with an on-screen ruler. See [docs/phone-overlay.md](docs/phone-overlay.md).
- **Teachers:** assign lessons and puzzles with a class code, and see each student's progress from a code they send back. There are no accounts and no server, and student names stay on the teacher's device.
- **Printable sheets:** every lesson and puzzle set as braille-ready text (40 cells, 25 lines a page) or large print.

It targets WCAG 2.2 AA. See [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) for what is tested and what is not,
[docs/CHANGES.md](docs/CHANGES.md) for the latest changes, and
[docs/screen-reader-test-checklist.md](docs/screen-reader-test-checklist.md) for testing with a real screen reader user.

## Open in VS Code

1. Clone this repo and open the folder in VS Code:
   **Source Control → Clone Repository**, paste `https://github.com/adiganesh23/TouchChess`,
   then open it (or run `git clone https://github.com/adiganesh23/TouchChess.git` and **File → Open Folder…**).
2. Accept the prompt to install the recommended extensions:
   - **Live Server** – runs the app and reloads it when you save.
   - **axe Accessibility Linter** – flags accessibility problems in the HTML as you type.
3. Right-click `index.html` → **Open with Live Server**.
   The app opens at http://localhost:5173.

No Live Server? Run this in the VS Code terminal instead (needs Node.js):

    npm start

## Try it on your phone

1. Connect your phone and computer to the same Wi-Fi.
2. Find your computer's local IP address (Windows: `ipconfig`, Mac: System Settings → Wi-Fi → Details).
3. On the phone, open `http://<that-ip>:5173`.
4. To install it like an app: Android Chrome → menu → **Add to Home screen**;
   iPhone Safari → Share → **Add to Home Screen**.
   (Installing and offline mode need HTTPS or localhost, so they work fully once it is hosted,
   for example on GitHub Pages or Netlify.)

## Project layout

    index.html            Page structure and all labelled controls
    css/styles.css        Colours, board, high-contrast and calm themes
    js/i18n.js            Every English string the app shows or says, plus grammar helpers (articles, plurals)
    js/i18n-es.js         The same strings in Spanish
    js/app.js             Board, speech, haptics, tones, commands, computer opponent, referee, coach, puzzles
    js/class.js           Teacher mode, class and progress codes, printable sheets
    js/overlay.js         Phone overlay mode: quarters, double-tap, calibration
    js/engine.js          Runs Stockfish in a background worker
    js/lessons.js         The course (every lesson, position and answer) and the How to use tutorial
    js/puzzles.js         The puzzle sets (each checked with Stockfish)
    js/lessons-es.js      Spanish words for the lessons, tour and puzzles
    js/vendor/chess.js    Chess rules (chess.js 0.10.3, BSD licence)
    js/vendor/stockfish/  Stockfish 17.1 lite, single-threaded WebAssembly (GPL-3.0, see COPYING.txt)
    fonts/                Atkinson Hyperlegible, self-hosted so it works offline (OFL licence)
    sw.js                 Offline cache
    manifest.webmanifest  Lets phones install it as an app
    tests/test_app.py     End-to-end tests that drive the app in Chrome
    docs/                 Accessibility statement, change summary, screen reader checklist, test report

## Where to change things

| What | Look for |
|---|---|
| Lessons (positions, goals, explanations) | `js/lessons.js`; the step types are explained at the top |
| Puzzles | `js/puzzles.js`; each needs a new `pid` and White to move |
| The How to use tutorial | `const TC_TOUR` in `js/lessons.js` |
| Any text the app shows or says | `js/i18n.js` (English) and `js/i18n-es.js` (Spanish); the page's fixed text uses the `h.` keys |
| Spanish lesson and puzzle text | `js/lessons-es.js`, by lesson id and step number |
| Computer strength levels | `const LEVELS` in `js/app.js` |
| Class codes | `js/class.js`; `ITEMS` must only ever be added to at the end, or old codes will read wrongly |
| Piece drawings | `const PIECE_ART` in `js/app.js` |
| Vibration patterns per piece | `const PAT` in `js/app.js` |
| What each piece does, its points and pattern | `const PIECE_INFO` in `js/app.js` |
| Quick setups on the welcome screen | `const PRESETS` in `js/app.js` |
| Settings and their default values | `const DEFAULTS` and `const OPTS` in `js/app.js` |
| What the screen reader says on each square | `function render` (the `aria-label`) |
| Typed commands | `function runCommand` |
| Computer opponent and move suggestions | `function bestMove` and `function cpuPick` |
| Danger warnings | `function dangers` |
| Jump keys (J, O, K, T) and ? help | `function cycle`, `function contextHelp` |
| Tones (pitch per rank, pan per file) | `function tone` |

If you add a file, add it to `FILES` in `sw.js` and change `CACHE` so phones pick it up.

## Adding a language

1. Copy `js/i18n-es.js` to a new file, change `es` to the language code, and translate every value. Keep the `{placeholders}`; a sentence may use `{side}` or `{Side}`, `{the}` or `{piece}`, whichever reads better.
2. Add a grammar entry for the language in `GRAMMAR` in `js/i18n.js` (piece names, articles, piece letters).
3. Copy `js/lessons-es.js` for the lesson words.
4. Add both files to `index.html` and `sw.js`, and the language to the `lang` setting in `js/app.js`.

The tests fail if any key, lesson step or answer choice is missing.

## Running the tests

Needs Python and Google Chrome:

    python3 -m venv .venv
    .venv/bin/pip install playwright
    .venv/bin/python tests/test_app.py

To add the automated accessibility audit, download
[axe-core's `axe.min.js`](https://cdn.jsdelivr.net/npm/axe-core@4.10.2/axe.min.js) and pass its path as an argument:

    .venv/bin/python tests/test_app.py path/to/axe.min.js

Each run writes what it measured (axe results, contrast ratios for every theme, zoom and reflow, focus order and
the accessibility tree) to `docs/test-report.md`. Set `ONLY=tutorial` (or `engine`, `puzzles`, `class`, `spanish`, `axe` and so on) to run one group.

Automated checks cannot tell you whether the app is pleasant to use with a screen reader or a braille
display. Test with real assistive technology, and ideally with the people it is for:

- **iPhone:** Settings → Accessibility → VoiceOver. Swipe across the board; double-tap to pick up and place.
  iPhones do not allow vibration from web apps.
- **Android:** Settings → Accessibility → TalkBack. Vibration patterns only work on Android.
- **Computer:** Windows NVDA (free) or Mac VoiceOver (Cmd + F5). Move to the board, then use the arrow keys.

## Licences

TouchChess's own code is in this repository. It includes chess.js (BSD-2-Clause), Atkinson Hyperlegible (SIL Open Font
Licence) and Stockfish (GNU GPL version 3). Because Stockfish is GPL-3.0, anyone who shares a copy of TouchChess that
includes Stockfish must also share the source code under the GPL. Stockfish's licence and authors are in
`js/vendor/stockfish/`, and its source is at https://github.com/official-stockfish/Stockfish.
