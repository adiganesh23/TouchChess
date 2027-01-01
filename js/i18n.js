/* Words. Every message the app shows or says is here, so it can be translated: English below, Spanish in
   js/i18n-es.js. The page's fixed text is English in index.html; elements marked data-i18n get their
   translation from the same tables. A string may be a function of its values, for plurals.
   Values in {braces} are filled in. Keys starting with h. are the page's fixed text.
   Language: ?lang=es in the address, then the Language setting, then the device language. */
const TC_I18N = (() => {
  const STR = { en: {}, es: {} };
  let lang = 'en';
  try {
    const q = new URLSearchParams(location.search).get('lang');
    let s = {}; try { s = JSON.parse(localStorage.getItem('tpc-settings')) || {}; } catch (e) {}
    if (q === 'en' || q === 'es') { s.lang = q; try { localStorage.setItem('tpc-settings', JSON.stringify(s)); } catch (e) {} }
    const pref = s.lang || 'auto';
    lang = pref === 'en' || pref === 'es' ? pref : /^es\b/i.test(navigator.language || '') ? 'es' : 'en';
  } catch (e) {}
  document.documentElement.lang = lang;

  const GRAMMAR = {
    en: {
      noun: { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' },
      plural: { p: 'pawns', n: 'knights', b: 'bishops', r: 'rooks', q: 'queens', k: 'kings' },
      letters: { k: 'K', q: 'Q', r: 'R', b: 'B', n: 'N', p: 'P' },
      art: () => 'the', ind: () => 'a', adj: (c) => c === 'w' ? 'white' : 'black',
      piece: (noun, adj) => `${adj} ${noun}`,
      side: { w: 'White', b: 'Black' }, Side: { w: 'White', b: 'Black' }, Title: { w: 'White', b: 'Black' },
      fromLocalSan: s => s
    },
    es: {
      noun: { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' },
      plural: { p: 'peones', n: 'caballos', b: 'alfiles', r: 'torres', q: 'damas', k: 'reyes' },
      letters: { k: 'R', q: 'D', r: 'T', b: 'A', n: 'C', p: 'P' },
      art: k => (k === 'r' || k === 'q') ? 'la' : 'el', ind: k => (k === 'r' || k === 'q') ? 'una' : 'un',
      adj: (c, k) => (k === 'r' || k === 'q') ? (c === 'w' ? 'blanca' : 'negra') : (c === 'w' ? 'blanco' : 'negro'),
      piece: (noun, adj) => `${noun} ${adj}`,
      side: { w: 'las blancas', b: 'las negras' }, Side: { w: 'Las blancas', b: 'Las negras' }, Title: { w: 'Blancas', b: 'Negras' },
      // Spanish piece letters: R rey, D dama, T torre, A alfil, C caballo. Typed "Cf3" means knight to f3.
      fromLocalSan: s => { const m = { R: 'K', D: 'Q', T: 'R', A: 'B', C: 'N' }; return s.trim().replace(/^[RDTAC](?=[a-h1-8x])/, c => m[c]).replace(/=([DTAC])$/, (x, c) => '=' + m[c]); }
    }
  };
  const L = () => GRAMMAR[lang];
  const capital = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const g = {
    noun: k => L().noun[k], nounPl: k => L().plural[k],
    the: k => `${L().art(k)} ${L().noun[k]}`, The: k => capital(`${L().art(k)} ${L().noun[k]}`), a: k => `${L().ind(k)} ${L().noun[k]}`,
    piece: p => L().piece(L().noun[p.type], L().adj(p.color, p.type)),
    thePiece: p => `${L().art(p.type)} ${g.piece(p)}`, aPiece: p => `${L().ind(p.type)} ${g.piece(p)}`,
    side: c => L().side[c], Side: c => L().Side[c], Title: c => L().Title[c],
    count: (n, k) => `${n} ${n === 1 ? L().noun[k] : L().plural[k]}`,
    letter: k => L().letters[k],
    fromLocalSan: s => L().fromLocalSan(s),
    /* "knight", "caballo", "knights": the piece a word names, in either language. */
    typeOf: w => { for (const l of Object.values(GRAMMAR)) for (const k in l.noun) if (l.noun[k] === w || l.plural[k] === w) return k; return null; }
  };
  function fill(s, v) {
    let out = typeof s === 'function' ? s(v || {}) : v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (v[k] !== undefined ? v[k] : m)) : s;
    if (lang === 'es' && typeof out === 'string') out = out.replace(/\bde el\b/g, 'del').replace(/\ba el\b/g, 'al').replace(/\bDe el\b/g, 'Del').replace(/\bA el\b/g, 'Al');
    return out;
  }
  function t(key, v) {
    const s = STR[lang][key] !== undefined ? STR[lang][key] : STR.en[key];
    if (s === undefined) { if (typeof console !== 'undefined') console.warn('Missing text: ' + key); return key; }
    return fill(s, v);
  }
  /* Command words: English always works, plus the chosen language. */
  const words = key => [...new Set([...(STR.en[key] || []), ...(lang !== 'en' ? STR[lang][key] || [] : [])])];
  function applyStatic(root) {
    if (lang === 'en') return;
    const tab = STR[lang];
    root.querySelectorAll('[data-i18n]').forEach(el => { const v = tab[el.dataset.i18n]; if (v != null) el.textContent = v; });
    root.querySelectorAll('[data-i18n-html]').forEach(el => { const v = tab[el.dataset.i18nHtml]; if (v != null) el.innerHTML = v; });
    root.querySelectorAll('[data-i18n-attr]').forEach(el => el.dataset.i18nAttr.split(';').forEach(pair => {
      const [attr, key] = pair.split('='); if (tab[key] != null) el.setAttribute(attr.trim(), tab[key]);
    }));
  }
  return { STR, get lang() { return lang; }, t, g, words, applyStatic };
})();

TC_I18N.STR.en = {
  'app.name': 'TouchChess',
  'speech.lang': 'en-US',
  'n.move': v => `${v.n} ${v.n === 1 ? 'move' : 'moves'}`,
  'n.file': v => `${v.n} ${v.n === 1 ? 'file' : 'files'}`,
  'n.rank': v => `${v.n} ${v.n === 1 ? 'rank' : 'ranks'}`,
  'n.step': v => `${v.n} ${v.n === 1 ? 'step' : 'steps'}`,
  'n.puzzle': v => `${v.n} ${v.n === 1 ? 'puzzle' : 'puzzles'}`,
  'n.lesson': v => `${v.n} ${v.n === 1 ? 'lesson' : 'lessons'}`,
  'n.pawnUnit': v => `${v.n} ${v.n === 1 ? 'pawn' : 'pawns'}`,

  'info.p.how': 'Moves forward one square, or two on its first move. Captures one square diagonally forward.', 'info.p.points': '1 point', 'info.p.buzz': '1 short',
  'info.n.how': 'Moves in an L: two squares one way, then one to the side. Jumps over other pieces.', 'info.n.points': '3 points', 'info.n.buzz': '2 short',
  'info.b.how': 'Moves diagonally, as far as it likes. Stays on one colour of square.', 'info.b.points': '3 points', 'info.b.buzz': '3 short',
  'info.r.how': 'Moves in straight lines along files and ranks, as far as it likes.', 'info.r.points': '5 points', 'info.r.buzz': '1 long',
  'info.q.how': 'Moves in any straight line or diagonal, as far as she likes.', 'info.q.points': '9 points', 'info.q.buzz': '2 long',
  'info.k.how': 'Moves one square in any direction. If he is trapped in check, the game is lost.', 'info.k.points': 'Priceless', 'info.k.buzz': '3 long',

  'speech.stopped': 'Speech stopped.',
  'msg.nothingToRepeat': 'Nothing to repeat yet.',
  'sq.empty': 'empty', 'sq.light': ', light square', 'sq.dark': ', dark square', 'sq.picked': ', picked up',
  'sq.canCapture': ', you can capture here', 'sq.canMove': ', you can move here', 'sq.check': ', in check', 'sq.last': ', part of last move', 'sq.hint': ', hint',
  'sq.isEmpty': '{sq} is empty.',
  'pill.tutorial': 'Tutorial', 'pill.lesson': 'Lesson', 'pill.puzzle': 'Puzzle', 'pill.cpu': 'You vs computer', 'pill.human': 'Two players', 'pill.along': '{mode} · real board',
  'undo.restart': 'Restart step', 'undo.undo': 'Undo', 'undo.nothing': 'Nothing to undo.', 'undo.done': 'Move taken back. {state}',
  'turn.over': 'Game over', 'turn.thinking': 'Computer is thinking', 'turn.toMove': '{Side} to move',
  'jump.count': '{what} {i} of {n}.', 'jump.yours': 'Your piece', 'jump.theirs': 'Opponent piece', 'jump.target': 'Can move here. Target',
  'jump.noneYours': 'You have no pieces on the board.', 'jump.noneTheirs': 'The opponent has no pieces on the board.',
  'jump.noKing': 'There is no king for your side on this board.',
  'jump.pickFirst': 'Pick up a piece first. Then T jumps through the squares it can go to, and Enter drops it.',
  'jump.noMoves': '{The} on {sq} has no legal moves.',
  'ctx.thinking': 'The computer is thinking. Wait a moment.',
  'ctx.promo': 'Choose what your pawn becomes from the options, or press Escape to cancel.',
  'ctx.lessonDone': 'This lesson is finished. Choose the Next lesson button, or press N.',
  'ctx.stepDone': 'Step done. Press N, or choose Next step, to carry on.',
  'ctx.find': 'Find {sq} and press Enter on it. Press H for a hint.',
  'ctx.choice': 'Answer the question in the lesson card above the board.',
  'ctx.over': 'The game is over. {state} Choose New game under More, or type new.',
  'ctx.holding': 'You are holding {the} from {sq}. Press T to jump through the squares it can go to, Enter to drop it, or Escape to put it back.',
  'ctx.own': 'You are on your {piece}. Press Enter to pick it up, or M to hear where it can go.',
  'ctx.theirs': 'You are on {pc}. It is not yours to move. Press J to jump to your pieces, or A to hear what attacks this square.',
  'ctx.empty': 'You are on {sq}, an empty square. Press J to jump to your pieces, K for your king, or B to hear the whole board.',
  'ctx.hintTip': ' Press H for a hint.',
  'ctx.along': ' You are playing along on a real board: type each move in the move box, and press V to check your board.',
  'tg.capture': '{sq} capturing {piece}', 'tg.promote': ' and promoting',
  'busy': 'One moment, the computer is thinking.',
  'promoFirst': 'First choose what your pawn becomes, or press Escape to cancel.',
  'les.finished': 'This lesson is finished.', 'les.chooseNext': 'Choose Next step to carry on.', 'les.answerFirst': 'Answer the question to carry on.',
  'les.finishFirst': 'Finish this step first.',
  'over.play': 'The game is over. {state} Choose New game to play again.', 'over.type': 'The game is over. {state} Type new to play again.', 'over.short': 'The game is over. {state}',
  'sel.putBack': 'Put {the} back on {sq}.', 'sel.putDown': 'Piece put back.', 'sel.notYours': 'That is not your piece to move right now.',
  'sel.picked': 'Picked up {pc} on {sq}.', 'sel.canGo': 'It can go to {list}.', 'sel.noMoves': 'It has no legal moves right now.',
  'sel.short': '{Pc} on {sq}: {moves}', 'sel.marked': ', marked on the board.', 'sel.shortNone': '{Pc} on {sq} has no legal moves.',
  'mv.cannot': '{The} on {from} cannot go to {to}.', 'mv.canGo': 'It can go to {list}.', 'mv.noLegal': 'It has no legal moves.',
  'mv.cannotShort': '{The} cannot go to {to}. Try a marked square.',
  'mv.castleK': '{Side} castles on the king side.', 'mv.castleQ': '{Side} castles on the queen side.',
  'mv.basic': '{Pc} from {from} to {to}', 'mv.captures': ', captures {pc}', 'mv.ep': ' en passant', 'mv.becomes': ', becomes {a}',
  'mv.cpu': 'Computer: ', 'mv.illegal': '{from} to {to} is not a legal move.', 'mv.noPiece': 'There is no piece on {sq}.',
  'mv.notYours': '{Thepc} on {sq} is not yours to move right now.',
  'st.mate': 'Checkmate. {Side} wins.', 'st.stalemate': 'Stalemate. The game is a draw.', 'st.repetition': 'Draw by repetition.',
  'st.material': 'Draw. Neither side has enough pieces to checkmate.', 'st.fifty': 'Draw by the fifty-move rule.',
  'st.check': '{Side} is in check.', 'st.toMove': '{Side} to move.',
  'promo.title': 'Promote your pawn', 'promo.body': 'The pawn reaches {sq}. What should it become? Press Escape to cancel.',
  'promo.cancelled': 'Promotion cancelled. The pawn stays where it was.', 'btn.cancel': 'Cancel',

  'eng.fallback': 'The Stockfish engine could not start on this device, so the Thinking computer is playing instead.',
  'why.own': '{The} is already on {sq}.',
  'why.knight': 'A knight moves in an L: two squares one way, then one to the side.',
  'why.bishop': 'A bishop moves only diagonally.',
  'why.rook': 'A rook moves only in straight lines, along a rank or a file.',
  'why.queen': 'A queen moves in straight lines and diagonals only.',
  'why.king': 'A king moves only one square at a time, except when castling.',
  'why.castle': 'You cannot castle now. The king and that rook must not have moved, the squares between them must be empty, and the king may not be in check, pass through an attacked square or land on one.',
  'why.pawn': 'A pawn moves straight forward, one square or two on its first move, and captures one square diagonally forward. It never moves backward or sideways.',
  'why.pawnAhead': 'A pawn cannot move or capture straight ahead, and {pc} is in the way.',
  'why.pawnTwo': 'A pawn may move two squares only on its first move.',
  'why.pawnCapture': 'A pawn moves diagonally only to capture, and there is nothing to capture on {sq}.',
  'why.blocked': 'The way is blocked by {pc} on {sq}.',
  'why.notTurn': 'It is {side}\'s turn.',
  'why.kingAttacked': 'The other side attacks that square, and a king may never move into check.',
  'why.inCheck': 'Your king is in check, and that move does not get it out of check.',
  'why.pinned': '{The} is pinned: if it moved, {by} on {sq} would attack your king.',
  'why.kingSafe': 'That move would leave your king in check.',
  'ref.none': '{Side} has no {pieces} that can make that move.',
  'ref.noneCanGo': 'None of your {pieces} can go to {to}. They are on {list}.',
  'coach.prefix': 'Coach:', 'coach.missed': 'you could have taken {the} on {sq} for free.', 'coach.hanging': 'careful, {text}.',
  'hint.wait': 'Wait for your turn, then press H for a suggestion.', 'hint.none': 'There are no legal moves.', 'hint.thinking': 'Looking for a good move…',
  'hint.captures': 'It captures {the}.', 'hint.mate': 'It is checkmate.', 'hint.check': 'It gives check.', 'hint.castle': 'It keeps your king safe.',
  'hint.suggest': 'Suggestion: {piece} from {from} to {to}. {why} {The} is outlined on the board.', 'hint.short': 'Try {piece} {from} to {to}. {why}',
  'hint.readAgain': 'Read the question again: {goal}', 'hint.findDir': '{target} is {dir} from {sq}. It is now outlined on the board.', 'hint.youAreOn': 'You are on {sq}. Select it.',
  'hint.typed': 'Go to the box called Type a move or command, type {from} {to}, and press Enter.',
  'hint.pickUp': 'Start by picking up the piece on {from}. You are on {sq}{where}.', 'hint.where': '; {from} is {dir}', 'hint.rightThere': ', right there',
  'hint.moveTo': 'Move it to {to}, {dir} from {from}.',
  'hint.puzzle': 'Look at your {piece} on {sq}. Press H again for more.',
  'eval.lesson': 'Who is ahead works in games, not in lessons.', 'eval.thinking': 'Weighing up the position…',
  'eval.even': 'The position is about even.', 'eval.ahead': '{Side} is ahead by about {n}.', 'eval.mate': '{Side} can force checkmate in {n}.',
  'eval.rough': ' This counts pieces only, because the Stockfish engine is not available.',
  'dir.right': '{files} to the right', 'dir.left': '{files} to the left', 'dir.up': '{ranks} up', 'dir.down': '{ranks} down', 'dir.and': ' and ',

  'les.next': 'Next step', 'les.finishTour': 'Finish tutorial', 'les.finish': 'Finish lesson',
  'les.repeatStep': 'Repeat step', 'les.repeatGoal': 'Repeat goal', 'les.skipTour': 'Skip tutorial', 'les.leave': 'Leave lesson',
  'les.eyebrow': '{tag} · step {i} of {n}', 'les.bar': '{title} · step {i} of {n}', 'les.showIntro': 'Show introduction', 'les.hideIntro': 'Hide introduction',
  'les.howPlay': 'How do you want to play? (optional)',
  'les.correct': 'Correct. {why}', 'les.notQuite': 'Not quite. {why} Try again.',
  'les.correctBar': 'Correct · {title}, step {i} of {n} done',
  'les.foundSq': 'Correct, that is {sq}. {why}', 'les.wrongSq': 'Not quite. That is {sq}. {target} is {dir} from here.',
  'les.illegal': 'That move is not legal here.',
  'les.typeIt': 'That works, but this step is about typing. {The} went back to {sq}. {goal}', 'les.typeItShort': 'Good, but try typing it this time. {The} is back on {sq}.',
  'les.correctMove': 'Correct. {move} {mate}{why}', 'les.mateBang': 'Checkmate! ',
  'les.notMoving': '{The} went back to {sq}. This step is not about moving. {goal}', 'les.notMovingShort': '{The} went back to {sq}. Try the step again.',
  'les.wrongMove': 'Not quite. {move} That is a legal move, but not the goal, so the piece went back to {sq}. {goal}', 'les.wrongMoveShort': 'Not quite. The piece is back on {sq}. Try again.',
  'les.complete': 'Lesson complete', 'les.completeText': 'Lesson complete: {title}. That is {count} of {total} lessons. {next}',
  'les.nextUp': 'Next up: {title}.', 'les.allDone': 'You finished every lesson. Try a game against the computer.',
  'les.nextLesson': 'Next lesson: {title}', 'les.backToLessons': 'Back to lessons', 'les.left': 'Left the lesson. Your game is still on the Play tab.',
  'tour.passed': '{text} Choose Next step, or press N on the board, to carry on.',
  'tour.finished': 'Tutorial finished. Your game is on the board. Open the tutorial again any time with the Help button.',
  'tour.closed': 'Tutorial closed. Open it again any time with the Help button at the top.',
  'pz.next': 'Next puzzle', 'pz.finish': 'Finish this set', 'pz.repeat': 'Repeat puzzle', 'pz.leave': 'Leave puzzles',
  'pz.eyebrow': '{tag} · puzzle {i} of {n}', 'pz.bar': '{title} · puzzle {i} of {n}', 'pz.correctBar': 'Solved · {title}, puzzle {i} of {n}',
  'pz.complete': 'Set complete', 'pz.completeText': 'Set complete: {title}. You have solved {count} of {total} puzzles. {next}',
  'pz.nextUp': 'Next set: {title}.', 'pz.allDone': 'You have finished every puzzle set.', 'pz.nextSet': 'Next set: {title}', 'pz.back': 'Back to puzzles',
  'pz.left': 'Left the puzzles. Your game is still on the Play tab.',
  'pz.progress': 'You have solved {solved} of {n} puzzles.', 'pz.rowSub': '{got} of {n} solved',

  'bd.pos': '{White}: {w}. {Black}: {b}. {state}', 'bd.none': 'no pieces', 'bd.short': 'Board described in Captions and read aloud.',
  'bd.line': '{name}: {list}.', 'bd.lineEmpty': '{name} is empty.', 'bd.rank': 'Rank {r}', 'bd.file': 'File {f}',
  'pa.check': 'Your board should look like this, nearest rank first.', 'pa.checkShort': 'The position, rank by rank, is in Captions.',
  'pa.makeIt': ' Make this move on your board.', 'pa.newGame': ' Set up your real board in the starting position.', 'pa.undo': ' Take the same moves back on your board.',
  'pa.on': 'Play-along is on. Set up your real board, then type each move in the move box, for example e4 or Nf3. The app checks every move, says the computer\'s replies for you to make on your board, and coaches you. Press V on the board, or type check board, to hear the whole position.',
  'pa.onShort': 'Play-along is on. Type each move in the move box.', 'pa.off': 'Play-along is off.',
  'last.none': 'No moves yet.', 'last.move': 'Last move: {move}',
  'att.item': '{pc} on {sq}', 'att.by': '{sq} is attacked by {list}.', 'att.none': 'Nothing attacks {sq}.',
  'dg.item': 'your {piece} on {sq} can be taken by {the} on {by}{undef}', 'dg.undef': ' and nothing defends it',
  'dg.careful': ' Careful: {text}.', 'dg.list': 'In danger: {list}.', 'dg.none': 'None of your pieces can be taken for free right now.', 'dg.noneShort': 'Nothing in danger.',
  'lm.empty': '{sq} is empty. Go to a square with a piece on it to hear its moves.', 'lm.moves': '{Pc} on {sq}: can go to {list}{when}.', 'lm.none': '{Pc} on {sq}: no legal moves{when}.',
  'lm.when': ' when it is {Side}\'s turn',
  'mw.castleK': 'castles king side', 'mw.castleQ': 'castles queen side', 'mw.basic': '{piece} {from} to {to}', 'mw.takes': ', takes {piece}', 'mw.becomes': ', becomes {piece}',
  'mw.mate': ', checkmate', 'mw.check': ', check',
  'mvs.none': 'no moves yet', 'mvs.item': 'Move {i}. White {w}.', 'mvs.itemB': ' Black {b}.',
  'hist.item': '{i}. White {w}', 'hist.itemB': ', Black {b}', 'hist.all': '{n} so far. {list}.', 'hist.short': '{n} so far. The full list is in the Moves card.',
  'go.won': 'You won!', 'go.lost': 'Checkmate. The computer won.', 'go.mate': 'Checkmate. {Side} wins.', 'go.draw': 'It is a draw.',
  'go.mateText': '{n}. Choose New game to play again, or review how it went.',
  'stat.lost': 'White has lost {w}. Black has lost {b}.', 'stat.nothing': 'nothing',
  'about': '{Piece}, {points}. {how} Vibration: {buzz}.',
  'new.black': 'New game. You play Black against the computer. The computer moves first.', 'new.white': 'New game. You play White against the computer. Your move.',
  'new.human': 'New game for two players. White moves first.',
  'conf.body': 'This ends the game you are playing. It cannot be brought back.', 'conf.keep': 'Keep playing', 'conf.yes': 'Yes, start a new game',
  'conf.newTitle': 'Start a new game?', 'conf.opp': 'Change opponent?', 'conf.side': 'Play as {color}?',
  'flip.black': 'Board flipped. Black is now at the bottom.', 'flip.white': 'Board flipped. White is now at the bottom.',
  'help': 'Type a move like e4, Nf3 or e2 e4. Other commands: board, last, history, status, danger, hint, who is ahead, check board, play along, moves g1, attacks e4, rank 4, file e, about knight, undo, flip, new, again, read, stop, speech on, speech off, tutorial. In lessons and puzzles: next, repeat, leave.',
  'help.short': 'Commands are listed in Captions and on the Access tab.',
  'cmd.unknown': 'I did not understand "{t}". {help}', 'cmd.unknownShort': 'I did not understand "{t}". Type help for the list.',
  'cmd.board': ['board', 'describe', 'd', 'b'], 'cmd.last': ['last', 'l'], 'cmd.history': ['history', 'moves', 'game', 'list'],
  'cmd.danger': ['danger', 'threats', 'safe', 'w'], 'cmd.now': ['what now', 'what can i do', 'now'], 'cmd.status': ['status', 'turn', 's'],
  'cmd.undo': ['undo'], 'cmd.flip': ['flip'], 'cmd.help': ['help', '?'], 'cmd.hint': ['hint', 'h'],
  'cmd.eval': ['who is ahead', 'who is winning', 'eval', 'score', 'e'], 'cmd.check': ['check board', 'check my board', 'position', 'setup', 'v'],
  'cmd.along': ['play along', 'real board', 'play along on'], 'cmd.alongOff': ['play along off', 'stop playing along'],
  'cmd.again': ['again', 'say again', 'repeat last', 'p'], 'cmd.repeat': ['repeat', 'goal'], 'cmd.read': ['read', 'message', 'last message', 'bar'],
  'cmd.stop': ['stop', 'quiet', 'x'], 'cmd.speechOn': ['speech on', 'speak'], 'cmd.speechOff': ['speech off', 'silent'],
  'cmd.tour': ['tutorial', 'how to use', 'tour'], 'cmd.new': ['new', 'new game'], 'cmd.next': ['next', 'n'], 'cmd.leave': ['leave', 'exit', 'skip'],
  'cmd.moves': ['moves?'], 'cmd.attacks': ['attacks?'], 'cmd.rank': ['rank'], 'cmd.file': ['file'], 'cmd.about': ['about'],

  'view.play': 'Play', 'view.learn': 'Learn', 'view.options': 'Access settings', 'view.welcome': 'Welcome', 'view.teach': 'For teachers',
  'unit.board': 'The board and the pieces', 'unit.attack': 'Attack and defence', 'unit.draws': 'Draws and special rules', 'unit.first': 'Your first game', 'unit.more': 'More lessons',
  'unit.count': '{done} of {n} done',
  'prog.all': 'You finished all {n} lessons.', 'prog.some': '{done} of {n} lessons finished.', 'prog.play': 'Play a game', 'prog.continue': 'Continue: {title}', 'prog.start': 'Start here: {title}',
  'state.done': 'Done', 'state.next': 'Up next', 'state.todo': 'Not started', 'state.on': 'on', 'state.off': 'off',
  'feel.noVibrate': 'Select a piece to hear how it moves. This device cannot vibrate from a web page (iPhones do not allow it), but the patterns are shown for when you use one that can.',
  'feel.say': '{Piece}, {points}. {how}', 'feel.vib': ' Vibration: {buzz}.', 'feel.short': '{Piece}: {points}, vibration {buzz}.',
  'pre.voice.l': 'Listen', 'pre.voice.d': 'The app reads everything aloud, with a tone for each square.',
  'pre.braille.l': 'Feel', 'pre.braille.d': 'Vibration for each piece, short messages, and Captions kept open for braille displays.',
  'pre.lowvision.l': 'See', 'pre.lowvision.d': 'High contrast, larger text and bold letters for pieces.',
  'pre.calm.l': 'Calm', 'pre.calm.d': 'Soft colours, no motion, flashes or tones, and more time.',
  'pre.reader.l': 'I use a screen reader', 'pre.reader.d': 'VoiceOver, TalkBack, NVDA or JAWS reads everything. App speech stays off.',
  'pre.deaf.l': 'I am Deaf or hard of hearing', 'pre.deaf.d': 'Captions always open and visual alerts, no sound.',
  'pre.set': 'Set up: {label}. You can change anything on the Access tab.', 'pre.chosen': '· your choice',
  'grp.lang': 'Language', 'grp.hear': 'Speech and sound', 'grp.see': 'Seeing', 'grp.touch': 'Touch', 'grp.messages': 'Messages and comfort', 'grp.game': 'Game',
  'ts.normal': 'Normal', 'ts.large': 'Large', 'ts.xlarge': 'Extra large', 'ts.huge': 'Largest',
  'theme.auto': 'Device setting', 'theme.light': 'Light', 'theme.dark': 'Dark',
  'cpu.gentle': 'Gentle', 'cpu.think': 'Thinking', 'cpu.sf-club': 'Club player', 'cpu.sf-strong': 'Strong', 'cpu.sf-master': 'Master',
  'lang.auto': 'Device language', 'lang.changed': 'Language changed.',
  'rate.vt': '{v} times normal speed', 'vol.vt': '{v} percent', 'helps': 'Helps with: {list}',
  'tag.everyone': 'Everyone', 'tag.blind': 'Blind', 'tag.lowVision': 'Low vision', 'tag.reading': 'Reading support', 'tag.processing': 'Processing', 'tag.hoh': 'Hard of hearing',
  'tag.learning': 'Learning', 'tag.sensory': 'Sensory sensitivity', 'tag.deafblind': 'Deafblind', 'tag.braille': 'Braille', 'tag.deaf': 'Deaf', 'tag.autism': 'Autism', 'tag.adhd': 'ADHD',
  'tag.tactile': 'Tactile boards', 'tag.languages': 'Spanish speakers',
  'opt.lang.t': 'Language', 'opt.lang.d': 'Words on screen and spoken messages. The page reloads in the language you choose, and your game and progress are kept. Square names like e4 and the board keys stay the same.', 'opt.lang.tags': ['languages', 'everyone'],
  'opt.speech.t': 'App speech', 'opt.speech.d': 'Reads every message aloud with your device\'s voice. It starts off each time you open the app, so nothing talks until you choose. Leave it off if you use VoiceOver, TalkBack, NVDA or JAWS, which already read everything. You can also use the Speech button at the top.', 'opt.speech.tags': ['blind', 'lowVision', 'reading'],
  'opt.voice.t': 'Voice', 'opt.voice.d': 'Which of your device\'s voices reads aloud. Some devices have more voices in their own speech settings.', 'opt.voice.tags': ['blind', 'lowVision'],
  'opt.rate.t': 'Voice speed', 'opt.rate.d': 'How fast the voice talks. 1 is normal.', 'opt.rate.tags': ['blind', 'processing'],
  'opt.volume.t': 'Voice volume', 'opt.volume.d': 'How loud the voice is, compared with your device volume.', 'opt.volume.tags': ['blind', 'hoh'],
  'opt.sound.t': 'Square tones and alert sounds', 'opt.sound.d': 'Each rank plays a higher note, from rank 1 low to rank 8 high. Files pan from your left ear (a) to your right ear (h). Squares with a piece sound brighter. Calm mode turns these off.', 'opt.sound.tags': ['blind'],
  'opt.textSize.t': 'Text size', 'opt.textSize.d': 'Makes all the text in the app larger. Your browser zoom works too.', 'opt.textSize.tags': ['lowVision'],
  'opt.contrast.t': 'High contrast', 'opt.contrast.d': 'Pure black and white everywhere, thick borders, and yellow and deep blue squares. Follows your light or dark choice.', 'opt.contrast.tags': ['lowVision'],
  'opt.theme.t': 'Light or dark', 'opt.theme.d': 'Device setting follows your phone or computer.', 'opt.theme.tags': ['lowVision', 'sensory'],
  'opt.letters.t': 'Letters instead of piece shapes', 'opt.letters.d': 'Shows K, Q, R, B, N and P in bold circles. White pieces are white circles, black pieces are black circles.', 'opt.letters.tags': ['lowVision', 'learning'],
  'opt.coords.t': 'Square names on every square', 'opt.coords.d': 'Prints e4, f5 and so on in the corner of every square, so you never have to count. When it is off, rank numbers and file letters still run along the edges of the board.', 'opt.coords.tags': ['learning', 'lowVision'],
  'opt.hints.t': 'Show where a piece can go', 'opt.hints.d': 'After you pick up a piece, its legal squares get a dot, and captures get a dashed ring.', 'opt.hints.tags': ['learning'],
  'opt.haptics.t': 'Vibration patterns', 'opt.haptics.d': 'Feel each piece: pawn 1 short, knight 2 short, bishop 3 short, rook 1 long, queen 2 long, king 3 long. Check is a strong double buzz.', 'opt.haptics.tags': ['deafblind', 'blind'],
  'opt.haptics.cant': ' This device cannot vibrate from a web page, so this has no effect here.',
  'opt.explore.t': 'Explore by dragging a finger', 'opt.explore.d': 'Slide a finger over the board to feel, hear and read each square without picking anything up. Tap to select. The page will not scroll while your finger is on the board. Not needed with VoiceOver or TalkBack, which do this already.', 'opt.explore.tags': ['deafblind', 'blind', 'lowVision'],
  'opt.brief.t': 'Short messages', 'opt.brief.d': 'Keeps spoken and braille messages to the point. Everything in full is still in Captions.', 'opt.brief.tags': ['braille', 'processing'],
  'opt.flash.t': 'Visual alerts', 'opt.flash.d': 'Check and checkmate light up the board edge. The message bar at the top changes for every alert, and every sound is written in Captions.', 'opt.flash.tags': ['deaf', 'hoh'],
  'opt.calm.t': 'Calm mode', 'opt.calm.d': 'Softer colours, no flashing, no tones, slower voice and a slower computer opponent.', 'opt.calm.tags': ['sensory', 'autism', 'adhd'],
  'opt.warn.t': 'Warn me when a piece is in danger', 'opt.warn.d': 'After the other side moves, you hear if one of your pieces can be taken for free. Press W on the board to hear every piece in danger.', 'opt.warn.tags': ['learning'],
  'opt.coach.t': 'Coach comments after my moves', 'opt.coach.d': 'After each of your moves, the coach says if you left a piece where it can be taken, or missed a free piece. Play-along turns this on.', 'opt.coach.tags': ['learning', 'tactile'],
  'opt.playAlong.t': 'Play along on a real board', 'opt.playAlong.d': 'Use your own tactile or regular chess set. Type each move here; the app checks it, says the computer\'s replies for you to make on your board, and coaches you. Press V on the board to hear the whole position. Also in More options on the Play tab.', 'opt.playAlong.tags': ['tactile', 'blind', 'deafblind'],
  'opt.sqColor.t': 'Say light or dark square', 'opt.sqColor.d': 'Adds the square\'s colour to its name, like "e4, empty, light square". Handy for learning where bishops can go.', 'opt.sqColor.tags': ['blind', 'learning'],
  'opt.cpu.t': 'Computer strength', 'opt.cpu.d': 'Gentle mostly plays at random. Thinking looks two moves ahead and keeps its pieces safe. Club player, Strong and Master use the Stockfish engine, which runs on this device, even offline, and gets much stronger at each step. Hints use Stockfish too.', 'opt.cpu.tags': ['everyone'],
  'test.voice': 'Test voice', 'test.tones': 'Test tones', 'test.vib': 'Test vibration',
  'test.cantVib': 'This device or browser cannot vibrate from a web page.', 'test.vibSent': 'Vibration sent. You should feel a strong double buzz.',
  'test.noVoice': 'This browser has no voice available. See "If the app\'s speech does not work" below.',
  'test.voiceSample': 'Knight from g1 to f3. Black to move.', 'test.voiceBar': 'Voice test: {s}', 'test.toneBar': 'Tone test: a1, c3, e5, h8. The notes climb and move from left to right.',
  'voice.sample': 'This is how the voice sounds.', 'voice.default': 'Device default',
  'conf.textSize': 'Text size is now {v}.', 'conf.contrastOn': 'High contrast is on.', 'conf.contrastOff': 'High contrast is off.', 'conf.rate': 'Voice speed is {v}.',
  'conf.happy': '{msg} Choose Next step when you are happy.',
  'speech.on': 'App speech is on. Press X to stop it talking, or the Speech button to turn it off.', 'speech.onShort': 'App speech is on.',
  'speech.off': 'App speech is off. Screen readers keep working as normal.', 'speech.offShort': 'App speech is off.',
  'edge': 'Edge of the board.',
  'wel.back': 'Welcome back. {state}', 'wel.backLog': 'Welcome back. Your game was saved. {move} {state}',
  'wel.black': 'You play Black. The computer moves first.', 'wel.white': 'You play White. Tap a piece, or type a move like e4.',
  'wel.log': 'Welcome. {msg} Press ? on the board to hear what you can do.', 'wel.first': 'Welcome to TouchChess. One question first.',
  'wel.set': 'You\'re set: {label}', 'wel.setText': '{detail} Change anything on the Access tab. The tour shows how to move around the board, pick up pieces and hear the position.',
  'wel.go': 'Your move. You play White against the computer. Press ? on the board any time to hear what you can do.', 'wel.goShort': 'Your move. You play White.'
};

/* Teacher mode, class codes and printable sheets (js/class.js). */
Object.assign(TC_I18N.STR.en, {
  'cl.title': 'Class assignment', 'cl.yours': 'Your class assignment',
  'cl.joinHelp': 'Got a class code from your teacher? Type it here. Nobody signs in, and nothing about you leaves this device.',
  'cl.codeLabel': 'Class code', 'cl.join': 'Join',
  'cl.badCode': 'That class code does not work. Check each letter and number, then try again. Dashes and spaces do not matter.',
  'cl.joined': 'You joined the class assignment. It has {n} items, listed on the Learn tab.',
  'cl.summary': '{done} of {n} done.', 'cl.puzzleGoal': 'Puzzles: {got} of {n} solved.',
  'cl.kindLesson': 'Lesson', 'cl.kindPuzzles': 'Puzzle set',
  'cl.makeProgress': 'Make my progress code', 'cl.leave': 'Leave this assignment',
  'cl.progressLabel': 'Your progress code', 'cl.progressHelp': 'Give this code to your teacher. It shows what you have finished, and nothing else. Make a new one whenever you want to show more progress.',
  'cl.copy': 'Copy', 'cl.spellBtn': 'Spell it out', 'cl.dash': 'dash',
  'cl.progressMade': 'Your progress code is {code}.', 'cl.left': 'You left the assignment. Your lessons and puzzles stay done.',
  'cl.copied': 'Copied.', 'cl.copyFail': 'Copying did not work here. The text is selected, so you can copy it yourself.',
  'cl.lessons': 'Lessons', 'cl.puzzleSets': 'Puzzle sets', 'cl.nothing': 'no lessons',
  'cl.assignSummary': 'Assigned: {list}. Puzzles to solve: {n}.',
  'cl.pickSome': 'Choose at least one lesson or puzzle set, or a number of puzzles.',
  'cl.assignMade': 'Your class code is {code}.',
  'cl.needName': 'Type the student\'s name or a nickname first.',
  'cl.badProgress': 'That progress code does not work. Check each letter and number. Dashes and spaces do not matter.',
  'cl.added': 'Added {name}. {row}', 'cl.updated': 'Updated {name}. {row}',
  'cl.rowWords': '{name}: {got} of {n} done, {puzzles} puzzles solved, code made {day}.',
  'cl.cellDone': '{got} of {n}', 'cl.cellPuzzles': '{got} of {n}', 'cl.none': 'Nothing left', 'cl.otherAssign': '(code from a different assignment)',
  'cl.remove': 'Remove', 'cl.removeName': 'Remove {name}', 'cl.removed': 'Removed {name}.',
  'cl.colStudent': 'Student', 'cl.colDone': 'Done', 'cl.colMissing': 'Still to do', 'cl.colPuzzles': 'Puzzles solved', 'cl.colDate': 'Code made', 'cl.colCode': 'Progress code',
  'cl.csvDone': 'Spreadsheet downloaded.',
  'sh.step': 'Step {i}', 'sh.puzzle': 'Puzzle {i}', 'sh.answers': 'Answers',
  'sh.downloaded': 'Downloaded the braille-ready text for {title}.', 'sh.printing': 'Large-print sheet for {title} sent to printing.'
});

/* Phone overlay mode (js/overlay.js). */
Object.assign(TC_I18N.STR.en, {
  'opt.overlay.t': 'Phone overlay mode',
  'opt.overlay.d': 'For a 3D-printed 4 by 4 grid laid on an iPhone. The Play tab shows one quarter of the board at a time, with 16 mm squares that never move. Touch a square to hear it, and double-tap to pick up or place. Four buttons below the board switch quarters, and a piece you picked up stays picked up. Calibrate it once with a ruler or your printed grid. Turn on app speech or VoiceOver to hear the squares.',
  'opt.overlay.tags': ['tactile', 'blind', 'deafblind'],
  'opt.ovTap.t': 'Taps in overlay mode',
  'opt.ovTap.d': 'Touch reads, double-tap acts: touching or sliding over a square reads it, and two quick taps pick up or place. This works the same with VoiceOver on. One tap acts: each tap picks up or places, for anyone who finds double-tapping hard.',
  'opt.ovTap.tags': ['tactile', 'blind'],
  'ovTap.auto': 'Touch reads, double-tap acts', 'ovTap.direct': 'One tap acts',
  'ov.calibrate': 'Calibrate the overlay',
  'ov.on': 'Phone overlay mode is on. Go to the Play tab and lay the grid on the screen. Touch a square to hear it, and double-tap to pick up or place. The four buttons below the board switch quarters. If the squares do not line up with the grid, use Calibrate the overlay.',
  'ov.off': 'Phone overlay mode is off.',
  'ov.q.bl': 'Bottom left', 'ov.q.br': 'Bottom right', 'ov.q.tl': 'Top left', 'ov.q.tr': 'Top right',
  'ov.p.bl': 'bottom left', 'ov.p.br': 'bottom right', 'ov.p.tl': 'top left', 'ov.p.tr': 'top right',
  'ov.quarter': '{pos}, {from} to {to}',
  'ov.lastHere': ', last move here',
  'ov.padLabel': 'Board quarters',
  'ov.holding': 'You are still holding {the} from {sq}.',
  'ov.moveIn': 'In the {pos} quarter.',
  'ov.moveAcross': 'From the {a} quarter to the {b} quarter.',
  'ov.offer': 'Choose Go there to see it.',
  'ov.jump': 'Go there: {quarter}',
  'ov.describe': 'Describe board',
  'ov.full': 'Full app',
  'ov.paused': 'Overlay paused. The whole app is back. Choose the Play tab to return to the overlay.',
  'cal.title': 'Calibrate the overlay',
  'cal.help': 'Hold a ruler against the screen. The grid should be exactly 64 mm wide and tall, so each square is 16 mm; the ruler marks along its top and left edges are millimetres. Or lay your printed grid on the screen and nudge until its openings line up with the squares and the four buttons. Your settings are saved on this device.',
  'cal.size': 'Each square: {px} px', 'cal.pos': 'Position: {x} px across, {y} px down',
  'cal.smaller': 'Smaller', 'cal.bigger': 'Bigger', 'cal.up': 'Up', 'cal.down': 'Down', 'cal.left': 'Left', 'cal.right': 'Right',
  'cal.reset': 'Reset to iPhone 17', 'cal.done': 'Done',
  'cal.saidSize': 'Each square is now {px} px.', 'cal.saidPos': 'Moved: {x} px across, {y} px down.',
  'cal.saidReset': 'Reset to 16 millimetre squares for an iPhone 17: 96.6 px, centred.',
  'cal.closed': 'Calibration saved.',
  'cal.narrow': 'This screen is {w} px wide, too narrow for four {sq} px squares. The grid will not fit this phone at this size.'
});
