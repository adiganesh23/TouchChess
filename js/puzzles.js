/* Puzzles. Each set runs like a lesson: one position per step, White to move, and the learner finds the move.
   Step types are the lesson types: `mate` accepts any checkmating move; a plain step needs `from`/`to`,
   or one of `alt` (more right answers, as 'fromto'). `pid` is the puzzle's permanent id: solved puzzles are
   remembered by it, and teacher codes count them, so never reuse or renumber one.
   The app adds a description of the position to every goal, so it can be solved without seeing the board.
   tests/test_app.py checks every answer with Stockfish. */
const TC_PUZZLES = [
  {
    id: 'pz-mate', title: 'Checkmate in one', tag: 'Puzzles', puzzle: true,
    intro: 'Each position has a checkmate in one move. Explore the board, find the move, and the puzzle is solved. Press H for a hint.',
    steps: [
      { pid: 'm01', type: 'mate', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', from: 'd1', to: 'd8', goal: 'Checkmate in one. The black king is behind its own pawns.', why: 'The rook checks along the back rank, and the pawns block every escape.' },
      { pid: 'm02', type: 'mate', fen: 'k7/8/1K6/8/8/8/7Q/8 w - - 0 1', from: 'h2', to: 'h8', goal: 'Checkmate in one. Your king already guards a7 and b7.', why: 'The queen checks along rank 8, and your king covers the other squares.' },
      { pid: 'm03', type: 'mate', fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', from: 'g5', to: 'f7', goal: 'Checkmate in one with the knight. The black king is boxed in by its own pieces.', why: 'The knight checks from f7, and the king cannot move because its own rook and pawns are in the way. This is a smothered mate.' },
      { pid: 'm04', type: 'mate', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', from: 'h5', to: 'f7', goal: 'Checkmate in one. Look at the weak square f7, beside the black king.', why: 'The queen takes on f7, guarded by the bishop on c4, and the king cannot take her. This is the scholar\'s mate.' },
      { pid: 'm05', type: 'mate', fen: 'k7/7R/8/8/8/8/8/6RK w - - 0 1', from: 'g1', to: 'g8', goal: 'Checkmate in one. Your rook on h7 guards rank 7.', why: 'The second rook checks along rank 8 while the first guards rank 7. A ladder mate.' },
      { pid: 'm06', type: 'mate', fen: '6k1/5p1p/5PpQ/8/8/8/8/6K1 w - - 0 1', from: 'h6', to: 'g7', goal: 'Checkmate in one. Your pawn on f6 is a strong helper.', why: 'The queen lands on g7, guarded by the pawn on f6, right beside the king.' },
      { pid: 'm07', type: 'mate', fen: '1k6/ppp5/8/8/8/8/8/4K2Q w - - 0 1', from: 'h1', to: 'h8', goal: 'Checkmate in one. The black king on b8 is behind three pawns.', why: 'The queen checks along the back rank, and the pawns stop the king stepping forward.' },
      { pid: 'm08', type: 'mate', fen: '7k/7p/5N2/8/8/8/8/6RK w - - 0 1', from: 'g1', to: 'g8', goal: 'Checkmate in one. Your knight on f6 guards g8 and h7.', why: 'The rook checks on g8, guarded by the knight, and the king has nowhere to go.' }
    ]
  },
  {
    id: 'pz-win', title: 'Win material', tag: 'Puzzles', puzzle: true,
    intro: 'In each position one move wins a piece, or more. Look for pieces nobody guards, forks, skewers and checks.',
    steps: [
      { pid: 'w01', fen: '4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', from: 'd1', to: 'd5', goal: 'Win material. Is anything left unguarded?', why: 'Nothing guarded the queen, so your rook takes her for free.' },
      { pid: 'w02', fen: '2q3k1/8/8/3N4/8/8/8/6K1 w - - 0 1', from: 'd5', to: 'e7', goal: 'Win material with the knight. Look for a check.', why: 'The knight checks the king and attacks the queen at once. After the king moves, you take the queen. A fork.' },
      { pid: 'w03', fen: '8/6q1/8/4k3/8/8/8/2B4K w - - 0 1', from: 'c1', to: 'b2', goal: 'Win material. The black king and queen stand on the same long diagonal.', why: 'The bishop checks the king, the king must step aside, and the bishop takes the queen behind it. A skewer.' },
      { pid: 'w04', fen: '7k/8/8/2r1p3/8/3N4/8/K7 w - - 0 1', from: 'd3', to: 'c5', goal: 'Win material. Your knight can take two things. Which one is worth more?', why: 'The rook is worth 5 points and the pawn only 1, and nothing guards the rook.' },
      { pid: 'w05', fen: '4k3/8/8/8/2q1B3/8/8/4R1K1 w - - 0 1', from: 'e4', to: 'd3', alt: ['e4d5'], goal: 'Win material. Your rook on e1 is behind your bishop, facing the black king.', why: 'The bishop steps aside and attacks the queen, and your rook gives check at the same moment. Black must answer the check, so the queen falls. A discovered check.' },
      { pid: 'w06', fen: 'k7/8/8/2n1b3/8/2P1P3/3P4/K7 w - - 0 1', from: 'd2', to: 'd4', goal: 'Win material with a pawn.', why: 'The pawn attacks the knight and the bishop at once, and your other pawns guard it. Black can save only one of them.' },
      { pid: 'w07', fen: '7k/8/8/8/8/8/3Q3K/r7 w - - 0 1', from: 'd2', to: 'd4', alt: ['d2c3', 'd2b2'], goal: 'Win material. The black rook on a1 has no guard.', why: 'The queen checks the king and attacks the rook at once. After the king moves, the rook falls.' },
      { pid: 'w08', fen: '3q4/6k1/8/8/3N4/8/8/6K1 w - - 0 1', from: 'd4', to: 'e6', goal: 'Win material with the knight. The black queen and king are both in reach of one square.', why: 'From e6 the knight checks the king on g7 and attacks the queen on d8. A royal fork.' }
    ]
  },
  {
    id: 'pz-mixed', title: 'Mixed challenge', tag: 'Puzzles', puzzle: true,
    intro: 'Checkmates and winning moves, mixed together. The goal says which one to look for.',
    steps: [
      { pid: 'x01', type: 'mate', fen: '6k1/5p1p/6p1/8/3Q4/8/1B6/6K1 w - - 0 1', from: 'd4', to: 'g7', goal: 'Checkmate in one. Your bishop on b2 sees the whole long diagonal.', why: 'The queen lands next to the king, guarded by the bishop from far away.' },
      { pid: 'x02', fen: '8/p7/6k1/8/8/P7/2r5/6KB w - - 0 1', from: 'h1', to: 'e4', goal: 'Win material with the bishop. Look for a check that also hits the rook.', why: 'From e4 the bishop checks the king and attacks the rook on c2. A fork.' },
      { pid: 'x03', type: 'mate', fen: '6k1/8/6K1/8/8/8/8/R7 w - - 0 1', from: 'a1', to: 'a8', goal: 'Checkmate in one. Your king guards the squares in front of the black king.', why: 'The rook checks along rank 8 and your king covers f7, g7 and h7.' },
      { pid: 'x04', fen: '4k3/8/8/4q3/8/8/8/R4K2 w - - 0 1', from: 'a1', to: 'e1', goal: 'Win material. The black queen stands on the same file as her king.', why: 'The rook pins the queen to her king, so she cannot get away. If she takes the rook, your king takes her.' },
      { pid: 'x05', type: 'mate', fen: 'rnbqkbnr/ppppp2p/5p2/6p1/4P3/2N5/PPPP1PPP/R1BQKBNR w KQkq - 0 3', from: 'd1', to: 'h5', goal: 'Checkmate in one. Black has opened the diagonal next to the king.', why: 'The queen checks from h5, and nothing can block on g6 or f7. The quickest mate there is.' },
      { pid: 'x06', fen: '1r4k1/P5pp/8/8/8/8/6PP/6K1 w - - 0 1', from: 'a7', to: 'b8', goal: 'Win material. Your pawn on a7 is one step from the far side.', why: 'The pawn takes the rook and becomes a queen, with check.' },
      { pid: 'x07', type: 'mate', fen: '5rk1/5ppp/8/6N1/8/8/8/6KQ w - - 0 1', from: 'h1', to: 'h7', goal: 'Checkmate in one. Your knight on g5 guards h7.', why: 'The queen takes on h7, guarded by the knight, and the king is boxed in by its own rook and pawns.' },
      { pid: 'x08', fen: '8/q7/8/8/3k4/8/7B/7K w - - 0 1', from: 'h2', to: 'g1', goal: 'Win material. The black king and queen share a diagonal.', why: 'The bishop checks along the diagonal, the king steps off it, and the bishop takes the queen. A skewer.' }
    ]
  }
];
