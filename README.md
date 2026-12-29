# TouchChess

**Touchpoint Chess** — 
Accessible chess for blind, deaf, deafblind and sensory-sensitive learners.
Speech, vibration patterns, spatial tones, captions, high contrast, a first-visit "How do you want to play?" screen, an interactive tutorial and guided lessons.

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

## Build the iPhone and Android apps

TouchChess is packaged for the app stores with [Capacitor](https://capacitorjs.com), which wraps
this same web app in a native shell. Inside the native apps, vibration uses the phone's real haptics,
so the piece patterns work on iPhones too (web pages are not allowed to vibrate on iPhone).

You need **Node.js 24 or newer** (check with `node -v`). Install the packages once:

    npm install

**Android** (Windows, Mac or Linux): install [Android Studio](https://developer.android.com/studio), then run

    npm run android

This copies the web app into `www/`, syncs it into the `android/` project and opens it in Android Studio.
Press **Run** to try it on a phone (plugged in by USB with developer mode on) or an emulator.
For the Play Store: **Build → Generate Signed App Bundle**, which makes the `.aab` file you upload.

**iPhone** (needs a Mac): install Xcode from the Mac App Store, then run

    npm run ios

In Xcode, choose your Apple developer team under **Signing & Capabilities**, pick a phone or simulator
and press **Run**. For the App Store: **Product → Archive**, then **Distribute App**.

**After you change the web app**, run `npm run sync` (or `npm run android` / `npm run ios` again)
so the native apps get the new files. Never edit `www/` or the copies inside `android/` and `ios/`:
they are overwritten on every sync.

**Icons and splash screens** are made from the images in `assets/`. To change them, replace those
files (1024×1024 icons, 2732×2732 splash screens) and run `npm run assets`.

The app ID is `io.github.adiganesh23.touchchess` (in `capacitor.config.json`). It is permanent once
the app is in a store, so change it before your first upload if you want a different one.

## Project layout

    index.html            Page structure and all labelled controls
    css/styles.css        Colours, board, high-contrast and calm themes
    js/app.js             Board, speech, haptics, tones, commands, computer opponent
    js/lessons.js         The course (every lesson, position and answer) and the How to use tutorial
    js/vendor/chess.js    Chess rules engine (chess.js 0.10.3, BSD licence)
    fonts/                Atkinson Hyperlegible, self-hosted so it works offline (OFL licence)
    sw.js                 Offline cache
    manifest.webmanifest  Lets phones install it as an app
    tests/test_app.py     End-to-end tests that drive the app in Chrome
    docs/                 Accessibility statement, change summary, screen reader checklist, test report
    capacitor.config.json App name, app ID and native settings
    scripts/build-web.mjs Copies the web app into www/ for the native apps
    android/, ios/        Native projects made by Capacitor (open them in Android Studio and Xcode)
    assets/               Source images for the app icons and splash screens

## Where to change things

| What | Look for |
|---|---|
| Lessons (positions, goals, explanations) | `js/lessons.js`; the step types are explained at the top |
| The How to use tutorial | `const TPC_TOUR` in `js/lessons.js` |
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

If you change a cached file list, or add a file, update `FILES` in `sw.js`.

## Running the tests

Needs Python and Google Chrome:

    python3 -m venv .venv
    .venv/bin/pip install playwright
    .venv/bin/python tests/test_app.py

To add the automated accessibility audit, download
[axe-core's `axe.min.js`](https://cdn.jsdelivr.net/npm/axe-core@4.10.2/axe.min.js) and pass its path as an argument:

    .venv/bin/python tests/test_app.py path/to/axe.min.js

Each run writes what it measured (axe results, contrast ratios for every theme, zoom and reflow, focus order and
the accessibility tree) to `docs/test-report.md`. Set `ONLY=tutorial` (or `speech`, `keyboard`, `axe` and so on) to run one group.

Automated checks cannot tell you whether the app is pleasant to use with a screen reader or a braille
display. Test with real assistive technology, and ideally with the people it is for:

- **iPhone:** Settings → Accessibility → VoiceOver. Swipe across the board; double-tap to pick up and place.
  In the web version iPhones block vibration; the installed iPhone app has it.
- **Android:** Settings → Accessibility → TalkBack.
- **Computer:** Windows NVDA (free) or Mac VoiceOver (Cmd + F5). Move to the board, then use the arrow keys.
