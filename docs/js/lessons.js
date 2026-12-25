/* The words of the training plan: one short lesson per skill, opening lines, and endings to play out.
 * SPDX-License-Identifier: GPL-3.0-or-later */
export const LESSONS = {
  hangingPiece: "A hanging piece has no defender, so it can be taken for free. After every move by your opponent, look at each piece and ask what protects it.",
  fork: "A fork attacks two things with one piece, and only one can be saved. Look for checks and jumps that also hit a loose piece. Knights are best at it.",
  pin: "A pinned piece cannot move without exposing something bigger behind it. Put a bishop, rook or queen on that line, then attack the pinned piece again.",
  skewer: "A skewer is a pin turned around: the big piece stands in front, has to move, and leaves the one behind it. Look for a king and queen on the same line.",
  discoveredAttack: "Move one piece out of the way and the piece behind it attacks. The piece you moved can make a threat of its own, so two things happen at once.",
  trappedPiece: "A trapped piece has no safe square left. When an enemy piece wanders into your side, count its exits before you attack it.",
  deflection: "When one piece guards two things, force it to deal with the first and take the second. Ask what each defender is busy with.",
  sacrifice: "Giving up material is right when the forced moves afterwards win more. Look at every check first and follow it to the end.",
  mateIn1: "Before any other thought, look at every check you can give. If the king has no square and nobody can block or capture, the game is over.",
  mateIn2: "The first move takes away the king's last squares, the second gives mate. Prefer checks, because they leave the fewest replies.",
  backRankMate: "A king behind its own pawns has no way out along the last row. Bring a rook or queen there, and give your own king a little window.",
  mateIn3: "Look for moves that leave only one reply each time. Work out the final picture first, then find the order that forces it.",
  kingsideAttack: "Attack the castled king with more pieces than it has defenders. Open a line first, then bring the queen in with support.",
  defensiveMove: "Before you play your own idea, find your opponent's best move. If it hurts, stop it first, or make sure your threat is bigger.",
  opening: "Three jobs in the first ten moves: a pawn in the centre, knights and bishops out, king castled. Move each piece once and keep the queen at home.",
  quietMove: "Not every strong move is a check or a capture. Sometimes the best one just takes away the last good square and lets the threat grow.",
  promotion: "A pawn close to the last row is worth far more than a pawn. Clear its path, and drive away the piece that blocks it.",
  pawnEndgame: "With only kings and pawns left, the king is your strongest piece. Walk it in front of your pawn and take the squares the other king needs.",
  rookEndgame: "Rooks belong behind passed pawns, yours or theirs. Keep your rook active and your king close to the action.",
};
/* side: the colour the player learns. moves: both sides, in order. */
export const OPENINGS = [
  { id: "italian", name: "Italian Game", side: "w", from: 0, moves: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O", idea: "Aim the bishop at f7, castle early, then prepare d4 with the little pawn move c3." },
  { id: "reply-e5", name: "Two Knights Defense", side: "b", from: 0, moves: "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 O-O d6 c3 O-O", idea: "Meet the centre with a pawn of your own, hit e4 with the knight and castle just as fast." },
  { id: "london", name: "London System", side: "w", from: 0, moves: "d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O", idea: "The same calm setup against almost anything: bishop out first, then a solid triangle of pawns." },
  { id: "qgd", name: "Queen's Gambit Declined", side: "b", from: 800, moves: "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6", idea: "Hold the centre with e6, castle, and let the light bishop out on the long diagonal." },
  { id: "caro", name: "Caro-Kann Defense", side: "b", from: 1000, moves: "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7", idea: "Support d5 with a pawn, trade in the centre and bring the light bishop out before closing the door." },
  { id: "qg", name: "Queen's Gambit", side: "w", from: 1000, moves: "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6", idea: "Offer a side pawn to pull Black away from the centre, then develop with steady pressure on d5." },
  { id: "sicilian", name: "Sicilian Defense", side: "b", from: 1400, moves: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6", idea: "Trade a side pawn for a centre pawn and play for the half-open file on the queenside." },
  { id: "kid", name: "King's Indian Defense", side: "b", from: 1500, moves: "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6", idea: "Let White build a big centre, then strike at it with e5 and attack on the king's side." },
];
/* goal: "win" means checkmate or a safe new queen; "draw" means holding on. The player has White in all of them. */
export const ENDINGS = [
  { id: "ladder", name: "Two rooks", from: 0, goal: "win", fen: "8/8/8/4k3/8/8/8/RR4K1 w - - 0 1", tip: "Cut the king off row by row. One rook guards a row while the other gives check on the next." },
  { id: "queen", name: "King and queen", from: 0, goal: "win", fen: "8/8/8/4k3/8/8/8/3QK3 w - - 0 1", tip: "Use the queen to shrink the box, bring your king close, then give mate at the edge. Beware of stalemate." },
  { id: "opposition", name: "King in front of the pawn", from: 400, goal: "win", fen: "4k3/8/8/4K3/4P3/8/8/8 w - - 0 1", tip: "Lead with the king, not the pawn. Take the square facing the other king and make it step aside." },
  { id: "rook", name: "King and rook", from: 700, goal: "win", fen: "8/8/8/4k3/8/8/8/R3K3 w - - 0 1", tip: "The rook holds a line, the king does the pushing. When the kings face each other, a side check drives him back." },
  { id: "hold", name: "Hold the pawn", from: 700, goal: "draw", fen: "8/8/8/4k3/4p3/8/4K3/8 w - - 0 1", tip: "Stay in front of the pawn. When you must step back, go straight back, so you can face the king again." },
  { id: "outside", name: "The far passed pawn", from: 900, goal: "win", fen: "8/5pk1/6p1/8/P7/6P1/5PK1/8 w - - 0 1", tip: "Your far pawn drags the enemy king away. Then your king walks to the pawns he left behind." },
  { id: "lucena", name: "Building a bridge", from: 1300, goal: "win", fen: "1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1", tip: "Drive the king one file away, then lift your rook to the fourth row to block the checks." },
  { id: "philidor", name: "The third-row defence", from: 1300, goal: "draw", fen: "8/8/8/8/3kp3/R7/7r/4K3 w - - 0 1", tip: "Keep the rook on the third row so the king cannot come closer. Once the pawn steps forward, check from far behind." },
];
