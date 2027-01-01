# Accessibility statement: TouchChess

Last reviewed: 29 December 2026

## Our goal

TouchChess is a practice tool for chess students who are blind or have low vision, and for their teachers. We want it to work well with the tools students already use: screen readers, braille displays, keyboards, zoom, high contrast and large text.

## The standard we aim for

We aim to meet the **Web Content Accessibility Guidelines (WCAG) 2.2, level AA**. We have not had the app independently audited, and we do not claim it complies with the ADA or any other law. This statement says what we tested and what we know is still missing.

## What works today

- **Screen readers.** The board is a grid with one stop in the Tab order. Each square says its name and what is on it, such as "e4, white knight". Moves, check and lesson results are spoken through one polite live region, and nothing is meant to be read twice. The board sits in an application region, so JAWS and NVDA switch to forms (focus) mode on their own when you Tab onto it, and the board's letter keys reach the board instead of the screen reader.
- **Keyboard.** Everything works from the keyboard. There are two skip links, a strong two-colour focus ring, and no keyboard traps. Board shortcuts: B hears the board, L the last move, M legal moves, P repeats the last message, X stops the app's speech, ? says what you can do right now.
- **Moving without arrowing.** J and O jump between your pieces and the opponent's, K goes to your king, and T jumps through the squares a picked-up piece can go to, so a move is pick up, T, Enter. W lists pieces in danger, H suggests a move, and typed `history` reads the game.
- **Braille displays and DeafBlind players.** Everything the app says is also kept as text. The last message stays in the Messages region at the top, and every message is listed in Captions, newest first. Typing `read` in the move box moves to the last message, so a braille display shows it for as long as you need. The Feel setup keeps messages short and Captions open, and on Android each piece has its own vibration pattern. Whole games can be played by typing moves, so the board itself is never required.
- **The app's own voice.** It is optional and starts off at every visit. It never makes a sound before you press a key or tap. You can choose the voice, speed and volume. Turning it off does not affect your screen reader.
- **Seeing.** Light, dark and high-contrast themes, plus a calm theme, follow your device setting. Four text sizes are available. Nothing is shown by colour alone.
- **Zoom and small screens.** The page reflows at 200% and 400% zoom with no sideways scrolling. The only exception is the board on screens under 352 pixels wide, which scrolls sideways so its squares stay at least 44 pixels.
- **Touch.** Every button and every square is at least 44 by 44 pixels.
- **No pop-ups.** Confirmations and the promotion choice appear in the page itself. The app never uses alert, confirm or prompt boxes.
- **First visit.** One question in the page, "How do you want to play?" (Listen, Feel, See, Calm, screen reader or Deaf), switches on the right settings. Skip is always there.
- **Tutorial.** A "How to use" tour is offered after that question and can be reopened at any time from the Help button. You try each action yourself, and it tells you when you got it right.
- **Spanish.** Every word the app shows or says, every lesson, puzzle and the tour are in Spanish. The page tells screen readers its language, so they switch voice, and speech asks the device for a Spanish voice. Spanish piece letters (R, D, T, A, C) and commands (tablero, pista, deshacer) work, and English commands still work too.
- **Playing on a real board.** Students with their own tactile set can type each move. The app checks it, explains why an illegal move is illegal (for example, that the way is blocked by the pawn on e2), says the computer's reply so they can make it on their board, and gives coach tips. V or "check board" reads the whole position rank by rank, to compare against the real board.
- **Phone overlay mode.** For a 3D-printed 4 × 4 grid on an iPhone 17: one quarter of the board at a time, with 16 mm squares at a fixed, calibrated position. Touch reads a square and double-tap picks up or places, with or without VoiceOver. While the overlay is showing, pinches and double-taps on it are ignored so they can't shift the board out from under the grid. The page never switches zoom off in its viewport settings, so iOS Zoom and browser zoom still work.
- **Stockfish.** The computer and the hints can use Stockfish, which runs on the device and offline. If a device cannot run it, the app says so once and uses its own simpler engine.
- **Puzzles and sheets.** 24 puzzles are described in words, so they can be solved by ear, touch or sight. Every lesson and puzzle set can be downloaded as braille-ready text (40 cells a line, 25 lines a page, answers on a separate page) or printed in large print.
- **Teacher mode and privacy.** Teachers assign work with a class code and read progress from codes students send back. There are no accounts and no server. Codes contain only which lessons are assigned or finished, how many puzzles were solved, and the day the code was made. Student names are typed by the teacher and stay in the teacher's browser.
- **Motion.** Pieces lift and slide in 200 ms. Nothing moves with reduced motion turned on, or in Calm mode.

## What we tested

All of these were run in Google Chrome with automated tests (`tests/test_app.py`). The full measured results are in [test-report.md](test-report.md).

| Test | Result |
|---|---|
| axe-core 4.10.2, WCAG 2.0, 2.1 and 2.2 A and AA rules plus best practices, run on 176 page states across 6 themes, phone width and Spanish, including teacher mode, puzzles and play-along | 0 violations |
| Keyboard only: Tab order, focus always visible, no traps, focus never hidden under the message bar or tabs, every feature used from the keyboard, including the full tutorial, the jump keys (J, O, K, T), ? and W, play as Black and the game-over card | Pass |
| Accessibility tree: landmarks, heading levels, grid roles, square names, pressed states, message bar readable, board in an application region | Pass |
| Reflow at 200% and 400% zoom, at 400, 390 and 360 px wide, and with the WCAG text-spacing override | Pass |
| Contrast of every colour pair, measured from the page in 6 themes | All pass. Lowest text pair is 5.32:1 (needs 4.5:1); lowest non-text pair is 3.34:1 (needs 3:1) |
| Chess rules: legal moves, check, checkmate, castling both ways, en passant, promotion, undo | Pass |
| Stockfish: legal moves, finds mate, each level answers, falls back if blocked, position score | Pass |
| Puzzles: every answer checked by Stockfish to be best, wrong moves put back, alternative answers accepted, progress saved | Pass |
| Referee and coach explanations, play-along mode | Pass |
| Class and progress codes: round trip, mistyped codes caught, join link, roster, spreadsheet download | Pass |
| Spanish: every string, page text, lesson step and choice translated; no unfilled placeholders over a long game; language switch keeps the game | Pass |
| Sheets: every line 40 characters or fewer, every page 25 lines or fewer | Pass |
| Speech: off before any action, voice, speed and volume used, repeat, stop, screen reader still gets everything with speech off | Pass, using a stand-in speech engine |

## Known limitations

- **Spanish has not been reviewed by a native-speaking teacher.** It is written in neutral Latin American Spanish. Please tell us about anything that reads oddly.
- **Phone overlay mode has not been tried on a real iPhone.** It was tested in Chrome at the iPhone 17's size. Safari, VoiceOver's own gestures, the exact physical size and the printed grid all still need checking on the device. See section 10 of the [checklist](screen-reader-test-checklist.md).
- **Braille sheets have not been embossed.** They are laid out for 40-cell, 25-line pages and are meant to go through Duxbury, BrailleBlaster or embosser software. We have not yet checked the result on paper with a braille reader.
- **Progress codes are self-reported.** They protect privacy, not against cheating: a determined student could make a code by hand. They are meant for classroom check-ins, not grades.
- **Stockfish downloads 7 MB** the first time it is used or while the app saves itself for offline use. On a slow connection the strong levels may take a moment the first time.

- **Not yet tested with real assistive technology.** We have not yet tried VoiceOver, NVDA, JAWS, TalkBack or a braille display with a real user. We would welcome testers who use JAWS or a braille display every day. A checklist for doing this is in [screen-reader-test-checklist.md](screen-reader-test-checklist.md). Automated tests cannot tell us whether the app is pleasant or easy to use.
- **Chrome only.** We have not run the tests in Safari, Firefox or Edge.
- **Real voices not tested.** The tests replace the device's speech engine with a stand-in. Real voices vary from device to device, and some devices have none.
- **Double speech.** If the app's speech and a screen reader are both on, you will hear things twice. The app recommends leaving its speech off when you use a screen reader.
- **Small screens.** On phones the board runs edge to edge, so squares are 45 pixels at 360 pixels wide. Below 352 pixels (for example 400% zoom) the board scrolls sideways so the squares can stay 44 pixels.
- **Edge labels.** On phones the rank numbers and file letters are printed inside the edge squares at 12 to 13 pixels. They are extra: every square's name is also in its label and in the readout under the board.
- **Square names over pieces.** axe could not measure the contrast of square names printed over a piece picture. We measured those colour pairs separately, and they pass.
- **The ✓ on the Speech button.** In older versions of Firefox, a screen reader may read the ✓ mark as part of the button name.
- **Vibration.** iPhones do not allow web pages to vibrate, so vibration patterns only work on Android.
- **Live announcements.** How quickly and reliably screen readers read polite announcements differs between products, especially while you are typing.

## Feedback

If something does not work for you, please tell your teacher or the person who shared the app with you. Tell us what device, browser and assistive technology you use. We will fix it, or we will add it to the limitations above.
