/* The course. Every lesson runs on the real board and waits for the learner: nothing advances on a timer.

   Step types:
     find    Find the square `target`.
     move    (default) Play exactly `from` to `to`.
     mate    Play any move that gives checkmate. `from`/`to` is the move the hint suggests.
     check   Play any move that gives check. `from`/`to` is the move the hint suggests.
     choice  Answer a question. Each choice has text `t`, `ok` for the right answer, and `why`.
             The board stays explorable while the question is open.
   `goal` is the instruction and `why` is what the learner is told after getting it right ("Correct." is added
   in front). A choice's `why` is told after "Correct." or "Not quite.".
   tests/test_app.py replays every step, so a position or answer that does not work fails the tests. */
const TC_START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const TC_LESSONS = [
  {
    id: 'map', title: 'The board map', tag: 'Start here',
    intro: 'The board has 64 squares. Each one has a name: a letter, then a number. The letter is the file, a to h from left to right. The number is the rank, 1 to 8 from White\'s side to Black\'s side.',
    steps: [
      { type: 'find', fen: TC_START, target: 'e4', goal: 'Find e4. Go to file e, then rank 4. It is near the middle of the board.', why: 'File e, rank 4. Every square name works this way.' },
      { type: 'find', fen: TC_START, target: 'a8', goal: 'Find a8, the far left corner. A black rook stands there.', why: 'a is the left file and 8 is the far rank.' },
      { type: 'find', fen: TC_START, target: 'h1', goal: 'Find h1, the near right corner. A white rook stands there.', why: 'h is the right file and 1 is the near rank.' },
      { type: 'find', fen: TC_START, target: 'd5', goal: 'Find d5. It is one of the four centre squares.', why: 'The centre squares are d4, e4, d5 and e5. They matter later.' }
    ]
  },
  {
    id: 'rook', title: 'The rook', tag: 'Piece', piece: 'r',
    intro: 'The rook moves in straight lines along files and ranks, as far as it likes. It cannot jump over other pieces.',
    steps: [
      { fen: '7k/8/8/8/8/8/8/R3K3 w - - 0 1', from: 'a1', to: 'a7', goal: 'Move the rook from a1 straight up the a-file to a7.', why: 'Rooks can travel any distance along a file.' },
      { fen: '7k/8/8/8/8/8/8/R3K3 w - - 0 1', from: 'a1', to: 'd1', goal: 'Move the rook from a1 sideways along rank 1 to d1.', why: 'Rooks can travel along a rank too. It stopped before your king on e1.' },
      { fen: '7k/8/8/3p4/8/8/8/3RK3 w - - 0 1', from: 'd1', to: 'd5', goal: 'A black pawn stands on d5, straight ahead of your rook on d1. Move the rook to d5 to capture it.', why: 'You capture by moving onto an enemy piece. It leaves the board and you take its square.' }
    ]
  },
  {
    id: 'bishop', title: 'The bishop', tag: 'Piece', piece: 'b',
    intro: 'The bishop moves diagonally, as far as it likes. A bishop that starts on a light square stays on light squares forever. The same goes for dark squares.',
    steps: [
      { fen: '7k/8/8/8/8/8/8/2B1K3 w - - 0 1', from: 'c1', to: 'g5', goal: 'Move the bishop from c1 up and to the right, to g5.', why: 'Each diagonal step changes the file and the rank by one.' },
      { fen: '7k/8/8/8/8/8/8/2B1K3 w - - 0 1', from: 'c1', to: 'a3', goal: 'Move the bishop from c1 up and to the left, to a3.', why: 'Bishops can go along either diagonal.' }
    ]
  },
  {
    id: 'queen', title: 'The queen', tag: 'Piece', piece: 'q',
    intro: 'The queen combines the rook and the bishop. She moves in any straight line or diagonal, as far as she likes. She is your strongest piece.',
    steps: [
      { fen: '8/7k/8/8/3Q4/8/8/4K3 w - - 0 1', from: 'd4', to: 'd8', goal: 'Move the queen from d4 straight up the d-file to d8, like a rook.', why: 'That was the rook half of the queen.' },
      { fen: '8/7k/8/8/3Q4/8/8/4K3 w - - 0 1', from: 'd4', to: 'a7', goal: 'Move the queen from d4 diagonally up and to the left, to a7, like a bishop.', why: 'That was the bishop half of the queen.' }
    ]
  },
  {
    id: 'knight', title: 'The knight', tag: 'Piece', piece: 'n',
    intro: 'The knight moves in an L shape: two squares one way, then one square to the side. It is the only piece that can jump over others.',
    steps: [
      { fen: '7k/8/8/8/8/8/PPP5/1N2K3 w - - 0 1', from: 'b1', to: 'a3', goal: 'The knight on b1 is behind its pawns. Jump it over them to a3.', why: 'Two up and one to the left. The pawns did not stop it.' },
      { fen: '7k/8/8/8/4N3/8/8/4K3 w - - 0 1', from: 'e4', to: 'f6', goal: 'From e4, jump the knight two squares up and one to the right, to f6.', why: 'A knight in the middle of the board can reach up to eight squares.' }
    ]
  },
  {
    id: 'pawn', title: 'The pawn', tag: 'Piece', piece: 'p',
    intro: 'Pawns move straight forward one square, or two on their first move. They never move backward. They capture differently from how they move: one square diagonally forward.',
    steps: [
      { fen: '7k/8/8/8/8/8/4P3/4K3 w - - 0 1', from: 'e2', to: 'e4', goal: 'The pawn on e2 has not moved yet. Push it two squares to e4.', why: 'Only a pawn\'s first move can be two squares.' },
      { fen: '7k/8/8/8/3p4/4P3/8/4K3 w - - 0 1', from: 'e3', to: 'd4', goal: 'A black pawn is on d4. Capture it diagonally with your pawn from e3.', why: 'Pawns capture diagonally forward, one square.' },
      { fen: '7k/3P4/8/8/8/8/8/4K3 w - - 0 1', from: 'd7', to: 'd8', goal: 'Your pawn on d7 is one step from the far side. Move it to d8 and it becomes a queen.', why: 'This is called promotion. In a real game you choose a queen, rook, bishop or knight.' }
    ]
  },
  {
    id: 'king', title: 'The king', tag: 'Piece', piece: 'k',
    intro: 'The king moves one square in any direction. He is the piece the whole game is about. He may never step onto a square that an enemy piece attacks.',
    steps: [
      { fen: '7k/8/8/8/8/8/8/4K3 w - - 0 1', from: 'e1', to: 'd2', goal: 'Move the king one square diagonally from e1 to d2.', why: 'One square, in any of eight directions.' },
      { fen: '7k/8/8/8/4K3/8/8/8 w - - 0 1', from: 'e4', to: 'e5', goal: 'Move the king one square forward from e4 to e5.', why: 'Kings are slow, so they need protecting.' },
      { fen: '3r3k/8/8/8/8/8/8/4K3 w - - 0 1', from: 'e1', to: 'f2', goal: 'A black rook on d8 attacks the whole d-file, so your king may not step onto it. Move the king from e1 away from the rook, to f2.', why: 'Squares the enemy attacks are off limits to your king.' }
    ]
  },
  {
    id: 'values', title: 'Captures and piece values', tag: 'Winning pieces',
    intro: 'Pieces are not equal. Players count them in points: pawn 1, knight 3, bishop 3, rook 5, queen 9. The king has no points because he can never be captured.',
    steps: [
      {
        type: 'choice', fen: TC_START, goal: 'Which is worth more?',
        choices: [
          { t: 'A rook, 5 points', ok: true, why: 'A rook is 5 points and a knight is 3.' },
          { t: 'A knight, 3 points', why: 'A knight is 3 points, but a rook is 5.' }
        ]
      },
      { fen: '7k/8/1r6/8/8/1Q2p3/8/4K3 w - - 0 1', from: 'b3', to: 'b6', goal: 'Your queen on b3 can capture the pawn on e3 or the rook on b6. Take the piece worth more points.', why: 'The rook is worth 5 points and the pawn only 1.' },
      {
        type: 'choice', fen: '7k/8/8/3p4/4p3/5P2/8/4K3 w - - 0 1', goal: 'Your pawn on f3 can capture the pawn on e4, but a black pawn on d5 guards e4. If you capture and Black captures back, what happens?',
        choices: [
          { t: 'A fair trade: one pawn each', ok: true, why: 'You each lose one pawn. Always check whether a piece is guarded before you take it.' },
          { t: 'I win a pawn for free', why: 'The pawn on d5 can capture back, so you lose your pawn too.' }
        ]
      }
    ]
  },
  {
    id: 'check', title: 'Check', tag: 'Attacking the king',
    intro: 'When a king is attacked, that is called check. A player in check must deal with it right away. There are three ways out: move the king, block the attack, or capture the attacker.',
    steps: [
      { type: 'check', fen: '7k/8/8/8/8/8/8/R3K3 w - - 0 1', from: 'a1', to: 'a8', goal: 'Give check. Move your rook onto a line that attacks the black king on h8. Try a8.', why: 'Now the rook attacks the king along rank 8. Black must respond.' },
      { fen: '4r2k/8/8/8/8/8/8/4K3 w - - 0 1', from: 'e1', to: 'd1', goal: 'Your king on e1 is in check from the rook on e8. First way out: move the king off the e-file, to d1.', why: 'The king stepped off the line of attack.' },
      { fen: '4r3/7k/8/8/8/2B5/8/4K3 w - - 0 1', from: 'c3', to: 'e5', goal: 'You are in check again. Second way out: block the attack. Move your bishop from c3 to e5, between the rook and your king.', why: 'The bishop now stands in the way, so the king is safe.' },
      { fen: 'R3r2k/8/8/8/8/8/8/4K3 w - - 0 1', from: 'a8', to: 'e8', goal: 'You are in check once more. Third way out: capture the attacker. Your rook on a8 can take the rook on e8.', why: 'No attacker, no check. And you won a rook.' }
    ]
  },
  {
    id: 'mate', title: 'Your first checkmate', tag: 'Goal of the game',
    intro: 'Checkmate means the king is in check and none of the three ways out works. That ends the game and wins it.',
    steps: [
      { type: 'mate', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', from: 'a1', to: 'a8', goal: 'The black king on g8 is trapped behind its own pawns. Find a checkmate with your rook on a1.', why: 'The rook attacks along rank 8 and the king\'s own pawns block its escape. This is called a back rank mate.' },
      { type: 'mate', fen: 'k7/4Q3/1K6/8/8/8/8/8 w - - 0 1', from: 'e7', to: 'b7', goal: 'Your king on b6 guards a7 and b7. Find a checkmate with the queen on e7.', why: 'The king and queen working together leave Black no escape.' }
    ]
  },
  {
    id: 'tactics', title: 'Simple tactics', tag: 'Winning pieces',
    intro: 'A tactic is a short trick that wins something. Four to know: take pieces nobody guards, attack two things at once, pin a piece to its king, and attack a big piece so the one behind it falls.',
    steps: [
      { fen: '7k/8/7p/4b1p1/8/5N2/8/4K3 w - - 0 1', from: 'f3', to: 'e5', goal: 'Your knight on f3 can take the bishop on e5 or the pawn on g5. The pawn on h6 guards g5. Nothing guards e5. Take the free piece.', why: 'Nothing guarded the bishop, so you won 3 points for free. An unguarded piece is called hanging.' },
      { fen: 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', from: 'b5', to: 'c7', goal: 'The black king is on e8 and a black rook is on a8. Move your knight from b5 to c7 to attack both at once.', why: 'The knight checks the king and attacks the rook. That is a fork. Black must save the king, so you take the rook next.' },
      { fen: '4k3/3n4/8/8/8/8/8/4KB2 w - - 0 1', from: 'f1', to: 'b5', goal: 'The black knight on d7 stands in front of its king on e8. Move your bishop from f1 to b5, on the same diagonal as both.', why: 'That is a pin. If the knight moves, its king would be in check, so it is stuck.' },
      { fen: '8/8/8/8/q2k4/8/8/6KR w - - 0 1', from: 'h1', to: 'h4', goal: 'The black king is on d4 and the black queen is behind it on a4, all on rank 4. Move your rook from h1 to h4 to check the king along that rank.', why: 'That is a skewer. The king must step off rank 4, and then your rook takes the queen behind it.' },
      {
        type: 'choice', fen: 'r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1', goal: 'Your knight on c7 attacks the king on e8 and the rook on a8 at the same time. What is this called?',
        choices: [
          { t: 'A fork', ok: true, why: 'One piece attacking two things at once is a fork. Knights are great at them.' },
          { t: 'A skewer', why: 'A skewer attacks two pieces on the same line, one behind the other. Here the knight jumps to two different targets, so it is a fork.' }
        ]
      }
    ]
  },
  {
    id: 'patterns', title: 'Checkmate patterns', tag: 'Goal of the game',
    intro: 'A few checkmate shapes come up again and again. Learn to spot them and you will find mates in your own games.',
    steps: [
      { type: 'mate', fen: '7k/R7/8/8/8/8/8/1R4K1 w - - 0 1', from: 'b1', to: 'b8', goal: 'Two rooks. Your rook on a7 guards the whole of rank 7. Check the black king on h8 with your other rook, on b1, and he has nowhere to go.', why: 'One rook guards a rank and the other checks along the next one. This is called the ladder mate.' },
      { type: 'mate', fen: '7k/8/6K1/8/8/8/8/1Q6 w - - 0 1', from: 'b1', to: 'b8', goal: 'King and queen. Your king on g6 guards g7 and h7. Check the black king on h8 along the back rank with your queen on b1.', why: 'The king covers the escape squares and the queen gives check. Many games end this way.' },
      { type: 'mate', fen: '3r2k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1', from: 'd1', to: 'd8', goal: 'The black rook on d8 guards the back rank, but nothing guards the rook. Take it with your queen on d1, and see what happens to the king on g8.', why: 'The queen takes the rook and checks along the back rank, and the king\'s own pawns block him in. Back rank mate again.' }
    ]
  },
  {
    id: 'safety', title: 'Keeping pieces safe', tag: 'Defence',
    intro: 'Before every move, ask: is one of my pieces attacked? There are two simple fixes. Move the piece away, or guard it with another piece.',
    steps: [
      { fen: '4k3/8/8/3p4/4N3/8/8/4K3 w - - 0 1', from: 'e4', to: 'c3', goal: 'The black pawn on d5 attacks your knight on e4. Move the knight back to c3, where nothing can reach it.', why: 'Moving away is the simplest fix. In a game, press W to hear which of your pieces are in danger.' },
      { fen: '4k3/8/8/8/1r2B3/8/3P4/4K3 w - - 0 1', from: 'd2', to: 'd3', goal: 'The black rook on b4 attacks your bishop on e4. Guard the bishop by pushing your pawn from d2 to d3.', why: 'Now if the rook takes the bishop, your pawn takes the rook. Black would give 5 points to win 3, so the bishop is safe.' },
      {
        type: 'choice', fen: '7k/8/8/3p4/2Q5/8/8/4K3 w - - 0 1', goal: 'The black pawn on d5 attacks your queen on c4. If another of your pieces guarded the queen, could you leave her there?',
        choices: [
          { t: 'No, move the queen away', ok: true, why: 'A pawn is worth 1 and the queen 9. Even if you take back, you lose 8 points. A guard only helps when the attacker is worth as much as your piece, or more.' },
          { t: 'Yes, a guard is enough', why: 'A guard only helps when the attacker is worth as much as your piece, or more. Here the pawn is worth 1 and the queen 9.' }
        ]
      }
    ]
  },
  {
    id: 'draws', title: 'Stalemate and draws', tag: 'When nobody wins',
    intro: 'If a player is not in check but has no legal move, that is stalemate, and the game is a draw. A nearly won game can slip away this way. Games are also drawn when too few pieces remain to checkmate.',
    steps: [
      {
        type: 'choice', state: 'stalemate', fen: 'k7/2Q5/1K6/8/8/8/8/8 b - - 0 1', goal: 'Black to move. King on a8. White has a queen on c7 and a king on b6. The black king is not attacked, but every square it could go to is. What is this?',
        choices: [
          { t: 'Checkmate', why: 'Checkmate needs the king to be attacked, and this one is not.' },
          { t: 'Stalemate, a draw', ok: true, why: 'Black has no legal move and is not in check, so nobody wins.' }
        ]
      },
      {
        type: 'choice', state: 'checkmate', fen: 'k7/1Q6/1K6/8/8/8/8/8 b - - 0 1', goal: 'Now the white queen is on b7, next to the black king on a8, and the white king guards the queen. What is this?',
        choices: [
          { t: 'Checkmate', ok: true, why: 'The king is attacked, cannot capture the guarded queen, and has nowhere to go.' },
          { t: 'Stalemate, a draw', why: 'The queen is attacking the king, so this is check with no way out.' }
        ]
      }
    ]
  },
  {
    id: 'special', title: 'Special moves', tag: 'Rules to know',
    intro: 'Three rules surprise new players: castling, which moves the king and a rook together; en passant, a special pawn capture; and promotion, which you met in the pawn lesson.',
    steps: [
      { fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', from: 'e1', to: 'g1', goal: 'Castle on the king side. Move your king two squares from e1 to g1, and the rook on h1 jumps to the other side of it.', why: 'Castling tucks the king away and brings the rook out. Neither piece may have moved before, and the king may not be in check or pass through an attacked square.' },
      { fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', from: 'e1', to: 'c1', goal: 'Now castle on the queen side. Move your king two squares from e1 to c1.', why: 'The rook from a1 lands on d1. Same rules, the other direction.' },
      { fen: '7k/8/8/3pP3/8/8/8/4K3 w - d6 0 1', from: 'e5', to: 'd6', goal: 'Black\'s pawn just moved two squares, from d7 to d5, and landed beside your pawn on e5. Capture it en passant by moving your pawn diagonally to d6.', why: 'You capture the pawn as if it had moved only one square. You may do this only on the very next move.' }
    ]
  },
  {
    id: 'promote', title: 'Pawns into queens', tag: 'Rules to know',
    intro: 'A pawn that reaches the far side of the board becomes a new piece, nearly always a queen. Near the end of a game, a pawn with a clear road can win it.',
    steps: [
      { fen: '6k1/8/8/8/8/8/4P3/4K3 w - - 0 1', from: 'e2', to: 'e4', goal: 'Your pawn on e2 has a clear road ahead. Start it running: push it two squares to e4.', why: 'On its first move a pawn may go two squares. In a race, every square counts.' },
      { fen: '8/4P1k1/8/8/8/8/8/4K3 w - - 0 1', from: 'e7', to: 'e8', goal: 'Your pawn has reached e7. Push it to e8 to make a new queen.', why: 'The pawn became a queen on e8. Now you have a queen against a lone king, which wins.' },
      {
        type: 'choice', fen: '4Q3/6k1/8/8/8/8/8/4K3 b - - 0 1', goal: 'Why do players nearly always choose a queen when a pawn promotes?',
        choices: [
          { t: 'She is the strongest piece', ok: true, why: 'A queen is worth 9, more than any other piece. Very rarely a knight is better, when it gives check straight away.' },
          { t: 'The rules say it must be a queen', why: 'You may choose a queen, rook, bishop or knight. Players pick the queen because she is the strongest.' }
        ]
      }
    ]
  },
  {
    id: 'opening', title: 'Your first four moves', tag: 'Playing well',
    intro: 'A good start follows three ideas: take the centre with a pawn, bring out your knights and bishops, then castle to keep your king safe.',
    steps: [
      { fen: TC_START, from: 'e2', to: 'e4', goal: 'Take the centre. Push your pawn from e2 to e4.', why: 'The pawn claims the centre and opens lines for your queen and bishop.' },
      { fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2', from: 'g1', to: 'f3', goal: 'Black replied with a pawn to e5. Bring out a knight: g1 to f3.', why: 'The knight heads for the centre and attacks the pawn on e5.' },
      { fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', from: 'f1', to: 'c4', goal: 'Black brought out a knight to c6. Bring out your bishop: f1 to c4.', why: 'The bishop aims at f7, a weak square beside the black king.' },
      { fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', from: 'e1', to: 'g1', goal: 'Black brought out a bishop to c5. The squares next to your king are clear. Castle: move the king from e1 to g1.', why: 'Your king is safe and your rook is ready. You know enough to play a full game now.' }
    ]
  }
];

/* The "How to use" tour. It runs on the real board like a lesson, but each step checks that the
   learner did one thing the app can do. Extra step types:
     info      Read, then choose Next. `presets: true` offers the ways to play; `settings: true` shows
               speech, text size and contrast controls.
     do        Do the action named by `expect`: board (B), last (L), moves (M) or repeat (P).
     find      As in lessons. In the tour, arriving on the square counts, so arrow keys are enough.
     move      As in lessons. `typed: true` means the move must be typed in the command box.
   `pre` lists moves played after loading `fen`, so the last move is known. */
const TC_TOUR = {
  id: 'tour', title: 'How to use TouchChess', tag: 'How to use', tour: true,
  intro: 'This short tour shows you how the app works. You try each thing yourself and the tour tells you when it worked. It takes about three minutes. Skip it any time, and open it again with the Help button at the top.',
  steps: [
    { type: 'info', fen: TC_START, goal: 'If you use a screen reader such as VoiceOver, TalkBack, NVDA or JAWS, keep it on. The app is built to work with it. Choose Next step to begin.' },
    { type: 'find', start: 'e2', fen: TC_START, target: 'e4', goal: 'Moving around. Go to the board and move to the square e4. Keyboard: press Tab until you reach the board, then use the arrow keys. Each square says its name and what is on it, like "e2, white pawn". Touch: tap e4. Screen reader on a phone: swipe until you hear e4, then double-tap.', why: 'You found e4. Letters are files, a to h from left to right. Numbers are ranks, 1 to 8 going away from you.' },
    { fen: TC_START, from: 'e2', to: 'e4', goal: 'Pick up and drop. Go to the white pawn on e2 and press Enter or Space to pick it up. Touch: tap it. You will hear where it can go. Then go to e4 and press Enter again to drop it there. Tip: after picking up, T jumps straight to each square the piece can go to. To put a piece back, press Escape.', why: 'That is how every move is made: pick up, then drop.' },
    { fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2', from: 'g1', to: 'f3', typed: true, goal: 'Type a move. Black answered with a pawn to e5. Go to the box called "Type a move or command", type Nf3 and press Enter. That means knight to f3. Typing g1 f3 works too.', why: 'Typing works with braille displays and voice dictation as well.' },
    { type: 'do', start: 'f1', expect: 'board', fen: TC_START, pre: ['e4', 'e5', 'Nf3', 'Nc6'], goal: 'Hear the board. Go back to the board and press B. You will hear where every piece is. You can also type board, or use the Describe board button.', why: 'Press B whenever you lose track of the position.', hint: 'Tab to the board first, then press the letter B.' },
    { type: 'do', start: 'f1', expect: 'last', fen: TC_START, pre: ['e4', 'e5', 'Nf3', 'Nc6'], goal: 'Hear the last move. On the board, press L. You will hear the move that was just played. You can also type last.', why: 'The last move was Black\'s knight to c6. L always tells you what just happened.', hint: 'Tab to the board, then press the letter L.' },
    { type: 'do', start: 'f1', expect: 'moves', fen: TC_START, pre: ['e4', 'e5', 'Nf3', 'Nc6'], goal: 'Hear legal moves. On the board, go to one of your pieces, like the bishop on f1, and press M. You will hear every square it can go to. You can also type moves f1.', why: 'M works on any piece, even your opponent\'s, so you can check what they threaten.', hint: 'Move to a square with a piece on it, then press the letter M.' },
    { type: 'do', start: 'f1', expect: 'repeat', fen: TC_START, pre: ['e4', 'e5', 'Nf3', 'Nc6'], goal: 'Hear it again. Press P on the board, or use the Repeat button at the top of the screen, to hear the last message again. If the app\'s own voice is talking, X stops it.', why: 'P repeats, X stops. Both work any time.', hint: 'Tab to the board and press the letter P, or find the Repeat button near the top.' },
    { type: 'info', settings: true, fen: TC_START, goal: 'Make it yours. Try a setting below. App speech reads everything aloud with your device\'s voice. Leave it off if you use a screen reader, which already reads for you. Voice, speed, volume and more are on the Access tab.' },
    { type: 'info', fen: TC_START, goal: 'You are ready. Your own game is waiting on the Play tab, and the Learn tab has step-by-step lessons. In a lesson, press H for a hint. Open this tour again any time with the Help button at the top.' }
  ]
};
