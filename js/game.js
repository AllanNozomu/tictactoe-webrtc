// Pure game rules. No DOM, no network: easy to test.

export const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
  [0, 4, 8], [2, 4, 6],            // diagonals
];

export function emptyBoard() {
  return Array(9).fill(null);
}

export function other(symbol) {
  return symbol === 'X' ? 'O' : 'X';
}

/**
 * Returns { winner: 'X'|'O', line: [a,b,c] }, { winner: 'draw' } or null if the game goes on.
 */
export function result(board) {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  if (board.every(Boolean)) return { winner: 'draw' };
  return null;
}

/** Who starts a given round: X starts round 1, then they alternate. */
export function starterFor(round) {
  return round % 2 === 1 ? 'X' : 'O';
}

/** Whose turn it is, derived from the board so both peers always agree. */
export function turnOf(board, round) {
  const filled = board.filter(Boolean).length;
  const starter = starterFor(round);
  return filled % 2 === 0 ? starter : other(starter);
}

/** Returns true if `symbol` may play `index` right now. */
export function isLegal(board, round, symbol, index) {
  return Number.isInteger(index) && index >= 0 && index < 9 &&
    board[index] === null && result(board) === null &&
    turnOf(board, round) === symbol;
}

/** Returns a new board with the move applied. Throws on an illegal move. */
export function play(board, round, symbol, index) {
  if (!isLegal(board, round, symbol, index)) throw new Error('Illegal move');
  const next = board.slice();
  next[index] = symbol;
  return next;
}
