"""End-to-end tests. They drive the real app in Chrome and write what they measured to docs/test-report.md.

    python3 -m venv .venv && .venv/bin/pip install playwright
    .venv/bin/python tests/test_app.py [axe.min.js]

Pass a path to axe-core's axe.min.js to include the automated accessibility audit.
"""
import http.server, json, os, re, socketserver, sys, threading
from functools import partial
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 5198
URL = f'http://127.0.0.1:{PORT}/index.html'
AXE = sys.argv[1] if len(sys.argv) > 1 else None
results = []
report = {}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def check(name, ok, detail=''):
    ok = bool(ok)
    results.append(ok)
    print(('ok   ' if ok else 'FAIL ') + name + (f'  -> {detail}' if detail and not ok else ''))


# Records speech, sound and any use of alert/confirm/prompt, so tests can see what the app tried to do.
STUBS = r"""
window.__spoken = []; window.__cancels = 0; window.__audio = 0; window.__dialogs = [];
const fakeVoices = [{ name: 'Test Voice A', lang: 'en-US', voiceURI: 'test-a', default: true }, { name: 'Test Voice B', lang: 'en-GB', voiceURI: 'test-b', default: false }];
window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; this.rate = 1; this.volume = 1; this.voice = null; } };
Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
  speak(u) { window.__spoken.push({ text: u.text, rate: u.rate, volume: u.volume, voice: u.voice && u.voice.voiceURI }); },
  cancel() { window.__cancels++; }, getVoices() { return fakeVoices; }, addEventListener() {} } });
window.AudioContext = window.webkitAudioContext = class {
  constructor() { window.__audio++; this.state = 'running'; this.currentTime = 0; this.destination = {}; }
  createOscillator() { return { frequency: {}, connect() {}, start() {}, stop() {} }; }
  createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
  createStereoPanner() { return { pan: {}, connect() {} }; }
  resume() { return Promise.resolve(); } };
for (const k of ['alert', 'confirm', 'prompt']) window[k] = (...a) => { window.__dialogs.push(k); return null; };
"""


OPEN = []


def open_page(browser, w=390, h=844, onboarded=True, settings=None, block_sw=True, game=None, session=None, keep=False, **ctx):
    # Each check starts from a fresh page; close the old ones so hundreds of idle pages do not slow the run down.
    while OPEN and not keep:
        try:
            OPEN.pop().close()
        except Exception:
            pass
    c = browser.new_context(viewport={'width': w, 'height': h}, has_touch=w < 500,
                            service_workers='block' if block_sw else 'allow', **ctx)
    s = dict(settings or {})
    s.setdefault('onboarded', onboarded)
    c.add_init_script(STUBS)
    c.add_init_script("if(!localStorage.getItem('tpc-settings'))localStorage.setItem('tpc-settings',%s)" % json.dumps(json.dumps(s)))
    if game:
        c.add_init_script("if(!localStorage.getItem('tpc-game'))localStorage.setItem('tpc-game',%s)" % json.dumps(game))
    if session:
        c.add_init_script("sessionStorage.setItem('tpc-speech',%s)" % json.dumps(session))
    OPEN.append(c)
    p = c.new_page()
    p.errors = []
    p.on('pageerror', lambda e: p.errors.append(str(e)))
    p.goto(URL)
    return p


def cmd(p, text):
    p.fill('#cmdInput', text)
    p.press('#cmdInput', 'Enter')


def banner(p):
    return p.inner_text('#banner')


def wait_banner(p, start, timeout=20000):
    # Hints, Stockfish moves and position scores arrive a moment later.
    try:
        p.wait_for_function("s => document.getElementById('banner').textContent.startsWith(s)", arg=start, timeout=timeout)
    except Exception:
        pass


def label(p, sq):
    return p.get_attribute(f'#sq-{sq}', 'aria-label')


def tab(p, view):
    p.click(f'nav button[data-view={view}]')


def start_lesson(p, index):
    tab(p, 'learn')
    p.locator('#lessons .lesson button').nth(index).click()


def open_more(p):
    if p.evaluate("document.getElementById('moreOpts').hidden"):
        p.click('#bMore')


def active(p):
    return p.evaluate("(() => { const a = document.activeElement; return a ? (a.dataset.sq || a.id || a.tagName) : null; })()")


def from_top(p):
    """Put the browser's Tab starting point back at the very top of the page, as on a fresh load."""
    p.evaluate("(() => { const t = document.createElement('span'); t.tabIndex = -1; document.body.prepend(t); t.focus(); t.blur(); t.remove(); window.scrollTo(0, 0); })()")


def tab_to(p, want, limit=60):
    """Press Tab until the focused element matches; proves it is reachable by keyboard."""
    for _ in range(limit):
        p.keyboard.press('Tab')
        a = active(p)
        if (want(a) if callable(want) else a == want):
            return True
    return False


LESSON_AUDIT = r"""() => {
  const bad = [];
  const inCheck = (fen, side) => { const parts = fen.split(' '); parts[1] = side; parts[3] = '-'; const g = new Chess(); return g.load(parts.join(' ')) && g.in_check(); };
  for (const l of [TC_TOUR, ...TC_LESSONS, ...TC_PUZZLES]) for (const [i, st] of l.steps.entries()) {
    const id = `${l.id}#${i + 1}`, g = new Chess();
    if (!g.load(st.fen)) { bad.push(id + ' bad fen'); continue; }
    if (inCheck(st.fen, g.turn() === 'w' ? 'b' : 'w')) bad.push(id + ' side not to move is in check');
    if (!st.goal) bad.push(id + ' no goal');
    if (st.type === 'info') continue;
    if (st.type === 'do') { if (!['board', 'last', 'moves', 'repeat'].includes(st.expect)) bad.push(id + ' bad expect'); if (!st.why || !st.hint) bad.push(id + ' no why or hint'); for (const m of st.pre || []) if (!g.move(m)) bad.push(id + ' bad pre ' + m); continue; }
    if (st.type === 'find') { if (!/^[a-h][1-8]$/.test(st.target)) bad.push(id + ' bad target'); if (!st.why) bad.push(id + ' no why'); continue; }
    if (st.type === 'choice') {
      if (st.choices.filter(c => c.ok).length !== 1) bad.push(id + ' needs one right answer');
      if (st.choices.some(c => !c.why)) bad.push(id + ' choice without why');
      if (st.state === 'stalemate' && !g.in_stalemate()) bad.push(id + ' not stalemate');
      if (st.state === 'checkmate' && !g.in_checkmate()) bad.push(id + ' not checkmate');
      continue;
    }
    if (!st.why) bad.push(id + ' no why');
    const m = g.move({ from: st.from, to: st.to, promotion: 'q' });
    if (!m) { bad.push(id + ` ${st.from}-${st.to} illegal`); continue; }
    if (st.type === 'mate' && !g.in_checkmate()) bad.push(id + ' not mate');
    if (st.type === 'check' && !g.in_check()) bad.push(id + ' not check');
    for (const a of st.alt || []) { const h = new Chess(st.fen); if (!h.move({ from: a.slice(0, 2), to: a.slice(2, 4), promotion: 'q' })) bad.push(id + ' bad alt ' + a); }
    if (l.puzzle && (!st.pid || g.turn() !== 'b')) bad.push(id + ' puzzle needs a pid and White to move');
  }
  return bad;
}"""

# ---------------------------------------------------------------- lessons and chess rules

def test_lessons(browser):
    p = open_page(browser)
    bad = p.evaluate(LESSON_AUDIT)
    check('every lesson and tutorial position and answer is valid', not bad, bad)
    count = p.evaluate('TC_LESSONS.length')
    order = p.evaluate('TC_LESSONS.map(l => l.id)')
    want = ['map', 'rook', 'bishop', 'queen', 'knight', 'pawn', 'king', 'values', 'check', 'mate', 'tactics']
    check('lessons run in order: board, pieces, captures, check, checkmate, tactics', order[:len(want)] == want, order)

    p = open_page(browser)
    steps = p.evaluate("TC_LESSONS.map(l => l.steps.map(s => ({type: s.type, from: s.from, to: s.to, target: s.target, right: s.choices ? s.choices.findIndex(c => c.ok) : -1})))")
    for i, lesson in enumerate(steps):
        start_lesson(p, i)
        for n, st in enumerate(lesson):
            if st['type'] == 'find':
                cmd(p, st['target'])
            elif st['type'] == 'choice':
                p.click(f"#lcChoices button:nth-child({st['right'] + 1})")
            else:
                cmd(p, f"{st['from']} {st['to']}")
            fb = p.inner_text('#lcFeedback') if p.is_visible('#lcFeedback') else ''
            if not (p.is_visible('#lcNext') and fb.startswith(('Correct', 'Yes'))):
                check(f'lesson {i} step {n} passes with "Correct"', False, fb or banner(p))
            p.click('#lcNext')
        if 'complete' not in p.inner_text('#lcEyebrow').lower():
            check(f'lesson {i} completes', False, p.inner_text('#lcEyebrow'))
    check('all lessons complete and are recorded', p.evaluate("Object.keys(JSON.parse(localStorage.getItem('tpc-done'))).length") == count)
    check('progress is shown in words', p.evaluate("document.getElementById('progress').textContent") == f'You finished all {count} lessons.')
    check('course raised no errors', not p.errors, p.errors)

    p = open_page(browser)
    start_lesson(p, 1)
    cmd(p, 'a1 a3')
    check('a wrong but legal move goes straight back', 'white rook' in label(p, 'a1') and 'empty' in label(p, 'a3') and p.get_attribute('#banner', 'data-level') == 'error')
    check('wrong answers can be retried', not p.is_visible('#lcNext'))
    p.click('#lcHint')
    check('hint is available', 'a1' in banner(p) and 'hint' in label(p, 'a1'))
    p.wait_for_timeout(2200)
    check('nothing advances on a timer', 'step 1 of' in p.inner_text('#lcEyebrow'))
    cmd(p, 'a1 a7')
    check('right answer says Correct and explains why', p.inner_text('#lcFeedback').startswith('Correct.') and 'Rooks' in p.inner_text('#lcFeedback'))
    check('focus lands on the feedback, not the whole card again', active(p) == 'lcFeedback')
    p.click('#sq-a7')
    check('board waits for Next', 'picked up' not in label(p, 'a7'))
    cmd(p, 'next')
    check('typed next advances', 'step 2 of' in p.inner_text('#lcEyebrow'))
    p = open_page(browser)
    start_lesson(p, 7)
    p.click('#lcChoices button:nth-child(2)')
    check('wrong choice says Not quite, not by colour alone', banner(p).startswith('Not quite') and '(not this one)' in p.evaluate("getComputedStyle(document.querySelector('#lcChoices .wrong'), '::after').content"))
    p = open_page(browser)
    start_lesson(p, 3)
    cmd(p, 'Qxh8')
    check('the king can never be captured', 'black king' in label(p, 'h7'))


def test_features(browser):
    # Jumping around the board instead of arrowing
    p = open_page(browser, settings={'opponent': 'human'})
    p.click('#sq-e2'); p.keyboard.press('Escape')
    p.keyboard.press('j')
    check('J jumps to your next piece, in reading order', active(p) == 'f2' and 'Your piece 14 of 16' in banner(p), (active(p), banner(p)))
    p.keyboard.press('Shift+J')
    check('Shift+J goes back', active(p) == 'e2')
    p.keyboard.press('k')
    check('K jumps to your king', active(p) == 'e1')
    p.keyboard.press('o')
    check('O jumps to the opponent\'s pieces', active(p) == 'a7' and 'Opponent piece 1 of 16' in banner(p))
    p.keyboard.press('t')
    check('T with nothing held explains itself', 'Pick up a piece first' in banner(p))
    p.click('#sq-g1')
    p.keyboard.press('t'); a1 = active(p); p.keyboard.press('t'); a2 = active(p); p.keyboard.press('Shift+T'); a3 = active(p)
    check('T cycles through the legal squares of the held piece', [a1, a2, a3] == ['f3', 'h3', 'f3'], [a1, a2, a3])
    check('T squares are labelled as moves', 'you can move here' in label(p, 'f3'))
    p.keyboard.press('Enter')
    check('Enter on a T square makes the move', 'white knight' in label(p, 'f3'))
    p.keyboard.press('?')
    check('? says what you can do here', 'not yours to move' in banner(p) and 'Press J' in banner(p), banner(p))
    p.click('#sq-e7'); p.keyboard.press('?')
    check('? while holding a piece explains T, Enter and Escape', 'Press T' in banner(p) and 'Escape' in banner(p), banner(p))
    p.keyboard.press('Escape')
    # Danger warnings and the W key
    p = open_page(browser, settings={'opponent': 'human'})
    cmd(p, 'e4'); cmd(p, 'd5')
    check('a piece left in danger is announced with the move', 'Careful: your pawn on e4 can be taken by the pawn on d5 and nothing defends it' in banner(p), banner(p))
    p.click('#sq-e4'); p.keyboard.press('Escape'); p.keyboard.press('w')
    check('W lists pieces in danger', 'In danger' in banner(p) and 'e4' in banner(p))
    cmd(p, 'danger')
    check('danger command works too', 'In danger' in banner(p))
    cmd(p, 'read')
    check('typed read moves focus to the message bar, so a braille display keeps the last message', active(p) == 'banner' and 'In danger' in banner(p), active(p))
    p = open_page(browser, onboarded=False)
    p.locator('#welModes .mode-card').nth(1).click()
    check('Feel opens Captions and keeps messages short, for braille readers', p.evaluate("document.getElementById('capBox').open && JSON.parse(localStorage.getItem('tpc-settings')).brief === true"))
    p = open_page(browser, settings={'opponent': 'human', 'warn': False})
    cmd(p, 'e4'); cmd(p, 'd5')
    check('warnings can be turned off', 'Careful' not in banner(p))
    # Hints in a game
    p = open_page(browser, settings={'opponent': 'human'})
    for m in ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4']:
        cmd(p, m)
    p.click('#sq-f3'); p.keyboard.press('Escape'); p.keyboard.press('h')
    wait_banner(p, 'Try ')
    hinted = p.evaluate("[...document.querySelectorAll('.sq.hint')].map(e => e.dataset.sq)")
    sug = re.search(r'Try \w+ ([a-h][1-8]) to ([a-h][1-8])', banner(p))
    check('H in a game suggests a move (Stockfish) and outlines that piece', sug and hinted == [sug.group(1)], banner(p))
    cmd(p, 'Nxd4'); cmd(p, 'hint')
    wait_banner(p, 'Try ')
    check('hint on the other side\'s turn in a two-player game still suggests', banner(p).startswith('Try '), banner(p))
    # Move list and history
    mv = p.evaluate("document.getElementById('moveList').textContent")
    check('the Moves card lists the game in words', p.locator('#moveList li').count() == 4 and 'Knight f3 to d4, takes pawn' in mv and p.inner_text('#moveCount') == '4 moves', (p.locator('#moveList li').count(), p.inner_text('#moveCount'), mv[:80]))
    cmd(p, 'history')
    check('history reads the game', '4 moves so far' in p.evaluate("document.getElementById('log').firstChild.textContent"))
    # Game over state
    p = open_page(browser, settings={'opponent': 'human'})
    check('no game-over card during play', not p.is_visible('#gameOver'))
    for m in ['f3', 'e5', 'g4', 'Qh4']:
        cmd(p, m)
    check('game over shows a result card', p.is_visible('#gameOver') and 'Checkmate. Black wins.' in p.inner_text('#goTitle') and '2 moves' in p.inner_text('#goText'))
    p.click('#goReview')
    check('Review opens the move list with focus on it', active(p) == 'moveList' and p.evaluate("document.getElementById('movesBox').open"))
    p.click('#goNew')
    check('New game from the card starts again with focus on the board', not p.is_visible('#gameOver') and active(p) == 'e2')
    p = open_page(browser, settings={'side': 'b', 'cpu': 'think'})
    for m in ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7']:
        pass
    p.evaluate("""() => { const g = new Chess(); for (const m of ['e4','e5','Qh5','Nc6','Bc4','Nf6','Qxf7#']) g.move(m); localStorage.setItem('tpc-game', g.pgn()); }""")
    p.reload()
    check('a lost game as Black is shown plainly', p.get_attribute('#gameOver', 'data-result') == 'lost' and 'computer won' in p.inner_text('#goTitle'))
    # Play as Black
    p = open_page(browser, settings={'side': 'b'})
    check('as Black the board is flipped and the computer opens', p.evaluate("document.querySelector('.sq').dataset.sq") == 'h1' and 'You play Black' in p.evaluate("document.getElementById('log').textContent"))
    p.wait_for_function("document.getElementById('banner').textContent.startsWith('Computer:')", timeout=8000)
    cmd(p, 'Nc6')
    p.wait_for_function("document.getElementById('banner').textContent.includes('from') && document.getElementById('banner').textContent.includes('Black to move')", timeout=8000)
    check('Black\'s move is played and answered', 'black knight' in label(p, 'c6') and p.evaluate("S => document.querySelectorAll('#moveList li').length") == 2)
    cmd(p, 'undo')
    check('undo as Black takes back both moves', 'black knight' in label(p, 'b8') and p.evaluate("S => document.getElementById('turnText').textContent") == 'Black to move')
    p.click('#sq-h7'); p.keyboard.press('Escape'); p.keyboard.press('j')
    check('J as Black reads from Black\'s side (h8 is bottom left)', active(p) == 'g7', active(p))
    p.keyboard.press('k')
    check('K as Black finds the black king', active(p) == 'e8')
    open_more(p)
    check('the side choice is in More options', p.is_visible('#sidePanel') and p.is_checked('#sideB'))
    p.click('input#sideW', force=True)
    check('changing side mid-game asks first', p.is_visible('#ask'))
    p.click('#askOptions button:nth-child(2)'); p.wait_for_timeout(100)
    check('switching to White starts a new game with White at the bottom', p.is_checked('#sideW') and p.evaluate("document.querySelector('.sq').dataset.sq") == 'a8' and 'You play White' in banner(p))
    p = open_page(browser, settings={'opponent': 'human'})
    open_more(p)
    check('no side choice for two players', not p.is_visible('#sidePanel'))
    # Square colour and the legend
    p = open_page(browser, settings={'sqColor': True})
    check('square colour can be added to the label', label(p, 'e4').endswith('light square') and label(p, 'd4').endswith('dark square'))
    p = open_page(browser)
    check('square colour is off by default', 'square' not in label(p, 'e4'))
    check('a legend explains every mark', p.locator('#legendBox li').count() == 6)
    check('features raised no errors', not p.errors, p.errors)



# ---------------------------------------------------------------- Stockfish, puzzles, referee, coach, play-along

def log_text(p):
    # Captions is a closed details element, so read its text rather than what is on screen. Newest first.
    return p.evaluate("[...document.querySelectorAll('#log li')].map(li => li.textContent).join('\\n')")


def test_engine(browser):
    p = open_page(browser)
    mv = p.evaluate("TCEngine.search('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1', {depth: 8}).then(m => m && new Chess('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1').move({from: m.from, to: m.to, promotion: m.promotion}) ? m.from + m.to : null)")
    check('Stockfish runs in the browser and returns a legal move', mv, mv)
    mate = p.evaluate("TCEngine.search('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', {depth: 10}).then(m => m && m.from + m.to)")
    check('Stockfish finds a mate in one (Ra8)', mate == 'a1a8', mate)
    for level in ['sf-club', 'sf-strong', 'sf-master']:
        p = open_page(browser, settings={'cpu': level})
        cmd(p, 'e4')
        wait_banner(p, 'Computer:', 20000)
        check(f'computer level {level} answers with Stockfish', banner(p).startswith('Computer:') and not p.evaluate('TCEngine.failed') and 'could not start' not in log_text(p), banner(p))
        check(f'no page errors at {level}', not p.errors, p.errors)
    p = open_page(browser, settings={'cpu': 'sf-club'})
    p.evaluate("TCEngine.search = () => Promise.reject(new Error('blocked')); 0")
    cmd(p, 'e4')
    wait_banner(p, 'Computer:', 8000)
    check('if Stockfish cannot start, the built-in computer still answers', banner(p).startswith('Computer:'), banner(p))
    check('and the student is told once, in Captions', log_text(p).count('could not start') == 1, log_text(p)[:300])
    p = open_page(browser, settings={'opponent': 'human'})
    for m in ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6']:
        cmd(p, m)
    p.locator('#sq-e1').focus(); p.keyboard.press('e')
    wait_banner(p, 'White', 20000)
    check('E sees a forced mate (Stockfish evaluation)', banner(p) == 'White can force checkmate in 1.', banner(p))
    p = open_page(browser, settings={'opponent': 'human'})
    for m in ['e4', 'd5', 'Qg4', 'Bxg4']:
        cmd(p, m)
    p.locator('#sq-e1').focus(); p.keyboard.press('e')
    wait_banner(p, 'Black', 20000)
    check('E says who is ahead after a lost queen', re.match(r'Black is ahead by about \d+ pawns\.$', banner(p)), banner(p))
    p = open_page(browser, settings={'opponent': 'human'})
    cmd(p, 'who is ahead')
    wait_banner(p, 'The position', 20000)
    check('"who is ahead" at the start says the position is even', 'even' in banner(p), banner(p))


def test_puzzles(browser):
    p = open_page(browser)
    tab(p, 'learn')
    rows = p.locator('#puzzles .row-btn')
    check('three puzzle sets are listed on Learn', rows.count() == 3, rows.count())
    check('puzzle progress starts at 0 of 24', '0 of 24' in p.inner_text('#pzProgress'), p.inner_text('#pzProgress'))
    first = p.evaluate("TC_PUZZLES[0].steps[0]")
    rows.nth(0).click()
    check('opening a set shows its first puzzle with the position in words', 'Puzzle' in p.inner_text('#modePill') or 'puzzle' in p.inner_text('#lcEyebrow').lower(), p.inner_text('#lcEyebrow'))
    check('the goal lists where the pieces are', re.search(r'\b[a-h][1-8]\b', p.inner_text('#lcGoal')), p.inner_text('#lcGoal'))
    p.locator('#sq-' + first['from']).focus(); p.keyboard.press('h')
    check('first hint names a piece to look at, not the answer', 'Look at your' in banner(p) and first['to'] not in banner(p), banner(p))
    g = p.evaluate("(() => { const g = new Chess(TC_PUZZLES[0].steps[0].fen); return g.moves({verbose: true}).find(m => !(m.from === TC_PUZZLES[0].steps[0].from && m.to === TC_PUZZLES[0].steps[0].to) && m.piece !== 'k'); })()")
    cmd(p, g['from'] + ' ' + g['to'])
    check('a legal but wrong move is put back', banner(p).startswith('Not quite') and p.evaluate(f"!!document.querySelector('#sq-{g['from']} .pc')"), banner(p))
    cmd(p, first['from'] + ' ' + first['to'])
    check('the right move solves the puzzle', 'Correct' in banner(p) or 'Solved' in banner(p), banner(p))
    check('solved puzzles are saved', p.evaluate("JSON.parse(localStorage.getItem('tc-puzzles') || '{}')").get(first['pid']), p.evaluate("localStorage.getItem('tc-puzzles')"))
    p.click('#lcNext')
    check('Next puzzle moves on to puzzle 2', 'puzzle 2 of 8' in p.inner_text('#lcEyebrow').lower(), p.inner_text('#lcEyebrow'))
    # alternative answers count too (w07 has three winning moves)
    p = open_page(browser)
    p.evaluate("TC.startPuzzles('pz-win')")
    idx = p.evaluate("TC_PUZZLES[1].steps.findIndex(s => s.alt && s.alt.length)")
    alt = p.evaluate(f"TC_PUZZLES[1].steps[{idx}].alt[0]")
    pid = p.evaluate(f"TC_PUZZLES[1].steps[{idx}].pid")
    p.evaluate(f"localStorage.setItem('tc-puzzles', JSON.stringify(Object.fromEntries(TC_PUZZLES[1].steps.slice(0, {idx}).map(s => [s.pid, true]))))")
    p.reload(); p.evaluate("TC.startPuzzles('pz-win')")
    check('a set reopens at the first unsolved puzzle', f'puzzle {idx + 1} of 8' in p.inner_text('#lcEyebrow').lower(), p.inner_text('#lcEyebrow'))
    cmd(p, alt[:2] + ' ' + alt[2:4])
    check('another winning move is accepted as well', pid in p.evaluate("localStorage.getItem('tc-puzzles')"), banner(p))
    check('no page errors in puzzles', not p.errors, p.errors)


def test_referee(browser):
    p = open_page(browser, settings={'opponent': 'human'})
    cmd(p, 'Nf6')
    check('typed Nf6 explains where the knights are', 'None of your knights can go to f6' in banner(p) and 'b1, g1' in banner(p), banner(p))
    cmd(p, 'e2 e5')
    check('e2 to e5 explains how pawns move', 'two on its first move' in log_text(p).split('\n')[0], log_text(p)[:300])
    cmd(p, 'b1 b3')
    check('b1 to b3 explains the knight\'s L shape', 'moves in an L' in log_text(p).split('\n')[0], log_text(p)[:300])
    cmd(p, 'f1 c4')
    check('a blocked bishop names what is in the way', 'blocked' in log_text(p).split('\n')[0] and 'e2' in log_text(p).split('\n')[0], log_text(p)[:300])
    p = open_page(browser, settings={'opponent': 'human'}, game='1. e4 e5 2. f4 Qh4+')
    cmd(p, 'e1 f2')
    check('stepping into check is explained', 'check' in log_text(p).split('\n')[0], log_text(p)[:300])
    cmd(p, 'a2 a3')
    check('a move that ignores check is explained', 'in check' in log_text(p).split('\n')[0], log_text(p)[:300])
    p = open_page(browser, settings={'opponent': 'human'}, game='1. e4 e5 2. d3 Bb4+ 3. Nd2 a6')
    cmd(p, 'd2 f3')
    check('a pinned piece is explained, with what pins it', 'bishop on b4' in log_text(p).split('\n')[0], log_text(p)[:300])
    check('no page errors in the referee', not p.errors, p.errors)


def test_coach(browser):
    p = open_page(browser, settings={'opponent': 'human', 'coach': True})
    for m in ['e4', 'd5', 'Qg4']:
        cmd(p, m)
    check('the coach warns when a move leaves a piece where it can be taken', 'Coach:' in log_text(p) and 'queen' in log_text(p).split('Coach:')[1][:120], log_text(p)[:300])
    p = open_page(browser, settings={'opponent': 'human', 'coach': True})
    for m in ['e4', 'e5', 'Nf3', 'Qh4', 'a3']:
        cmd(p, m)
    check('the coach points out a free piece you missed', 'Coach:' in log_text(p) and 'queen on h4 for free' in log_text(p).split('\n')[0], log_text(p)[:300])
    p = open_page(browser, settings={'opponent': 'human'})
    for m in ['e4', 'd5', 'Qg4']:
        cmd(p, m)
    check('the coach stays quiet when it is off', 'Coach:' not in log_text(p))


def test_along(browser):
    p = open_page(browser)
    check('the play-along card is hidden at first', p.is_hidden('#paCard'))
    open_more(p)
    p.check('#paToggle')
    check('turning on play-along shows its card', p.is_visible('#paCard'))
    check('play-along turns the coach on', p.evaluate("JSON.parse(localStorage.getItem('tpc-settings')).coach === true"))
    check('the mode label says a real board is in use', 'real board' in p.inner_text('#modePill').lower(), p.inner_text('#modePill'))
    cmd(p, 'e4')
    wait_banner(p, 'Computer:', 20000)
    check('the computer\'s reply asks you to make it on your board', 'on your board' in log_text(p).split('\n')[0] or 'on your board' in banner(p), banner(p))
    p.click('#paCheck')
    lg = log_text(p)
    check('Check my board reads every rank', all(f'Rank {r}' in lg for r in range(1, 9)), lg[:400])
    p.locator('#sq-e2').focus(); p.keyboard.press('v')
    check('V on the board reads the position as well', 'rank by rank' in banner(p) or 'Rank' in banner(p), banner(p))
    p.click('#paOff')
    check('Stop using a real board hides the card', p.is_hidden('#paCard'))
    cmd(p, 'real board')
    check('typing "real board" turns it back on', p.is_visible('#paCard'))
    check('no page errors in play-along', not p.errors, p.errors)


# ---------------------------------------------------------------- teacher mode, class codes, sheets

def test_class(browser):
    p = open_page(browser)
    codes = p.evaluate("""(() => { const c = TC.codes, a = c.group(c.makeAssign(['rook', 'knight', 'pz-mate'], 5)), r = c.readAssign(a);
      const bad = a.slice(0, -1) + (a.slice(-1) === '0' ? '1' : '0');
      return { a, items: r && r.items, n: r && r.puzzles, bad: c.readAssign(bad), lower: !!c.readAssign(a.toLowerCase().replace(/-/g, ' ')), o: !!c.readAssign(a.replace(/0/g, 'O')) }; })()""")
    check('a class code round-trips the lessons and puzzle goal', codes['items'] == ['rook', 'knight', 'pz-mate'] and codes['n'] == 5, codes)
    check('a mistyped class code is caught by its check letter', codes['bad'] is None, codes)
    check('class codes ignore case, spaces and dashes', codes['lower'], codes)
    check('class codes have no personal data, only 13 letters and numbers', len(codes['a'].replace('-', '')) == 13, codes['a'])
    p.goto(URL + '#teach'); p.wait_for_timeout(200)
    check('#teach opens teacher mode', p.is_visible('#view-teach'))
    p.click('#tMake')
    check('making a code with nothing chosen explains what to do', p.is_visible('#tMsg'), banner(p))
    for i in ['rook', 'knight', 'pz-mate']:
        p.check(f'#tp-{i}')
    p.select_option('#tPuzzles', '5')
    p.click('#tMake')
    code = p.inner_text('#tCode')
    check('teacher mode makes a class code and link', re.match(r'^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}-?[0-9A-Z]?$', code) and code.replace('-', '') in p.input_value('#tLink'), code)
    check('the summary lists what was assigned', 'The rook' in p.inner_text('#tSummary') and '5' in p.inner_text('#tSummary'), p.inner_text('#tSummary'))
    link = p.input_value('#tLink')
    # Student joins by link, finishes one lesson, makes a progress code
    s = open_page(browser, keep=True)
    s.evaluate("localStorage.setItem('tpc-done', JSON.stringify({rook: true}))")
    s.reload(); s.goto(link); s.wait_for_timeout(300)
    check('the join link opens Learn with the assignment', s.is_visible('#view-learn') and s.locator('#classBody .row-btn').count() == 3, s.inner_text('#classBody')[:200])
    check('the student sees what is done', '1 of 3 done' in s.inner_text('#classSum'), s.inner_text('#classSum'))
    check('the join link is removed from the address bar', '#join' not in s.url, s.url)
    s.click('#bMyCode')
    pc = s.inner_text('#myCode')
    check('the student gets a progress code', re.match(r'^[0-9A-Z-]{16,}$', pc), pc)
    prog = s.evaluate(f"TC.codes.readProgress('{pc}')")
    check('the progress code carries only what is done', prog and prog['done'] == ['rook'] and set(prog.keys()) <= {'done', 'puzzles', 'day', 'aid', 'code'}, prog)
    s.reload(); s.wait_for_timeout(200); tab(s, 'learn')
    check('the assignment is remembered on the student device', s.locator('#classBody .row-btn').count() == 3)
    s.click('#bLeaveClass')
    check('the student can leave the assignment', s.locator('#joinCode').count() == 1)
    s.fill('#joinCode', 'HELLO-WORLD'); s.press('#joinCode', 'Enter')
    check('a bad class code is explained', 'does not work' in banner(s) or 'not work' in banner(s), banner(s))
    s.fill('#joinCode', code.lower()); s.press('#joinCode', 'Enter')
    check('typing the class code joins too', s.locator('#classBody .row-btn').count() == 3)
    # Teacher adds the student
    p.fill('#tName', 'Sam'); p.fill('#tStudentCode', pc); p.press('#tStudentCode', 'Enter')
    row = p.inner_text('#tRoster')
    check('the teacher adds a student by progress code', 'Sam' in row and '1 of 3' in row, row)
    check('the roster shows what is missing', 'The knight' in row, row)
    p.fill('#tName', 'Ana'); p.fill('#tStudentCode', 'ZZZZ'); p.press('#tStudentCode', 'Enter')
    check('a bad progress code is explained', p.is_visible('#tAddMsg'), banner(p))
    p.reload(); p.wait_for_timeout(200)
    check('the roster is kept on the teacher device', 'Sam' in p.inner_text('#tRoster'))
    with p.expect_download() as dl:
        p.click('#tCsv')
    path = dl.value.path(); data = open(path, encoding='utf-8-sig').read()
    check('the roster downloads as a spreadsheet', data.startswith('"Student"') and 'Sam' in data, data[:120])
    p.click('#tRoster button')
    check('a student can be removed', 'Sam' not in p.inner_text('#tRoster'))
    check('no page errors in teacher mode', not p.errors and not s.errors, p.errors + s.errors)


def test_sheets(browser):
    p = open_page(browser)
    r = p.evaluate("""(() => { const out = {}; for (const c of [...TC.LESSONS, ...TC.PUZZLES]) { const s = TC.codes.sheetText(c).replace(/\\r/g, ''), pages = s.split('\\f');
      out[c.id] = { long: s.split('\\n').filter(l => l.replace('\\f', '').length > 40).length, pages: pages.length, tall: pages.filter(pg => pg.replace(/^\\n/, '').split('\\n').length > 26).length, answers: s.includes('Answers'), ascii: /^[\\x09-\\x7e]*$/.test(s) }; } return out; })()""")
    check('every sheet keeps lines to 40 characters', all(v['long'] == 0 for v in r.values()), {k: v for k, v in r.items() if v['long']})
    check('every sheet keeps pages to 25 lines', all(v['tall'] == 0 for v in r.values()), {k: v for k, v in r.items() if v['tall']})
    check('every sheet has its answers on a separate page', all(v['answers'] and v['pages'] >= 2 for v in r.values()))
    check('English sheets are plain text braille software can read', all(v['ascii'] for v in r.values()), [k for k, v in r.items() if not v['ascii']])
    tab(p, 'learn')
    p.click('#sheetsBox > summary')
    with p.expect_download() as dl:
        p.click('#shText')
    check('the braille-ready sheet downloads as text', dl.value.suggested_filename == 'touchchess-map.txt', dl.value.suggested_filename)
    p.evaluate("window.print = () => { window.__printed = document.getElementById('printArea').innerText; }")
    p.select_option('#shPick', 'pz-mate')
    p.click('#shPrint')
    printed = p.evaluate('window.__printed') or ''
    check('the large-print sheet fills the print page', 'Checkmate in one' in printed and 'Answers' in printed, printed[:200])


# ---------------------------------------------------------------- Spanish

def test_spanish(browser):
    p = open_page(browser)
    gaps = p.evaluate("""(() => { const en = TC_I18N.STR.en, es = TC_I18N.STR.es || {};
      const missing = Object.keys(en).filter(k => !(k in es)), extra = Object.keys(es).filter(k => !(k in en) && !k.startsWith('h.'));
      const kinds = Object.keys(en).filter(k => k in es && !(typeof en[k] === typeof es[k] && Array.isArray(en[k]) === Array.isArray(es[k])) && !(typeof en[k] === 'string' && typeof es[k] === 'function'));
      const vars = [];
      const html = [...document.querySelectorAll('[data-i18n],[data-i18n-html],[data-i18n-attr]')].flatMap(e => [e.dataset.i18n, e.dataset.i18nHtml, ...(e.dataset.i18nAttr || '').split(';').map(x => x.split('=')[1])]).filter(Boolean).filter(k => !(k in es));
      const les = []; for (const c of [TC_TOUR, ...TC_LESSONS, ...TC_PUZZLES]) { const o = TC_LESSONS_ES[c.id]; if (!o || !o.title || !o.intro) { les.push(c.id); continue; }
        c.steps.forEach((s, i) => { const so = (o.steps || [])[i]; if (!so || !so.goal || (s.why && !so.why) || (s.hint && !so.hint) || ((s.choices || []).length !== ((so.choices || []).length))) les.push(c.id + '#' + (i + 1)); }); }
      return { missing, extra, kinds, vars, html, les }; })()""")
    check('every English string has a Spanish translation', not gaps['missing'], gaps['missing'])
    check('Spanish has no strings English lacks', not gaps['extra'], gaps['extra'])
    check('Spanish strings have the same type as English (text, list or plural rule)', not gaps['kinds'], gaps['kinds'])
    check('every fixed text on the page has Spanish', not gaps['html'], gaps['html'])
    check('every lesson, tour step and puzzle has Spanish', not gaps['les'], gaps['les'])
    p = open_page(browser, settings={'lang': 'es', 'opponent': 'human'})
    check('the page says it is Spanish to screen readers', p.evaluate('document.documentElement.lang') == 'es')
    check('the tabs are in Spanish', p.inner_text('nav').split() [:3] == ['Jugar', 'Aprender', 'Acceso'], p.inner_text('nav'))
    cmd(p, 'Cf3')
    check('Spanish piece letters work (Cf3)', p.evaluate("!!document.querySelector('#sq-f3 .pc')"), banner(p))
    check('moves are described in Spanish', 'Caballo blanco de g1 a f3' in banner(p), banner(p))
    cmd(p, 'tablero')
    check('Spanish commands work (tablero)', 'Tablero descrito' in banner(p), banner(p))
    cmd(p, 'board')
    check('English commands still work in Spanish', 'Tablero descrito' in banner(p), banner(p))
    cmd(p, 'Rf6')
    check('the referee explains in Spanish', 'rey' in banner(p).lower(), banner(p))
    spoken_lang = p.evaluate("TC_I18N.t('speech.lang')")
    check('speech uses a Spanish voice language', spoken_lang.startswith('es'), spoken_lang)
    tab(p, 'learn')
    check('lessons are listed in Spanish', 'El mapa del tablero' in p.inner_text('#lessons'), p.inner_text('#lessons')[:100])
    check('puzzles are listed in Spanish', 'Mate en una' in p.inner_text('#puzzles'))
    start_lesson(p, 1)
    check('a lesson runs in Spanish', 'Mueve la torre' in p.inner_text('#lcGoal'), p.inner_text('#lcGoal'))
    cmd(p, 'a1 a7')
    check('lesson feedback is in Spanish', banner(p).startswith('Correcto'), banner(p))
    s = p.evaluate("TC.codes.sheetText(TC.LESSONS[1]).replace(/\\r/g, '')")
    check('Spanish sheets keep 40 characters a line', all(len(l.replace('\f', '')) <= 40 for l in s.split('\n')) and 'Respuestas' in s)
    p = open_page(browser, settings={'lang': 'es'})
    p.goto(URL + '#teach'); p.wait_for_timeout(200)
    check('teacher mode is in Spanish', 'Para docentes' in p.inner_text('#view-teach'))
    # Switching language from Access keeps the game
    p = open_page(browser, settings={'opponent': 'human'})
    cmd(p, 'e4')
    tab(p, 'options')
    p.select_option('#opt-lang', 'es')
    p.wait_for_load_state(); p.wait_for_timeout(400)
    check('choosing Español reloads the app in Spanish', p.evaluate('document.documentElement.lang') == 'es')
    check('the game survives a language change', p.evaluate("!!document.querySelector('#sq-e4 .pc')"))
    check('?lang=es opens Spanish directly', open_page(browser).goto(URL + '?lang=es') is not None and OPEN[-1].pages[0].evaluate('document.documentElement.lang') == 'es')
    check('no page errors in Spanish', not p.errors, p.errors)
    # Spanish sentences may use a different form of a value (side or Side, the piece or the piece's name).
    # Play a varied game and check no {placeholder} is ever left unfilled.
    p = open_page(browser, settings={'lang': 'es', 'opponent': 'human', 'coach': True, 'warn': True})
    for c_ in ['e4', 'e5', 'Cf3', 'Cc6', 'Ac4', 'Cf6', 'Cg5', 'd5', 'exd5', 'Cxd5', 'Cxf7', 'Rxf7', 'Df3+', 'Re6', 'Cc3', 'Ae7', 'O-O', 'tablero', 'última', 'historial', 'peligro', 'estado', 'ataques e6', 'movimientos e6', 'fila 1', 'columna e', 'sobre caballo', 'revisar tablero', 'c1 c3', 'Rf6', 'e1 e2', 'deshacer', 'xyz']:
        cmd(p, c_)
    p.locator('#sq-e6').focus()
    for k in 'bmawsqljkoft':
        p.keyboard.press(k)
    left = re.findall(r'\{\w+\}', log_text(p) + banner(p))
    check('Spanish messages never show an unfilled {placeholder}', not left, left[:5])
    check('no page errors in a long Spanish game', not p.errors, p.errors)



# ---------------------------------------------------------------- phone overlay mode (iPhone 17: 402 x 874 CSS px, 3x)

def phone(browser, settings=None, **kw):
    s = {'overlay': True, 'opponent': 'human'}
    s.update(settings or {})
    return open_page(browser, 402, 874, settings=s, device_scale_factor=3, is_mobile=True, **kw)


def shown(p):
    return p.evaluate("[...document.querySelectorAll('#board .sq')].filter(c => c.offsetParent).map(c => c.dataset.sq)")


def rect(p, sel):
    return p.evaluate(f"(() => {{ const r = document.querySelector('{sel}').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }})()")


def double_tap(p, sq):
    p.tap(f'#sq-{sq}'); p.wait_for_timeout(60); p.tap(f'#sq-{sq}'); p.wait_for_timeout(120)


def test_overlay(browser):
    p = open_page(browser)
    check('overlay mode is off by default and the board has 64 squares', len(shown(p)) == 64)
    tab(p, 'options')
    check('Access has Phone overlay mode, tap choice and calibration', p.locator('#opt-overlay').count() == 1 and p.locator('#opt-ovTap').count() == 1 and p.locator('#bCalibrate').count() == 1)
    p.check('#opt-overlay')
    check('turning it on explains how it works', 'double-tap' in banner(p), banner(p))
    tab(p, 'play')
    check('the Play tab then shows one quarter: 16 squares', len(shown(p)) == 16, len(shown(p)))

    p = phone(browser)
    sq = shown(p)
    check('it starts in the quarter holding the focused square (e1-h4)', sorted(sq) == sorted(f + r for f in 'efgh' for r in '1234'), sq)
    w = [rect(p, f'#sq-{s}')[2] for s in sq]
    check('every square is 96.6 CSS px, 16 mm on an iPhone 17', all(abs(x - 96.6) < 0.1 for x in w), set(round(x, 2) for x in w))
    a1 = rect(p, '#sq-e1'); e4 = rect(p, '#sq-e4')
    check('the 4 x 4 grid is centred and square', abs((402 - (a1[0] + 4 * 96.6)) - a1[0]) < 1 and abs((a1[1] + a1[3]) - (e4[1] + 4 * 96.6)) < 1, (a1, e4))
    check('the page cannot scroll', p.evaluate("document.documentElement.scrollHeight <= innerHeight && getComputedStyle(document.body).overflow === 'hidden'"))
    check('pinch zoom is blocked by touch-action, and the viewport still allows zoom', p.evaluate("getComputedStyle(document.getElementById('ovLayer')).touchAction") == 'none' and 'user-scalable' not in p.evaluate("document.querySelector('meta[name=viewport]').content"))
    before = [rect(p, '#boardWrap'), rect(p, '#ovPad')]
    p.evaluate("TC.announce('A very long message. ' .repeat(30), 'alert')")
    p.evaluate("TC.settings.textSize = 'huge'; document.documentElement.dataset.text = 'huge'")
    p.wait_for_timeout(100)
    check('long messages and bigger text do not move the board or buttons', [rect(p, '#boardWrap'), rect(p, '#ovPad')] == before, [before, rect(p, '#boardWrap')])
    pads = p.evaluate("[...document.querySelectorAll('#ovPad button')].map(b => b.getAttribute('aria-label'))")
    check('four quarter buttons, laid out like the quarters', pads == ['Top left, a5 to d8', 'Top right, e5 to h8', 'Bottom left, a1 to d4', 'Bottom right, e1 to h4'], pads)
    pr = [rect(p, f'#ovPad button:nth-child({i})') for i in range(1, 5)]
    check('the buttons sit under the board, each half its width', abs(pr[0][1] - (e4[1] + 4 * 96.6 + 4 * 96.6 / 16)) < 1 and all(abs(r[2] - (2 * 96.6 - 96.6 / 16) / 1) < 2 for r in pr), pr)
    check('the showing quarter is pressed', p.get_attribute('#ovPad button[data-q=e1]', 'aria-pressed') == 'true')
    p.tap('#sq-f2'); p.wait_for_timeout(100)
    check('one touch reads the square and does nothing else', banner(p).startswith('f2, white pawn') and not p.evaluate('TC.S.selected'), banner(p))
    p.tap('#ovPad button[data-q=a1]'); p.wait_for_timeout(500)
    p.tap('#sq-d2'); p.wait_for_timeout(500); p.tap('#sq-d2'); p.wait_for_timeout(120)
    check('two taps far apart are two readings, not a double-tap', not p.evaluate('TC.S.selected'))
    double_tap(p, 'd1')
    check('double-tap picks up a piece', p.evaluate('TC.S.selected') == 'd1', banner(p))
    p.tap('#ovPad button[data-q=e5]'); p.wait_for_timeout(120)
    check('a quarter button switches quarters and says so', sorted(shown(p)) == sorted(f + r for f in 'efgh' for r in '5678') and banner(p).startswith('Top right, e5 to h8'), banner(p))
    check('the piece stays picked up across quarters', p.evaluate('TC.S.selected') == 'd1' and 'still holding the white queen from d1' in banner(p), banner(p))
    p.evaluate("TC.S.game.load('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'); TC.S.selected = 'd1'; TC.render()")
    double_tap(p, 'h5')
    check('a move can cross quarters (Qd1-h5)', p.evaluate("!!document.querySelector('#sq-h5 .pc')") and not p.evaluate('TC.S.selected'), banner(p))
    check('the move says which quarters it crossed', 'From the bottom left quarter to the top right quarter.' in banner(p), banner(p))
    # Black replies on the other side of the board: the app offers to go there
    p.tap('#ovPad button[data-q=a1]'); p.wait_for_timeout(120)
    p.evaluate("(() => { const m = TC.S.game.move('Nc6'); TC.S.last = m; TC.announce(TC.describeMove(m) + TC.OV.moveNote(m)); TC.render(); })()")
    check('a move in another quarter is announced with an offer to go there', 'In the top left quarter. Choose Go there' in banner(p) and p.is_visible('#ovJump') and 'Top left' in p.inner_text('#ovJump'), banner(p))
    check('the quarter button for the last move is marked', 'last move here' in p.get_attribute('#ovPad button[data-q=a5]', 'aria-label'))
    jb = rect(p, '#boardWrap')
    p.click('#ovJump'); p.wait_for_timeout(120)
    check('Go there shows that quarter, on the move', 'c6' in shown(p) and p.evaluate('TC.S.focus') == 'c6' and banner(p).startswith('Top left'), banner(p))
    check('the offer goes away once you are there', not p.is_visible('#ovJump') or p.evaluate("document.getElementById('ovJump').classList.contains('off')"))
    check('the board did not move', rect(p, '#boardWrap') == jb)
    # VoiceOver: its double-tap arrives as a single click with no touch before it
    p = phone(browser)
    p.evaluate("document.getElementById('sq-e2').click()")
    check('a VoiceOver-style activation picks up at once', p.evaluate('TC.S.selected') == 'e2', banner(p))
    check('every showing square has a name VoiceOver reads on touch', all(p.get_attribute(f'#sq-{s}', 'aria-label').startswith(s + ',') for s in shown(p)))
    check('hidden quarters are hidden from VoiceOver too', p.evaluate("getComputedStyle(document.getElementById('sq-a8')).display") == 'none')
    # One-tap mode
    p = phone(browser, {'ovTap': 'direct'})
    p.tap('#sq-e2'); p.wait_for_timeout(120)
    check('in one-tap mode a single tap picks up', p.evaluate('TC.S.selected') == 'e2')
    # Keyboard: arrows cross into the next quarter
    p = phone(browser)
    p.locator('#sq-e4').focus(); p.keyboard.press('ArrowUp'); p.wait_for_timeout(80)
    check('arrowing off the top moves to the quarter above', p.evaluate('TC.S.focus') == 'e5' and 'e5' in shown(p) and active(p) == 'e5' and banner(p).startswith('Top right'), banner(p))
    p.keyboard.press('ArrowLeft'); p.wait_for_timeout(80)
    check('and left into the top left quarter', active(p) == 'd5' and banner(p).startswith('Top left'), banner(p))
    p.keyboard.press('k'); p.wait_for_timeout(80)
    check('K jumps to the king in its own quarter', active(p) == 'e1' and 'e1' in shown(p))
    # Playing Black flips the quarters
    p = phone(browser, {'opponent': 'cpu', 'side': 'b', 'cpu': 'gentle'})
    pads = p.evaluate("[...document.querySelectorAll('#ovPad button')].map(b => b.getAttribute('aria-label').split(',').slice(0, 2).join(','))")
    check('playing Black, bottom left is e5 to h8', pads[2] == 'Bottom left, e5 to h8' and pads[1] == 'Top right, a1 to d4', pads)
    wait_banner(p, 'Computer:', 8000)
    check('the computer\'s first move says its quarter', 'quarter' in banner(p), banner(p))
    # Lessons work inside the overlay
    p = phone(browser)
    p.evaluate("TC.startLesson('rook')")
    p.wait_for_timeout(150)
    check('a lesson runs in the overlay, with its card below the board', p.is_visible('#lessonCard') and p.evaluate("document.getElementById('ovLayer').contains(document.getElementById('lessonCard'))") and len(shown(p)) == 16)
    # Full app and back
    p = phone(browser)
    p.click('#ovFull'); p.wait_for_timeout(100)
    check('Full app brings the whole page back', len(shown(p)) == 64 and p.is_visible('nav') and p.evaluate("!document.body.classList.contains('ov')"))
    check('and the page can be zoomed again', p.evaluate("getComputedStyle(document.body).touchAction") != 'none')
    tab(p, 'learn'); tab(p, 'play'); p.wait_for_timeout(100)
    check('the Play tab returns to the overlay', len(shown(p)) == 16)
    # Calibration
    p = phone(browser)
    p.click('#ovFull'); tab(p, 'options'); p.click('#bCalibrate'); p.wait_for_timeout(100)
    check('calibration shows a 64 mm frame with a millimetre ruler', p.is_visible('#ovCal') and p.locator('#calFrame .tick.x').count() == 65 and abs(rect(p, '#calFrame')[2] - 4 * 96.6) < 0.5)
    check('calibration has focus on its heading', active(p) == 'calH')
    ctl = p.locator('#calCtl button')
    ctl.nth(1).click(); ctl.nth(1).click(); ctl.nth(3).click(); ctl.nth(5).click()
    check('Bigger, Down and Right nudge the grid', abs(p.evaluate('TC.settings.ovSq') - 97.0) < 0.01 and p.evaluate('TC.settings.ovY') == 13 and p.evaluate('TC.settings.ovX') == 1, p.inner_text('#calStatus'))
    check('the frame follows the nudges', abs(rect(p, '#calFrame')[2] - 4 * 97.0) < 0.5)
    ctl.nth(7).click(); p.wait_for_timeout(80)
    check('Done saves and closes calibration', p.is_hidden('#ovCal') and active(p) == 'bCalibrate' and 'saved' in banner(p), banner(p))
    p.reload(); p.wait_for_timeout(200)
    check('the calibration is remembered on this device', abs(rect(p, '#sq-e1')[2] - 97.0) < 0.1, rect(p, '#sq-e1'))
    p.click('#ovFull'); tab(p, 'options'); p.click('#bCalibrate'); p.locator('#calCtl button').nth(6).click()
    check('Reset goes back to 96.6 px squares', p.evaluate('TC.settings.ovSq') == 96.6 and p.evaluate('TC.settings.ovX') == 0)
    p.keyboard.press('Escape')
    check('Escape closes calibration', p.is_hidden('#ovCal'))
    p = open_page(browser, 360, 740, settings={'overlay': True})
    p.click('#ovFull'); tab(p, 'options'); p.click('#bCalibrate')
    check('a screen too narrow for 16 mm squares is warned about', p.is_visible('#calWarn'), p.inner_text('#calWarn'))
    # Spanish
    p = phone(browser, {'lang': 'es'})
    pads = p.evaluate("[...document.querySelectorAll('#ovPad button')].map(b => b.getAttribute('aria-label'))")
    check('quarters are named in Spanish', pads[2] == 'Abajo a la izquierda, de a1 a d4', pads)
    p.tap('#ovPad button[data-q=e5]'); p.wait_for_timeout(100)
    check('switching quarters is said in Spanish', banner(p).startswith('Arriba a la derecha, de e5 a h8'), banner(p))
    p.tap('#ovPad button[data-q=e1]'); p.wait_for_timeout(500)
    double_tap(p, 'e2'); double_tap(p, 'e4')
    check('moves say their quarter in Spanish', 'En el cuadrante de abajo a la derecha.' in banner(p), banner(p))
    check('no page errors in overlay mode', not p.errors, p.errors)


def test_motion(browser):
    p = open_page(browser, settings={'opponent': 'human'})
    cmd(p, 'e4')
    check('a move slides the piece into place', p.evaluate("document.querySelector('#sq-e4 .pc').getAnimations().length") == 1)
    p.click('#sq-d2')
    check('a picked-up piece lifts (scaled)', 'matrix' in p.evaluate("getComputedStyle(document.querySelector('#sq-d2 .pc')).transform"))
    for name, kw in [('calm mode', {'settings': {'opponent': 'human', 'calm': True}}), ('reduced motion', {'settings': {'opponent': 'human'}, 'reduced_motion': 'reduce'})]:
        p = open_page(browser, **kw)
        cmd(p, 'e4')
        check(f'no sliding in {name}', p.evaluate("document.querySelector('#sq-e4 .pc').getAnimations().length") == 0)
        dur = p.evaluate("getComputedStyle(document.querySelector('.sq .pc')).transitionDuration")
        check(f'no transitions in {name}', dur in ('0s', '0ms'), dur)


def test_chess(browser):
    p = open_page(browser, settings={'opponent': 'human'})
    p.click('#sq-e2')
    dots = p.evaluate("[...document.querySelectorAll('.sq')].filter(c => /you can move here/.test(c.getAttribute('aria-label'))).map(c => c.dataset.sq).sort()")
    check('legal moves: pawn on e2 can go to e3 and e4 only', dots == ['e3', 'e4'], dots)
    p.keyboard.press('Escape')
    cmd(p, 'e2 e5')
    check('illegal move is refused and explained', 'cannot go to e5' in banner(p) and 'white pawn' in label(p, 'e2'))
    for m in ['f3', 'e5', 'g4', 'Qh4']:
        cmd(p, m)
    check('checkmate is detected and announced', 'Checkmate. Black wins.' in banner(p), banner(p))
    cmd(p, 'e4')
    check('no moves after checkmate', 'game is over' in banner(p).lower(), banner(p))
    cmd(p, 'undo')
    check('undo takes back the mating move', 'black queen' in label(p, 'd8') and 'Checkmate' not in banner(p))

    p = open_page(browser, settings={'opponent': 'human'})
    for m in ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O']:
        cmd(p, m)
    check('castling king side', 'white king' in label(p, 'g1') and 'white rook' in label(p, 'f1') and 'castles' in banner(p))
    for m in ['d6', 'd3', 'Bg4', 'Nc3', 'Qd7', 'Be3', 'O-O-O']:
        cmd(p, m)
    check('castling queen side', 'black king' in label(p, 'c8') and 'black rook' in label(p, 'd8'))

    p = open_page(browser, settings={'opponent': 'human'})
    for m in ['e4', 'a6', 'e5', 'd5', 'exd6']:
        cmd(p, m)
    check('en passant', 'empty' in label(p, 'd5') and 'white pawn' in label(p, 'd6') and 'en passant' in banner(p))

    p = open_page(browser, settings={'opponent': 'human'})
    for m in ['e4', 'd5', 'exd5', 'Qxd5', 'nc3', 'qe5+']:
        cmd(p, m)
    check('check is announced and marked on the king', p.get_attribute('#banner', 'data-level') == 'alert' and 'in check' in label(p, 'e1'))
    cmd(p, 'moves g8')
    check('legal moves of an off-turn piece', 'f6' in banner(p) and 'h6' in banner(p), banner(p))
    cmd(p, 'attacks e1')
    check('attackers are listed', 'black queen on e5' in banner(p), banner(p))

    p = open_page(browser, settings={'opponent': 'human'})
    for m in ['a4', 'b5', 'axb5', 'a6', 'bxa6', 'Bb7', 'axb7', 'Nc6']:
        cmd(p, m)
    p.click('#sq-b7')
    p.click('#sq-a8')
    check('promotion asks which piece, in the page', p.is_visible('#ask') and active(p) == 'ask')
    p.keyboard.press('Escape')
    p.wait_for_timeout(100)
    check('cancelling promotion leaves the pawn', 'white pawn' in label(p, 'b7'))
    cmd(p, 'b7 a8 n')
    check('typed promotion to a knight', 'white knight' in label(p, 'a8'))
    cmd(p, 'undo')
    p.click('#sq-b7')
    p.click('#sq-a8')
    p.click('#askOptions button[aria-label=Rook]')
    p.wait_for_timeout(100)
    check('promotion to a chosen piece', 'white rook' in label(p, 'a8'))

    for strength in ['gentle', 'think']:
        p = open_page(browser, settings={'cpu': strength})
        cmd(p, 'e4')
        p.wait_for_function("document.getElementById('banner').textContent.startsWith('Computer:')", timeout=8000)
        cmd(p, 'undo')
        check(f'{strength} computer replies, and undo takes back both moves', 'white pawn' in label(p, 'e2') and not p.errors, p.errors)

    p = open_page(browser)
    cmd(p, 'e4')
    open_more(p)
    p.click('#bNew')
    p.click('#askOptions button:nth-child(2)')
    p.wait_for_timeout(1000)
    check('new game cancels a pending computer move', 'New game' in banner(p) and 'white pawn' in label(p, 'e2'))
    p = open_page(browser, settings={'opponent': 'human'})
    cmd(p, 'e4')
    start_lesson(p, 0)
    p.click('#lcExit')
    tab(p, 'play')
    check('the game survives a lesson', 'white pawn' in label(p, 'e4'))
    p.reload()
    check('the game survives a reload', 'white pawn' in label(p, 'e4'))


# ---------------------------------------------------------------- tutorial

def test_tutorial(browser):
    # First visit: one question in the page, then the offer of the tour
    p = open_page(browser, onboarded=False)
    check('first visit asks how you want to play, in the page', p.is_visible('#view-welcome') and active(p) == 'welH' and p.locator('#welModes .mode-card').count() == 6 and not p.is_visible('nav.tabs'))
    names = p.evaluate("[...document.querySelectorAll('#welModes .mode-card .mode-title')].map(e => e.textContent)")
    check('the four ways to play come first', names[:4] == ['Listen', 'Feel', 'See', 'Calm'], names)
    ok = tab_to(p, lambda a: p.evaluate("document.activeElement.textContent").startswith('I use a screen reader'))
    p.keyboard.press('Enter')
    check('choosing by keyboard confirms it and moves focus there', ok and active(p) == 'welDoneH' and 'screen reader' in p.inner_text('#welDoneH') and p.get_attribute('#bSpeech', 'aria-pressed') == 'false')
    ok = tab_to(p, 'welTour'); p.keyboard.press('Enter')
    check('the tour starts from the first-visit screen', ok and p.is_visible('#lessonCard') and 'How to use' in p.inner_text('#lcEyebrow') and p.is_visible('nav.tabs'))
    check('focus starts on the tutorial text', active(p) == 'lcText')
    check('tutorial has a speech help section', p.is_visible('#lcHelp'))
    on_board = lambda a: a and re.fullmatch(r'[a-h][1-8]', a or '')
    ok = tab_to(p, 'lcNext'); p.keyboard.press('Enter')
    check('tutorial 1: Next by keyboard', ok and 'step 2 of 10' in p.inner_text('#lcEyebrow'))

    # Every step, keyboard only
    ok = tab_to(p, on_board)
    p.keyboard.press('ArrowUp'); p.keyboard.press('ArrowUp'); p.wait_for_timeout(100)
    check('tutorial 2: arrow keys to e4 are confirmed', ok and p.is_visible('#lcNext') and 'Correct, that is e4' in banner(p), banner(p))
    check('tutorial keeps focus on the board after a step', active(p) == 'e4')
    p.keyboard.press('n')
    ok = tab_to(p, on_board)
    for k in ['Enter', 'ArrowUp', 'ArrowUp', 'Enter']:
        p.keyboard.press(k)
    check('tutorial 3: pick up and drop is confirmed', ok and p.is_visible('#lcNext') and 'from e2 to e4' in banner(p) and 'Correct' in banner(p), banner(p))
    p.keyboard.press('n')
    p.evaluate("document.getElementById('sq-g1').focus()")
    for k in ['Enter', 'ArrowUp', 'ArrowUp', 'ArrowLeft', 'Enter']:
        p.keyboard.press(k)
    check('tutorial 4: a board move is not accepted for the typing step', not p.is_visible('#lcNext') and 'typing' in banner(p) and 'white knight' in label(p, 'g1'), banner(p))
    ok = tab_to(p, 'cmdInput')
    p.keyboard.type('Nf3'); p.keyboard.press('Enter')
    check('tutorial 4: typing a move is confirmed', ok and p.is_visible('#lcNext') and 'Correct' in banner(p), banner(p))
    p.keyboard.type('next'); p.keyboard.press('Enter')
    tab_to(p, on_board); p.keyboard.press('b'); p.wait_for_timeout(100)
    live = p.inner_text('#sr-polite')
    check('tutorial 5: B reads the board, confirmed in the same message', 'White: king e1' in live and 'Correct' in live, live)
    p.keyboard.press('n')
    tab_to(p, on_board); p.keyboard.press('l')
    check('tutorial 6: L reads the last move', 'Last move: Black knight from b8 to c6' in p.evaluate("document.getElementById('log').textContent") and 'Correct' in banner(p), banner(p))
    p.keyboard.press('n')
    tab_to(p, on_board); p.keyboard.press('m')
    check('tutorial 7: M lists legal moves', 'can go to' in p.evaluate("document.getElementById('log').textContent") and 'Correct' in banner(p), banner(p))
    p.keyboard.press('n')
    tab_to(p, on_board); p.keyboard.press('p')
    check('tutorial 8: P repeats the last message', 'Correct' in banner(p) and p.is_visible('#lcNext'), banner(p))
    p.keyboard.press('n')
    ok = tab_to(p, 'ts-speech'); p.keyboard.press('Space')
    check('tutorial 9: app speech can be turned on from the tutorial', ok and p.get_attribute('#bSpeech', 'aria-pressed') == 'true')
    ok = tab_to(p, 'ts-textSize'); p.keyboard.press('l')  # type-ahead picks "Large" without opening the list
    check('tutorial 9: text size by keyboard, confirmed', ok and p.evaluate("document.documentElement.dataset.text") == 'large' and 'Text size is now Large' in banner(p), banner(p))
    ok = tab_to(p, 'ts-contrast'); p.keyboard.press('Space')
    check('tutorial 9: high contrast by keyboard, confirmed', ok and p.evaluate("document.body.classList.contains('contrast')") and 'High contrast is on' in banner(p))
    ok = tab_to(p, 'ts-rate'); p.keyboard.press('ArrowRight')
    check('tutorial 9: voice speed by keyboard', ok and p.evaluate("JSON.parse(localStorage.getItem('tpc-settings')).rate") == 1.1)
    check('tutorial 9: speech help is there', 'speech does not work' in p.inner_text('#lcHelp'))
    tab_to(p, 'lcNext'); p.keyboard.press('Enter')
    check('tutorial 10: last step', 'step 10 of 10' in p.inner_text('#lcEyebrow') and p.inner_text('#lcNext') == 'Finish tutorial')
    tab_to(p, 'lcNext'); p.keyboard.press('Enter')
    check('tutorial finishes back on the game', not p.is_visible('#lessonCard') and p.is_visible('#view-play') and 'Tutorial finished' in banner(p))
    check('tutorial done is remembered', p.evaluate("JSON.parse(localStorage.getItem('tpc-settings')).onboarded") is True)
    check('tutorial run raised no errors', not p.errors, p.errors)

    p = open_page(browser)
    p.click('#bTour')
    ok = tab_to(p, 'lcExit')
    p.keyboard.press('Enter')
    check('tutorial can be skipped by keyboard at any step', ok and not p.is_visible('#lessonCard') and p.is_visible('#view-play'))
    p = open_page(browser, onboarded=False)
    ok = tab_to(p, 'welSkip'); p.keyboard.press('Enter')
    check('the first-visit screen can be skipped, landing on the board', ok and p.is_visible('#view-play') and re.fullmatch(r'[a-h][1-8]', active(p) or ''))
    p.reload()
    check('the first-visit screen is not shown again', not p.is_visible('#view-welcome') and not p.is_visible('#lessonCard'))
    p.click('#bTour')
    check('How to use reopens it', p.is_visible('#lessonCard') and 'step 1 of' in p.inner_text('#lcEyebrow'))
    p.click('#lcExit')
    check('closing it returns focus to How to use', active(p) == 'bTour')
    cmd(p, 'tutorial')
    cmd(p, 'skip')
    check('typed tutorial and skip work', not p.is_visible('#lessonCard'))
    p = open_page(browser, settings={'opponent': 'human'})
    cmd(p, 'e4')
    p.click('#bTour'); p.click('#lcExit')
    check('the game survives the tutorial', 'white pawn' in label(p, 'e4'))


# ---------------------------------------------------------------- speech and announcements

def test_speech(browser):
    # A game is waiting for the computer and sound and voice were on: nothing may play until the person acts.
    game = '1. e4'
    p = open_page(browser, settings={'sound': True}, game=game, session='1')
    p.wait_for_timeout(1500)
    check('computer moved on load', 'Computer' in banner(p) or 'Black' in p.evaluate("document.getElementById('log').textContent"))
    check('no speech before the person acts', p.evaluate('window.__spoken.length') == 0, p.evaluate('window.__spoken'))
    check('no sound before the person acts', p.evaluate('window.__audio') == 0)
    p.click('#sq-e2'); p.wait_for_timeout(120)
    check('speech starts after the person acts', p.evaluate('window.__spoken.length') > 0)

    p = open_page(browser)
    check('app voice starts off', p.get_attribute('#bSpeech', 'aria-pressed') == 'false')
    p.click('#bSpeech'); p.wait_for_timeout(120)
    check('voice on', p.get_attribute('#bSpeech', 'aria-pressed') == 'true' and p.evaluate('window.__spoken.at(-1).text').startswith('App speech is on'))
    p.reload()
    check('voice stays on when the same tab reloads', p.get_attribute('#bSpeech', 'aria-pressed') == 'true')
    p2 = p.context.new_page()
    p2.add_init_script(STUBS)
    p2.goto(URL)
    check('voice is off again in a new visit', p2.get_attribute('#bSpeech', 'aria-pressed') == 'false')
    check('the voice choice is not saved for next time', 'speech' not in p.evaluate("JSON.parse(localStorage.getItem('tpc-settings'))"))

    p = open_page(browser, settings={'voice': 'test-b', 'volume': 0.5, 'rate': 1.3}, session='1')
    p.click('#sq-e2'); p.wait_for_timeout(120)
    cmd(p, 'board'); p.wait_for_timeout(120)
    u = p.evaluate('window.__spoken.at(-1)')
    check('chosen voice, volume and speed are used', u['voice'] == 'test-b' and u['volume'] == 0.5 and u['rate'] == 1.3, u)
    n = p.evaluate('window.__spoken.length')
    cmd(p, 'repeat'); p.wait_for_timeout(120)
    check('repeat says the last message again', p.evaluate('window.__spoken.length') == n + 1 and p.evaluate('window.__spoken.at(-1).text').startswith('White: king e1'))
    c = p.evaluate('window.__cancels'); n = p.evaluate('window.__spoken.length')
    cmd(p, 'stop')
    check('stop cancels speech and says nothing new', p.evaluate('window.__cancels') > c and p.evaluate('window.__spoken.length') == n)
    p.click('#sq-d2'); p.wait_for_timeout(120); p.keyboard.press('Escape'); p.wait_for_timeout(120); p.keyboard.press('p'); p.wait_for_timeout(120)
    check('P key repeats', p.evaluate('window.__spoken.at(-1).text') == 'Piece put back.', p.evaluate('window.__spoken.at(-1).text'))
    p.keyboard.press('x')
    check('X key stops', 'stopped' in banner(p))
    p.click('#bRepeat'); p.wait_for_timeout(120)
    check('Repeat button repeats', p.evaluate('window.__spoken.at(-1).text') == 'Piece put back.')
    check('Stop voice button shows while the voice is on', p.is_visible('#bStop'))
    tab(p, 'options')
    voices = p.evaluate("[...document.querySelectorAll('#opt-voice option')].map(o => o.textContent)")
    check('voice list comes from the device', voices == ['Device default', 'Test Voice A (en-US)', 'Test Voice B (en-GB)'], voices)

    p = open_page(browser)
    p.click('#sq-e2')
    n = p.evaluate('window.__spoken.length')
    cmd(p, 'board')
    p.wait_for_timeout(120)
    check('with the voice off, the screen reader still gets everything', p.evaluate('window.__spoken.length') == n and 'White: king e1' in p.inner_text('#sr-polite'))
    check('there is one live region and it is polite', p.evaluate("[...document.querySelectorAll('[aria-live]')].map(e => e.getAttribute('aria-live'))") == ['polite'])
    cmd(p, 'e4'); p.wait_for_timeout(1200)
    open_more(p); p.click('#bNew')
    check('no alert, confirm or prompt dialogs are used', p.evaluate('window.__dialogs') == [] and not re.search(r'\b(alert|confirm|prompt)\(', open(os.path.join(ROOT, 'js/app.js')).read()))
    check('no mailto links', 'mailto:' not in open(os.path.join(ROOT, 'index.html')).read())
    check('no dialog element or modal is used', p.evaluate("document.querySelectorAll('dialog,[aria-modal]').length") == 0 and p.is_visible('#ask'))

    # Never the same thing twice: count what reaches the live region for one action
    p = open_page(browser)
    p.evaluate("window.__live = []; new MutationObserver(() => { const t = document.getElementById('sr-polite').textContent; if (t) window.__live.push(t); }).observe(document.getElementById('sr-polite'), { childList: true, characterData: true, subtree: true })")
    cmd(p, 'board'); p.wait_for_timeout(150)
    check('one action, one announcement', p.evaluate('window.__live.length') == 1, p.evaluate('window.__live'))
    p.evaluate('window.__live = []')
    start_lesson(p, 1); p.wait_for_timeout(150)
    check('a lesson step is read by focus, not also by the live region', p.evaluate('window.__live.length') == 0 and active(p) == 'lcText', p.evaluate('window.__live'))
    cmd(p, 'a1 a7'); p.wait_for_timeout(150)
    check('a right answer is read once', p.evaluate('window.__live.length') == 0 and active(p) == 'lcFeedback', p.evaluate('window.__live'))
    p.evaluate('window.__live = []')
    p.evaluate("document.getElementById('sq-a7').focus()")
    for k in ['ArrowDown', 'ArrowDown', 'ArrowDown']:
        p.keyboard.press(k)
    p.wait_for_timeout(150)
    check('moving around the board adds nothing to the live region (the screen reader reads the square)', p.evaluate('window.__live.length') == 0, p.evaluate('window.__live'))
    p = open_page(browser)
    p.click('#bTour')
    p.evaluate("window.__live = []; new MutationObserver(() => { const t = document.getElementById('sr-polite').textContent; if (t) window.__live.push(t); }).observe(document.getElementById('sr-polite'), { childList: true, characterData: true, subtree: true })")
    for _ in range(4):
        p.click('#lcNext') if p.is_visible('#lcNext') else None
        cmd(p, ['', 'e4', 'e2 e4', 'Nf3'][_]) if _ else None
    cmd(p, 'next')
    p.evaluate("window.__live = []")
    p.evaluate("document.getElementById('sq-f1').focus()")
    p.keyboard.press('b')
    p.wait_for_timeout(150)
    live = p.evaluate('window.__live')
    check('tutorial confirmation is part of the same announcement', len(live) == 1 and 'White: king e1' in live[0] and 'Correct' in live[0], live)


# ---------------------------------------------------------------- keyboard, focus, structure

FOCUS_DESC = """() => { const a = document.activeElement; if (!a || a === document.body) return null;
  const cs = getComputedStyle(a);
  const visible = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2) || (cs.boxShadow && cs.boxShadow !== 'none')
    || (a.matches('input[type=radio],input[type=checkbox]') && getComputedStyle(a.nextElementSibling).outlineStyle !== 'none');
  const name = a.getAttribute('aria-label') || (a.labels && a.labels[0] && a.labels[0].textContent.trim()) || a.textContent.trim().slice(0, 40) || a.id;
  return { id: a.id || a.dataset.sq || '', tag: a.tagName.toLowerCase(), role: a.getAttribute('role') || '', name: name.replace(/\\s+/g, ' '), visible }; }"""


def walk(p, limit=90):
    seen = []
    for _ in range(limit):
        p.keyboard.press('Tab')
        d = p.evaluate(FOCUS_DESC)
        if d is None:
            continue
        if seen and d['id'] and d['id'] == seen[0]['id'] and d['name'] == seen[0]['name']:
            return seen, True
        seen.append(d)
    return seen, False


def test_keyboard(browser):
    orders = {}
    for view in ['play', 'learn', 'options']:
        p = open_page(browser, 1280, 900)
        if view != 'play':
            tab(p, view)
        from_top(p)
        order, cycled = walk(p, 160)
        orders[view] = order
        invisible = [o for o in order if not o['visible']]
        check(f'{view}: Tab goes all the way round with no trap', cycled, len(order))
        check(f'{view}: every focused control shows a focus indicator', not invisible, invisible[:5])
        check(f'{view}: skip links come first', order[0]['name'] == 'Skip to main content' and order[1]['name'] == 'Skip to the chessboard', order[:2])
        board_stops = [o for o in order if o['role'] == 'gridcell']
        check(f'{view}: the board is a single Tab stop', len(board_stops) == (1 if view == 'play' else 0), len(board_stops))
    report['focus'] = orders

    # WCAG 2.4.11: the sticky message bar and the bottom tabs never hide the focused control.
    for view in ['play', 'learn', 'options', 'tutorial']:
        p = open_page(browser, 390, 844)
        if view == 'tutorial':
            p.click('#bTour')
        elif view != 'play':
            tab(p, view)
        from_top(p)
        hidden = []
        for _ in range(70):
            p.keyboard.press('Tab')
            r = p.evaluate("""() => { const a = document.activeElement; if (!a || a === document.body || a.closest('.skips')) return null;
              const b = a.getBoundingClientRect(), top = Math.max(b.top, 0) + 4, bot = Math.min(b.bottom, innerHeight) - 4;
              const pts = [0, .25, .5, .75, 1].map(f => [b.left + Math.min(b.width / 2, 24), top + (bot - top) * f]);
              const seen = pts.some(([x, y]) => { const e = document.elementFromPoint(x, y); return e && (a === e || a.contains(e) || e.contains(a)); });
              return seen ? null : (a.id || a.dataset.sq || a.textContent.trim().slice(0, 25)); }""")
            if r:
                hidden.append(r)
        check(f'phone / {view}: focused controls are never hidden by the message bar or tabs', not hidden, hidden[:6])

    p = open_page(browser, 1280, 900)
    p.keyboard.press('Tab'); p.keyboard.press('Enter')
    check('skip to main content works', active(p) == 'main')
    from_top(p)
    p.keyboard.press('Tab'); p.keyboard.press('Tab'); p.keyboard.press('Enter')
    check('skip to the board works', re.fullmatch(r'[a-h][1-8]', active(p) or ''))
    p.keyboard.press('Escape'); p.keyboard.press('ArrowUp')
    check('arrow keys move focus on the board', active(p) == 'e3')
    p.keyboard.press('Home')
    check('Home jumps along the rank', active(p) == 'a3')
    p.keyboard.press('ArrowLeft')
    check('edge of the board is announced', 'Edge' in banner(p))
    n = p.evaluate("document.getElementById('log').children.length")
    p.keyboard.press('Control+l'); p.keyboard.press('Meta+b')
    check('browser shortcuts are left alone', p.evaluate("document.getElementById('log').children.length") == n)
    for key in ['ArrowDown', 'Enter', 'ArrowUp', 'Enter']:
        p.keyboard.press(key)
    check('keyboard plays a move', 'white pawn' in label(p, 'a3'))
    p.wait_for_timeout(900)
    p.keyboard.press('Shift+Tab')
    check('Shift+Tab leaves the board backwards', not re.fullmatch(r'[a-h][1-8]', active(p) or ''))
    for k in ['b', 'l', 'm', 'a', 'r', 'f', 's']:
        p.evaluate("document.getElementById('sq-e2').focus()")
        before = p.evaluate("document.getElementById('log').children.length")
        p.keyboard.press(k)
        if p.evaluate("document.getElementById('log').children.length") <= before:
            check(f'shortcut {k} works', False)
    # Keyboard-only: More options, history, confirmation dialog
    ok = tab_to(p, 'bMore')
    p.keyboard.press('Enter')
    check('More options opens by keyboard, with focus in the tray', ok and p.is_visible('#moreOpts') and active(p) == 'moreOpts' and p.get_attribute('#bMore', 'aria-expanded') == 'true')
    p.keyboard.press('Escape')
    check('Escape closes More and returns focus to it', not p.is_visible('#moreOpts') and active(p) == 'bMore')
    p.keyboard.press('Enter')
    tab_to(p, 'bNew'); p.keyboard.press('Enter')
    check('confirmation appears in the page with focus on it', p.is_visible('#ask') and active(p) == 'ask')
    p.keyboard.press('Tab')
    check('Tab moves to its first button', active(p) == 'askOptions' or p.evaluate("document.getElementById('askOptions').contains(document.activeElement)"))
    p.keyboard.press('Escape'); p.wait_for_timeout(100)
    check('Escape closes it and returns focus', not p.is_visible('#ask') and active(p) == 'bNew' and 'white pawn' in label(p, 'a3'))
    tab_to(p, 'bNew'); p.keyboard.press('Enter')
    for _ in range(4):
        p.keyboard.press('Tab')
    check('the confirmation never traps focus', not p.evaluate("document.getElementById('ask').contains(document.activeElement)"))
    p.evaluate("document.getElementById('askOptions').firstChild.focus()"); p.keyboard.press('Enter')
    tab_to(p, lambda a: a in ('oppCpu', 'oppHuman'))
    p.keyboard.press('ArrowRight'); p.wait_for_timeout(100)
    check('changing opponent mid-game asks first', p.is_visible('#ask'))
    p.keyboard.press('Escape'); p.wait_for_timeout(100)
    check('declining keeps the opponent', p.is_checked('#oppCpu'))
    ok = tab_to(p, lambda a: p.evaluate("document.activeElement.parentElement.id") == 'capBox')
    p.keyboard.press('Enter')
    ok2 = tab_to(p, 'log', 5)
    check('captions open and are reachable by keyboard', ok and ok2)
    ok = tab_to(p, lambda a: p.evaluate("document.activeElement.dataset.view") == 'options')
    p.keyboard.press('Enter')
    check('tabs work by keyboard and move focus to the heading', ok and active(p) == 'optH')
    ok = tab_to(p, 'opt-contrast'); p.keyboard.press('Space')
    check('settings work by keyboard', ok and p.evaluate("document.body.classList.contains('contrast')"))
    ok = tab_to(p, lambda a: p.evaluate("document.activeElement.textContent").startswith('See'))
    p.keyboard.press('Enter')
    check('quick setups work by keyboard', ok and p.evaluate("document.documentElement.dataset.text") == 'large')
    check('keyboard run raised no errors', not p.errors, p.errors)


def test_structure(browser):
    p = open_page(browser, 1280, 900)
    snaps = {}
    for view in ['play', 'learn', 'options']:
        tab(p, view)
        snaps[view] = p.locator('body').aria_snapshot()
    start_lesson(p, 1)
    snaps['lesson'] = p.locator('body').aria_snapshot()
    report['aria'] = snaps
    s = snaps['play']
    check('landmarks: banner, main and navigation', all(x in s for x in ['- banner:', '- main:', '- navigation "Sections":']), s[:300])
    check('one h1, then h2 for each view', p.evaluate("document.querySelectorAll('h1').length") == 1 and 'heading "Play" [level=2]' in s and 'heading "Learn" [level=2]' in snaps['learn'] and 'heading "Access settings" [level=2]' in snaps['options'])
    heads = p.evaluate("""() => { const bad = []; let prev = 1;
      for (const h of document.querySelectorAll('h1,h2,h3,h4')) { if (h.closest('[hidden]')) continue; const l = +h.tagName[1]; if (l > prev + 1) bad.push(h.textContent); prev = l; } return bad; }""")
    check('headings do not skip levels', not heads, heads)
    check('board is a grid of rows and cells', 'grid "Chessboard' in s and '- gridcell "a8, black rook"' in s and '- gridcell "e2, white pawn"' in s)
    check('square names and contents', 'gridcell "g1, white knight"' in s)
    hs = p.locator('header.top').aria_snapshot()
    check('toggle buttons expose their state', 'button "Speech"' in hs and '[pressed]' not in hs, hs)
    p.click('#bSpeech')
    check('pressed state updates, and the name stays the same', 'button "Speech" [pressed]' in p.locator('header.top').aria_snapshot(), p.locator('header.top').aria_snapshot())
    check('message bar is a labelled region', '- region "Messages"' in p.locator('body').aria_snapshot())
    bar = p.locator('.banner-bar').aria_snapshot()
    check('message bar text is exposed to assistive tech, so braille users can re-read it', p.get_attribute('#banner', 'aria-hidden') is None and banner(p)[:20] in bar, bar)
    check('board sits in an application region, so JAWS and NVDA switch to forms mode', 'application "Chessboard"' in s and s.index('application "Chessboard"') < s.index('grid "Chessboard'), s[:300])
    content = p.evaluate("""() => [...document.body.querySelectorAll('*')].filter(e => e.children.length === 0 && e.textContent.trim() && !e.closest('header,main,nav,section[aria-label],[aria-hidden=true],.sr,script,style,.skip')).map(e => e.textContent.trim().slice(0,30))""")
    check('all visible content is inside a landmark', not content, content[:5])


# ---------------------------------------------------------------- zoom, reflow, spacing, targets

SPACING = "*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}"
CLIPPED = """() => [...document.querySelectorAll('body *')].filter(e => { if (e.closest('[hidden],.sr,.board,.lc-intro:not(.open),details:not([open]) > :not(summary)')) return false;
  const cs = getComputedStyle(e); if (!['hidden','clip'].includes(cs.overflowX) && !['hidden','clip'].includes(cs.overflowY)) return false;
  if (!e.textContent.trim() || e.getClientRects().length === 0) return false;
  return e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2; }).map(e => e.id || e.className || e.tagName)"""
TARGETS = """() => [...document.querySelectorAll('button,a[href],input,select,summary,[role=gridcell],[tabindex="0"]')].filter(e => {
  if (e.closest('[hidden],details:not([open]) > :not(summary)') || e.classList.contains('skip')) return false;
  const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false;
  if (e.matches('ol.log,.table-scroll')) return false;
  return r.width < 43.5 || r.height < 43.5; }).map(e => `${e.id || e.dataset.sq || e.tagName} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`)"""


def overflow(p):
    return p.evaluate("document.documentElement.scrollWidth > innerWidth + 1")


def test_zoom(browser):
    rows = []
    # 200% and 400% zoom on a 1280x1024 screen lay out like a 640x512 and a 320x256 window.
    sizes = [('200% zoom (1280x1024)', 640, 512), ('400% zoom (1280x1024)', 320, 256), ('400 px wide phone', 400, 800),
             ('360 px phone', 360, 760), ('390 px phone', 390, 844), ('laptop', 1280, 720), ('short laptop', 1024, 600),
             ('tablet', 820, 1180), ('phone on its side', 844, 390)]
    for name, w, h in sizes:
        for view in ['play', 'learn', 'options', 'lesson', 'tutorial', 'welcome']:
            p = open_page(browser, w, h, onboarded=view != 'welcome')
            if view == 'lesson':
                start_lesson(p, 7)
            elif view == 'tutorial':
                p.click('#bTour')
            elif view not in ('play', 'welcome'):
                tab(p, view)
            sideways = overflow(p)
            p.add_style_tag(content=SPACING)
            p.wait_for_timeout(50)
            spaced = overflow(p)
            clipped = p.evaluate(CLIPPED)
            small = p.evaluate(TARGETS)
            sq = p.locator('#sq-a1').bounding_box()
            board_scrolls = p.evaluate("(() => { const s = document.querySelector('.board-scroll'); return s.scrollWidth > s.clientWidth + 1; })()")
            rows.append((name, view, sideways, spaced, clipped, small, round(sq['width']) if sq else None, board_scrolls))
            check(f'{name} / {view}: no sideways page scroll', not sideways)
            check(f'{name} / {view}: text spacing override does not break layout', not spaced and not clipped, clipped)
            check(f'{name} / {view}: every target at least 44x44', not small, small)
    report['zoom'] = rows
    for size in ['large', 'xlarge']:
        for view in ['play', 'options']:
            p = open_page(browser, 360, 740, settings={'textSize': size})
            if view != 'play':
                tab(p, view)
            check(f'{size} text / {view}: no sideways scroll', not overflow(p))
    p = open_page(browser, 1280, 720)
    start_lesson(p, 1)
    b = p.locator('#board').bounding_box(); g = p.locator('#lcGoal').bounding_box()
    check('laptop: lesson goal and whole board on screen together', b['y'] + b['height'] <= 720 and g['y'] + g['height'] <= 720)


# ---------------------------------------------------------------- contrast

CONTRAST = r"""(pairs) => {
  const st = getComputedStyle(document.body);
  const val = v => v.startsWith('#') ? v : st.getPropertyValue(v).trim();
  const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
  const lum = c => { const [r, g, b] = hex(c).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  return pairs.map(([what, f, b, min]) => ({ what, fg: val(f), bg: val(b), min, ratio: Math.round(ratio(val(f), val(b)) * 100) / 100 }));
}"""
PAIRS = [
    ('Body text on page', '--fg', '--bg', 4.5), ('Body text on cards', '--fg', '--surface', 4.5),
    ('Secondary text on page', '--muted', '--bg', 4.5), ('Secondary text on cards', '--muted', '--surface', 4.5),
    ('Primary button text', '--accent-fg', '--accent', 4.5), ('Alert banner text', '--alert-fg', '--alert-bg', 4.5),
    ('Success banner text', '--ok-fg', '--ok-bg', 4.5), ('Correct feedback text', '--ok', '--surface', 4.5),
    ('Error banner border', '--warn', '--surface', 3), ('Square name on light square', '--sq-light-fg', '--sq-light', 4.5),
    ('Square name on dark square', '--sq-dark-fg', '--sq-dark', 4.5), ('Rank and file labels', '--frame-fg', '--frame', 4.5),
    ('Button and input borders on cards', '--line', '--surface', 3), ('Input border on page', '--line', '--bg', 3),
    ('Selected and primary controls on cards', '--accent', '--surface', 3), ('Focus outline on page', '--fg', '--bg', 3),
    ('Focus outline on cards', '--fg', '--surface', 3), ('Black edge of white pieces on light square', '#000000', '--sq-light', 3),
    ('White edge of black pieces on dark square', '#FFFFFF', '--sq-dark', 3), ('Light square against dark square', '--sq-light', '--sq-dark', 3),
    ('Move dot ring on dark square', '#FFFFFF', '--sq-dark', 3), ('Move dot ring on light square', '#000000', '--sq-light', 3),
    ('Board edge (outline) against page', '--line', '--bg', 3),
    ('Lesson goal text on its tint', '--fg', '--accent-soft', 4.5), ('Correct feedback text on its tint', '--fg', '--ok-soft', 4.5),
    ('Correct feedback border', '--ok', '--ok-soft', 3), ('Error message text on its tint', '--fg', '--warn-soft', 4.5),
    ('Error border on its tint', '--warn', '--warn-soft', 3), ('Text links', '--accent', '--surface', 4.5),
    ('Secondary text on tinted rows', '--muted', '--surface-2', 4.5), ('Selected tab text', '--accent-fg', '--accent', 4.5),
]
THEMES = [('Light', {}, 'light'), ('Dark', {}, 'dark'), ('High contrast (light)', {'contrast': True}, 'light'),
          ('High contrast (dark)', {'contrast': True}, 'dark'), ('Calm (light)', {'calm': True}, 'light'), ('Calm (dark)', {'calm': True}, 'dark')]


def test_contrast(browser):
    tables = {}
    for name, s, scheme in THEMES:
        p = open_page(browser, 1280, 900, settings=s, color_scheme=scheme)
        rows = p.evaluate(CONTRAST, [list(x) for x in PAIRS])
        tables[name] = rows
        bad = [r for r in rows if r['ratio'] < r['min']]
        check(f'contrast {name}: every pair passes', not bad, bad)
    report['contrast'] = tables


# ---------------------------------------------------------------- axe

STATES = {
    'Play': lambda p: None,
    'Play, piece picked up': lambda p: p.click('#sq-g1'),
    'Play, game options open': lambda p: open_more(p),
    'Play, game over': lambda p: [cmd(p, m) for m in ['f3', 'e5', 'g4', 'Qh4']] if p.evaluate("JSON.parse(localStorage.getItem('tpc-settings')).opponent") == 'human' else (p.evaluate("localStorage.setItem('tpc-settings', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('tpc-settings')), {opponent: 'human'})))"), p.reload(), [cmd(p, m) for m in ['f3', 'e5', 'g4', 'Qh4']]),
    'Play, moves and legend open': lambda p: ([cmd(p, m) for m in ['e4', 'e5']], p.click('#movesBox > summary'), p.click('#legendBox > summary')),
    'Play, check': lambda p: [cmd(p, m) for m in ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qe5+']],
    'Confirmation': lambda p: (cmd(p, 'e4'), p.wait_for_timeout(900), open_more(p), p.click('#bNew')),
    'Promotion choice': lambda p: ([cmd(p, m) for m in ['a4', 'b5', 'axb5', 'a6', 'bxa6', 'Bb7', 'axb7', 'Nc6']], p.click('#sq-b7'), p.click('#sq-a8')),
    'Lesson, find a square': lambda p: start_lesson(p, 0),
    'Lesson, wrong move': lambda p: (start_lesson(p, 1), cmd(p, 'a1 a3')),
    'Lesson, correct': lambda p: (start_lesson(p, 1), cmd(p, 'a1 a7')),
    'Lesson, question': lambda p: (start_lesson(p, 7), p.click('#lcChoices button:nth-child(2)')),
    'Lesson complete': lambda p: (start_lesson(p, 4), cmd(p, 'b1 a3'), p.click('#lcNext'), cmd(p, 'e4 f6'), p.click('#lcNext')),
    'Tutorial, first step': lambda p: p.click('#bTour'),
    'First visit': lambda p: p.evaluate("localStorage.setItem('tpc-settings', '{}')") or p.reload(),
    'First visit, chosen': lambda p: (p.evaluate("localStorage.setItem('tpc-settings', '{}')"), p.reload(), p.click('#welModes .mode-card >> nth=0')),
    'Tutorial, settings and speech help': lambda p: (p.click('#bTour'), jump_to_step(p, 8), p.click('#lcHelp summary')),
    'Learn': lambda p: tab(p, 'learn'),
    'Access': lambda p: (tab(p, 'options'), p.click('#speechHelp summary')),
    'Puzzle, hint shown': lambda p: (p.evaluate("TC.startPuzzles('pz-mate')"), p.keyboard.press('Tab'), p.locator('#sq-a1').focus(), p.keyboard.press('h')),
    'Play, real board': lambda p: (open_more(p), p.check('#paToggle'), p.click('#paCheck')),
    'Learn, class joined, progress code': lambda p: (p.goto(URL + '#join=' + p.evaluate("TC.codes.makeAssign(['rook', 'pz-mate'], 3)")), p.wait_for_timeout(200), p.click('#bMyCode')),
    'Learn, sheets open': lambda p: (tab(p, 'learn'), p.click('#sheetsBox > summary')),
    'Teacher mode, code and roster': lambda p: (p.goto(URL + '#teach'), p.wait_for_timeout(150), p.check('#tp-rook'), p.click('#tMake'),
        p.fill('#tName', 'Sam'), p.fill('#tStudentCode', p.evaluate("TC.codes.makeProgress(TC.codes.readAssign(document.getElementById('tCode').textContent))")), p.press('#tStudentCode', 'Enter'),
        p.fill('#tName', ''), p.press('#tName', 'Enter')),
    'Overlay': lambda p: overlay_on(p),
    'Overlay, piece held, move offered': lambda p: (overlay_on(p), p.click('#sq-e2'), p.evaluate("(() => { const m = TC.S.game.move('e4'); TC.S.selected = null; const r = TC.S.game.move('a5'); TC.S.last = r; TC.announce(TC.describeMove(r) + TC.OV.moveNote(r)); TC.render(); TC.S.selected = 'g1'; TC.render(); })()")),
    'Overlay calibration': lambda p: (p.click('nav button[data-view=options]'), p.click('#bCalibrate')),
    'Spanish, Play': lambda p: spanish(p),
    'Spanish, Learn': lambda p: (spanish(p), tab(p, 'learn')),
    'Spanish, Access': lambda p: (spanish(p), tab(p, 'options')),
    'Spanish, teacher mode': lambda p: (spanish(p), p.goto(URL + '#teach'), p.wait_for_timeout(150)),
}


def overlay_on(p):
    p.evaluate("localStorage.setItem('tpc-settings', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('tpc-settings')), {overlay: true, opponent: 'human'})))")
    p.reload()
    p.wait_for_timeout(150)


def spanish(p):
    p.evaluate("localStorage.setItem('tpc-settings', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('tpc-settings')), {lang: 'es'})))")
    p.reload()
    p.wait_for_timeout(150)


def jump_to_step(p, n):
    # Walk the tutorial with its own actions until step n (0-based).
    acts = [lambda: None, lambda: p.click('#sq-e4'), lambda: (p.click('#sq-e2'), p.click('#sq-e4')),
            lambda: cmd(p, 'Nf3'), lambda: cmd(p, 'board'), lambda: cmd(p, 'last'), lambda: cmd(p, 'moves f1'), lambda: cmd(p, 'again')]
    for i in range(n):
        acts[i]()
        p.click('#lcNext')


def test_axe(browser):
    found = {}
    for theme, s, scheme in THEMES:
        for state, setup in STATES.items():
            p = open_page(browser, 1280, 900, settings=s, color_scheme=scheme)
            setup(p)
            p.wait_for_timeout(80)
            p.add_script_tag(path=AXE)
            vs = p.evaluate("""axe.run(document, {runOnly: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']})
              .then(r => r.violations.map(v => ({id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 3).map(n => n.target.join(' '))})))""")
            found[f'{theme} / {state}'] = vs
            check(f'axe {theme} / {state}', not vs, vs)
    # Phone width as well, in the default theme
    for state in ['Play', 'Tutorial, first step', 'Access', 'First visit', 'Learn', 'Teacher mode, code and roster', 'Play, real board', 'Spanish, Learn', 'Overlay', 'Overlay calibration']:
        p = open_page(browser, 390, 844)
        STATES[state](p)
        p.add_script_tag(path=AXE)
        vs = p.evaluate("axe.run(document, {runOnly: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}).then(r => r.violations.map(v => ({id: v.id, nodes: v.nodes.slice(0,3).map(n => n.target.join(' '))})))")
        found[f'Phone / {state}'] = vs
        check(f'axe phone / {state}', not vs, vs)
    report['axe'] = found


# ---------------------------------------------------------------- offline

def test_offline(browser):
    p = open_page(browser, block_sw=False)
    p.wait_for_function("navigator.serviceWorker.controller !== null", timeout=8000)
    p.wait_for_timeout(300)
    p.context.set_offline(True)
    p.reload()
    check('works offline after the first visit', p.locator('#board .sq').count() == 64)
    p.context.set_offline(False)
    check('no requests leave the site', p.evaluate("performance.getEntriesByType('resource').every(r => r.name.startsWith(location.origin))"))


# ---------------------------------------------------------------- report

def write_report():
    out = ['# Test report', '', 'Written by `tests/test_app.py`. Run it again after any change.', '',
           f'**{sum(results)} of {len(results)} checks passed.**', '']
    if 'axe' in report:
        total = sum(len(v) for v in report['axe'].values())
        out += ['## axe-core', '', f'{len(report["axe"])} page states checked against WCAG 2.0, 2.1 and 2.2 A and AA rules plus axe best practices. Violations found: **{total}**.', '']
        for k, v in report['axe'].items():
            if v:
                out.append(f'- {k}: ' + '; '.join(f"{x['id']} ({', '.join(x['nodes'])})" for x in v))
        out.append('')
    if 'contrast' in report:
        out += ['## Contrast', '', 'Ratios measured from the colours the page actually uses. Text needs 4.5:1, borders, controls and the board need 3:1.', '']
        for theme, rows in report['contrast'].items():
            out += [f'### {theme}', '', '| What | Colours | Ratio | Needs | Result |', '|---|---|---|---|---|']
            out += [f"| {r['what']} | `{r['fg']}` on `{r['bg']}` | {r['ratio']:.2f}:1 | {r['min']}:1 | {'Pass' if r['ratio'] >= r['min'] else 'FAIL'} |" for r in rows]
            out.append('')
    if 'zoom' in report:
        out += ['## Zoom, reflow, text spacing and target size', '',
                '200% and 400% zoom are tested as the window sizes they produce on a 1280x1024 screen (640x512 and 320x256), which is how WCAG 1.4.10 defines reflow.', '',
                '| Size | View | Page scrolls sideways | Breaks with text spacing | Targets under 44px | Board square | Board scrolls sideways |', '|---|---|---|---|---|---|---|']
        for name, view, side, spaced, clipped, small, sq, bs in report['zoom']:
            out.append(f"| {name} | {view} | {'yes' if side else 'no'} | {'yes: ' + ', '.join(clipped) if (spaced or clipped) else 'no'} | {', '.join(small) or 'none'} | {f'{sq}px' if sq else 'no board on this view'} | {'yes' if bs else 'no'} |")
        out.append('')
    if 'focus' in report:
        out += ['## Keyboard focus order', '']
        for view, order in report['focus'].items():
            out += [f'### {view}', '']
            out += [f"{i + 1}. {o['name']}" + (f" ({o['role']})" if o['role'] else '') for i, o in enumerate(order)]
            out.append('')
    if 'aria' in report:
        out += ['## Accessibility tree', '', 'As Chrome exposes it to screen readers (Playwright ARIA snapshot). The board rows are cut to the first two.', '']
        for view, snap in report['aria'].items():
            lines, rows = [], 0
            for ln in snap.split('\n'):
                if ln.strip().startswith('- row'):
                    rows += 1
                if rows > 2 and ('gridcell' in ln or ln.strip().startswith('- row')):
                    continue
                lines.append(ln)
            out += [f'### {view}', '', '```yaml', *lines, '```', '']
    os.makedirs(os.path.join(ROOT, 'docs'), exist_ok=True)
    with open(os.path.join(ROOT, 'docs', 'test-report.md'), 'w') as f:
        f.write('\n'.join(out) + '\n')


def main():
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.ThreadingTCPServer(('127.0.0.1', PORT), partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    only = os.environ.get('ONLY')
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='chrome', headless=True)
            for t in [test_lessons, test_features, test_engine, test_puzzles, test_referee, test_coach, test_along, test_class, test_sheets, test_spanish, test_overlay, test_motion, test_chess, test_tutorial, test_speech, test_keyboard, test_structure, test_zoom, test_contrast, test_offline] + ([test_axe] if AXE else []):
                if only and only not in t.__name__:
                    continue
                print(f'\n== {t.__name__[5:]}')
                t(browser)
            browser.close()
    finally:
        srv.shutdown()
    if not only:
        write_report()
    print(f'\n{sum(results)} of {len(results)} checks passed')
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()
