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
/* side: the colour the player learns. lines: [name, moves of both sides]. Names are the international ones. */
const O = (id, name, side, from, idea, lines) => ({ id, name, side, from, idea, lines });
export const OPENINGS = [
  O("italian", "Italian Game", "w", 0, "Aim the bishop at f7, castle early, then prepare d4 with the little pawn move c3.", [["Giuoco Pianissimo", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O"], ["Two Knights Defense", "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6 c3 Na5 Bb5"], ["Evans Gambit", "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 d6 Qb3 Qd7"]]),
  O("reply-e5", "King's Pawn Game", "b", 0, "Meet the centre with a pawn of your own, hit e4 with the knight and castle just as fast.", [["Two Knights Defense", "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 O-O d6 c3 O-O"], ["Two Knights, Knight Attack", "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6"], ["Ruy Lopez", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O"], ["Scotch Game", "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5"]]),
  O("london", "London System", "w", 0, "The same calm setup against almost anything: bishop out first, then a solid triangle of pawns.", [["Main line", "d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O"], ["Queen on b6", "d4 d5 Bf4 c5 e3 Nc6 Nf3 Nf6 c3 Qb6 Qb3 c4 Qc2"], ["King's Indian setup", "d4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 Nbd7 O-O"]]),
  O("scandi", "Scandinavian Defense", "b", 500, "Challenge e4 at once, bring the queen to a safe side square and develop around a solid c6.", [["Main line", "e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2 e6"], ["Modern Variation", "e4 d5 exd5 Nf6 d4 Nxd5 Nf3 g6 Be2 Bg7 O-O O-O"]]),
  O("scotch", "Scotch Game", "w", 700, "Open the centre on move three and use the free lines before Black has finished developing.", [["Mieses Variation", "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4"], ["Classical Variation", "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7 Bc4"]]),
  O("qgd", "Queen's Gambit Declined", "b", 800, "Hold the centre with e6, castle, and let the light bishop out on the long diagonal.", [["Tartakower Defense", "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6"], ["Exchange Variation", "d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 Be7 e3 O-O Bd3 Nbd7"], ["London System", "d4 d5 Bf4 c5 e3 Nc6 c3 Nf6 Nd2 e6 Ngf3 Bd6"]]),
  O("sicilian-w", "Sicilian, Alapin Variation", "w", 900, "Against the Sicilian, play c3 and d4 to build the full centre and avoid pages of theory.", [["Knight reply", "e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6 Bc4"], ["Queen reply", "e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 e6 Bd3 Nc6 O-O"]]),
  O("french-w", "French, Advance Variation", "w", 900, "Gain space with e5, guard d4 with c3, and keep Black's light bishop locked behind its pawns.", [["Main line", "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 Nh6 b4"], ["Caro-Kann Advance", "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 Nd7 O-O"]]),
  O("caro", "Caro-Kann Defense", "b", 1000, "Support d5 with a pawn, trade in the centre and bring the light bishop out before closing the door.", [["Classical Variation", "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7"], ["Advance Variation", "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O Nc6"], ["Exchange Variation", "e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4"]]),
  O("qg", "Queen's Gambit", "w", 1000, "Offer a side pawn to pull Black away from the centre, then develop with steady pressure on d5.", [["Queen's Gambit Declined", "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6"], ["Queen's Gambit Accepted", "d4 d5 c4 dxc4 e3 Nf6 Bxc4 e6 Nf3 c5 O-O a6"], ["Slav Defense", "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4"]]),
  O("vienna", "Vienna Game", "w", 1000, "Develop the queen's knight first and keep the pawn push f4 in reserve for a quick attack.", [["Vienna Gambit", "e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 d4 O-O Bd3"], ["Quiet line", "e4 e5 Nc3 Nc6 Bc4 Nf6 d3 Bc5 Nf3 d6 O-O O-O"]]),
  O("ruy", "Ruy Lopez", "w", 1200, "Press the knight that guards e5, castle, and build slowly with c3 and d4.", [["Closed Defense", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3"], ["Berlin Defense", "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 Re1 Nd6 Nxe5 Be7 Bf1"], ["Exchange Variation", "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4 Nxd4"]]),
  O("slav", "Slav Defense", "b", 1200, "Guard d5 with c6, so the light bishop stays free to come out before you play e6.", [["Main line", "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4"], ["Exchange Variation", "d4 d5 c4 c6 cxd5 cxd5 Nc3 Nc6 Nf3 Nf6 Bf4 Bf5"]]),
  O("french", "French Defense", "b", 1300, "Let White take space, then undermine the pawn chain with c5 and f6.", [["Winawer Variation", "e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7"], ["Tarrasch Variation", "e4 e6 d4 d5 Nd2 Nf6 e5 Nfd7 Bd3 c5 c3 Nc6 Ne2 cxd4 cxd4 f6"], ["Advance Variation", "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 Nh6 b4 cxd4"]]),
  O("sicilian", "Sicilian Defense", "b", 1400, "Trade a side pawn for a centre pawn and play for the half-open file on the queenside.", [["Najdorf Variation", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6"], ["Dragon Variation", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O"], ["Alapin Variation", "e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6"]]),
  O("english", "English Opening", "w", 1400, "Control d5 from the side with c4 and a long-range bishop on g2, and choose your centre later.", [["Reversed Sicilian", "c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2 Nb6 Nf3 Nc6 O-O"], ["Symmetrical Variation", "c4 c5 Nf3 Nf6 Nc3 Nc6 g3 g6 Bg2 Bg7 O-O O-O"]]),
  O("kid", "King's Indian Defense", "b", 1500, "Let White build a big centre, then strike at it with e5 and attack on the king's side.", [["Classical Variation", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6"], ["Fianchetto Variation", "d4 Nf6 c4 g6 Nf3 Bg7 g3 O-O Bg2 d6 O-O Nbd7 Nc3 e5"]]),
  O("nimzo", "Nimzo-Indian Defense", "b", 1600, "Pin the knight on c3, castle quickly, and fight for e4 with pieces instead of pawns.", [["Rubinstein System", "d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6"], ["Classical Variation", "d4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O a3 Bxc3+ Qxc3 d5 Nf3 dxc4"]]),
  O("sicilian-open", "Open Sicilian", "w", 1700, "Open the d-file, develop fast and castle queenside for a race of attacks.", [["Najdorf, English Attack", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2"], ["Yugoslav Attack", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 O-O-O"]]),
  O("catalan", "Catalan Opening", "w", 1800, "Combine c4 with a bishop on g2 and press on Black's queenside for the whole game.", [["Open Defense", "d4 Nf6 c4 e6 g3 d5 Bg2 dxc4 Nf3 Be7 O-O O-O Qc2 a6 Qxc4"], ["Closed Defense", "d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O Nbd7 Qc2 c6"]]),
];
/* goal: "win" means checkmate or a safe new queen; "draw" means holding on. The player has White in all of them. */
const PURE = new Set(["queen", "rook", "ladder", "bishops", "bn", "qrook"]); // judged only by what is left on the board
const E = (id, name, from, goal, fen, tip, k = "pawnEndgame") => ({ id, name, from, goal, fen: fen + " w - - 0 1", tip, k, pure: PURE.has(id) });
export const ENDINGS = [
  E("ladder", "Two rooks", 0, "win", "8/8/8/4k3/8/8/8/RR4K1", "Cut the king off row by row. One rook guards a row while the other gives check on the next.", "rookEndgame"),
  E("queen", "King and queen", 0, "win", "8/8/8/4k3/8/8/8/3QK3", "Use the queen to shrink the box, bring your king close, then give mate at the edge. Beware of stalemate.", ""),
  E("opposition", "King in front of the pawn", 400, "win", "4k3/8/8/4K3/4P3/8/8/8", "Lead with the king, not the pawn. Take the square facing the other king and make it step aside."),
  E("square", "Catch the pawn", 500, "draw", "8/8/8/7p/1k6/8/4K3/8", "Imagine a square from the pawn to its last row. If your king can step into it, you arrive in time."),
  E("corner", "The safe corner", 600, "draw", "8/8/8/8/1k6/p7/8/1K6", "Against a pawn on the edge, the corner in front of it is enough. Stay there and never be chased out."),
  E("rook", "King and rook", 700, "win", "8/8/8/4k3/8/8/8/R3K3", "The rook holds a line, the king does the pushing. When the kings face each other, a side check drives him back.", "rookEndgame"),
  E("hold", "Hold the pawn", 700, "draw", "8/8/8/4k3/4p3/8/4K3/8", "Stay in front of the pawn. When you must step back, go straight back, so you can face the king again."),
  E("outside", "The far passed pawn", 900, "win", "8/5pk1/6p1/8/P7/6P1/5PK1/8", "Your far pawn drags the enemy king away. Then your king walks to the pawns he left behind."),
  E("wrong", "The wrong bishop", 1100, "draw", "8/8/8/4b3/6kp/8/8/6K1", "This bishop cannot control the corner where the pawn wants to queen. Sit in the corner and wait."),
  E("qpawn", "Queen against pawn", 1200, "win", "6K1/8/8/8/8/8/3pk3/Q7", "Check until the king has to stand in front of its own pawn. Each time it does, your king gains a step.", ""),
  E("break", "Breakthrough", 1300, "win", "7k/ppp5/8/PPP5/8/8/8/7K", "Offer the middle pawn first. Whichever way Black takes, one of the others runs through."),
  E("lucena", "Building a bridge", 1300, "win", "1K1k4/1P6/8/8/8/8/r7/2R5", "Drive the king one file away, then lift your rook to the fourth row to block the checks.", "rookEndgame"),
  E("philidor", "The third-row defence", 1300, "draw", "8/8/8/8/3kp3/R7/7r/4K3", "Keep the rook on the third row so the king cannot come closer. Once the pawn steps forward, check from far behind.", "rookEndgame"),
  E("bishops", "Two bishops", 1500, "win", "8/8/8/4k3/8/8/8/2B1KB2", "Side by side, the bishops build a wall the king cannot cross. Bring your own king and push him into a corner.", ""),
  E("cutoff", "Cut the king off", 1500, "win", "1r6/8/5k2/8/2P5/2K5/8/4R3", "While your rook keeps the king on the far side of its file, your king and pawn walk up together.", "rookEndgame"),
  E("opposite", "Bishops of opposite colours", 1500, "draw", "8/8/2b1k3/3pp3/8/3K4/3B4/8", "Put your king and bishop on squares the other bishop can never touch, and let the pawns come no further.", ""),
  E("triangle", "Losing a move", 1700, "win", "8/2k5/8/p1PK4/P7/8/8/8", "Walk your king in a small triangle, so the same position comes back with the other side to move."),
  E("qrook", "Queen against rook", 2000, "win", "8/8/8/3k4/3r4/8/1Q6/1K6", "Bring your king up, then look for checks that hit king and rook at the same time.", ""),
  E("bn", "Bishop and knight", 2100, "win", "8/8/8/4k3/8/8/8/2B1K1N1", "Mate works only in the corner your bishop controls. Drive the king along the edge toward it, step by step.", ""),
];
/* Checkmate patterns and rarer ideas, each with its own puzzles. */
export const PATTERNS = [["smotheredMate", "Smothered mate"], ["operaMate", "Opera mate"], ["pillsburysMate", "Pillsbury's mate"], ["epauletteMate", "Epaulette mate"], ["anastasiaMate", "Anastasia's mate"], ["arabianMate", "Arabian mate"], ["hookMate", "Hook mate"], ["swallowstailMate", "Swallow's tail mate"], ["dovetailMate", "Dovetail mate"], ["morphysMate", "Morphy's mate"], ["cornerMate", "Corner mate"], ["triangleMate", "Triangle mate"], ["killBoxMate", "Kill box mate"], ["doubleBishopMate", "Double bishop mate"], ["blindSwineMate", "Blind swine mate"], ["vukovicMate", "Vukovic mate"], ["bodenMate", "Boden's mate"]];
export const IDEAS = [["discoveredCheck", "Discovered checks"], ["doubleCheck", "Double checks"], ["attraction", "Attraction"], ["clearance", "Clearance"], ["intermezzo", "In-between moves"], ["capturingDefender", "Remove the defender"], ["interference", "Interference"], ["xRayAttack", "X-ray attacks"], ["exposedKing", "Exposed king"], ["attackingF2F7", "Attack on f2 or f7"], ["queensideAttack", "Queenside attacks"], ["zugzwang", "Zugzwang"], ["enPassant", "En passant"], ["castling", "Castling"], ["bishopEndgame", "Bishop endgames"], ["knightEndgame", "Knight endgames"], ["queenEndgame", "Queen endgames"], ["queenRookEndgame", "Queen and rook endgames"]];
/* The course: seven stages. A stage asks for skills at a level, openings, endings, exercises and a win over a bot. */
export const STAGES = [
  { name: "First steps", from: 0, skills: ["hangingPiece", "mateIn1", "fork"], at: 700, lines: 1, ends: 2, safe: 5, beat: 600, games: 3 },
  { name: "Safe pieces", from: 600, skills: ["hangingPiece", "mateIn2", "pin", "opening"], at: 950, lines: 3, ends: 4, safe: 7, beat: 800, games: 10 },
  { name: "Simple tactics", from: 900, skills: ["fork", "pin", "skewer", "backRankMate"], at: 1200, lines: 6, ends: 6, safe: 8, beat: 1100, games: 20 },
  { name: "Making plans", from: 1200, skills: ["discoveredAttack", "defensiveMove", "pawnEndgame", "kingsideAttack"], at: 1450, lines: 10, ends: 9, safe: 9, beat: 1400, games: 35 },
  { name: "Club player", from: 1500, skills: ["deflection", "sacrifice", "rookEndgame", "trappedPiece"], at: 1700, lines: 16, ends: 12, safe: 9, beat: 1600, games: 55 },
  { name: "Deep calculation", from: 1750, skills: ["mateIn3", "quietMove", "sacrifice", "defensiveMove"], at: 1950, lines: 24, ends: 16, safe: 10, beat: 1900, games: 80 },
  { name: "Master class", from: 2000, skills: ["quietMove", "rookEndgame", "deflection", "mateIn3"], at: 2200, lines: 34, ends: 19, safe: 10, beat: 2200, games: 120 },
];
/* Short answers to what people wonder about: [group, question, answer]. */
export const GUIDE = [
  ["rules", "Castling", "King and rook move together, once per game. Neither may have moved, nothing may stand between them, and the king may not be in check, pass through check or land in it."],
  ["rules", "En passant", "When a pawn jumps two squares and lands beside yours, you may take it as if it had moved only one. You can do this only on the very next move."],
  ["rules", "Promotion", "A pawn that reaches the last row becomes a queen, rook, bishop or knight, whichever you choose. You can have more than one queen."],
  ["rules", "Stalemate", "If a player has no legal move and is not in check, the game is a draw at once. Watch out for it when you are far ahead."],
  ["rules", "When a game is drawn", "By agreement, by stalemate, when the same position appears three times, after fifty moves without a capture or pawn move, or when nobody has enough pieces left to give mate."],
  ["rules", "What the pieces are worth", "Pawn 1, knight 3, bishop 3, rook 5, queen 9. The number with a plus next to a name shows how far ahead that player is."],
  ["rules", "Reading moves", "Files are a to h, rows 1 to 8. N is knight, B bishop, R rook, Q queen, K king, and a pawn has no letter. x means takes, + check, # checkmate, O-O castles short."],
  ["review", "What the marks mean", ""],
  ["review", "What accuracy means", "It compares each of your moves with the engine's choice. 100% would be perfect play. A calm game scores higher than a wild one, so compare your own games over time."],
  ["review", "The bar above the board", "It shows who is better. More white means White is ahead. +1.0 is about one pawn, and M3 means checkmate in three."],
  ["review", "Trying your own moves", "Move any piece during a review to open an alternate line. Every move in it is judged too. Tap Back to game to return to where you were."],
  ["training", "Why my rating has a question mark", "We are still finding your level. After a few games against different bots the question mark disappears and your rating moves in smaller steps."],
  ["training", "How puzzles are chosen", "Your games and answers show which ideas you miss. Those come up more often, at a level you can just about solve, and missed puzzles return after one, four and twelve days."],
  ["training", "Rated, With help and Coached", "Rated games change your rating. With help gives you hints and take-backs, and Coached explains every move. Neither of those touches your rating."],
  ["app", "Playing without internet", "After the first visit, bots, puzzles, training and reviews all work offline. Sharing, the weekly board and online accounts need a connection."],
  ["app", "Where my progress is kept", "On this phone, encrypted, with a copy in your Telegram storage. Open the app with the same Telegram account on another phone and your progress follows."],
  ["app", "Online accounts", "Only your public username is needed. The app reads finished public games. It cannot play for you, see messages or change anything there."],
  ["app", "The phone buttons at the bottom", "In full screen the app keeps them hidden. If they come back after a swipe, tap the board once. You can change this under You, Full screen."],
  ["app", "Something looks wrong", "Close the app fully and open it again to get the newest version. Your games are safe. If it stays, use Report a problem under You."],
];
export const MARKS = { brilliant: "A sacrifice that works and is the best move.", great: "The only good move in the position.", best: "The engine's first choice.", excellent: "Almost as good as the best.", good: "Solid, though something better existed.", book: "Known opening theory.", inaccuracy: "A small step backwards.", mistake: "It costs a real part of your chances.", miss: "Your opponent slipped and it was not punished.", blunder: "It changes the game, usually by losing material or allowing mate." };
/* Chess words: [word, meaning]. */
export const WORDS = [
  ["Fork", "One piece attacks two or more at once."],
  ["Pin", "A piece cannot move, because something more valuable stands behind it."],
  ["Skewer", "The valuable piece is in front. When it moves, the one behind is lost."],
  ["Discovered attack", "One piece steps aside and another behind it attacks."],
  ["Zwischenzug", "A surprise move in between, before the expected capture."],
  ["Zugzwang", "Any move makes things worse, but you must move."],
  ["Tempo", "One turn. Win a tempo by making a threat while you develop."],
  ["Fianchetto", "A bishop placed on b2, g2, b7 or g7, on the longest diagonal."],
  ["Gambit", "A pawn offered in the opening for time and space."],
  ["The exchange", "A rook for a bishop or knight. It is worth about two pawns."],
  ["Open file", "A file with no pawns on it. Rooks belong there."],
  ["Passed pawn", "No enemy pawn can stop or take it on the way to the last row."],
  ["Isolated pawn", "No pawn of its own on the files next to it, so pieces must guard it."],
  ["Doubled pawns", "Two pawns of one colour on the same file."],
  ["Outpost", "A square for your knight that no enemy pawn can attack."],
  ["Battery", "Two pieces on one line, such as queen and rook."],
  ["Opposition", "The kings face each other with one square between. Whoever must move gives way."],
  ["Perpetual check", "Checks without end. The game becomes a draw."],
  ["Fortress", "A setup the stronger side cannot break into."],
  ["Blitz and rapid", "Blitz gives each player under ten minutes, rapid ten minutes or more."],
];
