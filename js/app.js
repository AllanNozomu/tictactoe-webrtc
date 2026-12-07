import { emptyBoard, result, turnOf, isLegal, play } from './game.js';
import { hostGame, joinGame, normalizeCode, CODE_LENGTH } from './peer.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

// ---------- Screens & notices ----------
const screens = ['menu', 'busy', 'wait', 'game'];
function show(name) {
  for (const s of screens) $(`screen-${s}`).hidden = s !== name;
}
function notice(html, kind = 'info') {
  const el = $('notice');
  el.className = `notice ${kind === 'error' ? 'error' : ''}`;
  el.innerHTML = html;
  el.hidden = !html;
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function showError(err) {
  console.error(err);
  notice(escapeHtml(err.message || String(err)), 'error');
}

function startupNotice() {
  notice('');
}

// ---------- Player name ----------
const nameInput = $('name');
nameInput.value = localStorage.getItem('ttt-name') || '';
nameInput.addEventListener('input', () => localStorage.setItem('ttt-name', nameInput.value.trim()));
const myName = () => nameInput.value.trim() || 'Player';

// ---------- Game state ----------
let conn = null;        // active connection
let pending = null;     // hosting handle while waiting
let attempt = 0;        // increases when the user cancels, to drop stale results
let game = null;

function newGame(mySymbol, local = false) {
  return {
    local,  // true: both players share this screen, no connection
    me: mySymbol,
    them: mySymbol === 'X' ? 'O' : 'X',
    theirName: local ? 'Player 2' : 'Opponent',
    round: 1,
    board: emptyBoard(),
    scores: { me: 0, them: 0, draw: 0 },
    counted: false,
  };
}

// ---------- Board rendering ----------
const boardEl = $('board');
const cells = Array.from({ length: 9 }, (_, i) => {
  const b = document.createElement('button');
  b.className = 'cell';
  b.setAttribute('role', 'gridcell');
  b.setAttribute('aria-label', `Cell ${i + 1}`);
  b.addEventListener('click', () => onCellClick(i));
  boardEl.appendChild(b);
  return b;
});

function render() {
  if (!game) return;
  const res = result(game.board);
  const turn = turnOf(game.board, game.round);
  const myTurn = !res && turn === game.me;
  const canPlay = !res && (game.local || myTurn);

  cells.forEach((cell, i) => {
    const v = game.board[i];
    cell.textContent = v || '';
    cell.className = `cell ${v || ''}`;
    const playable = canPlay && !v;
    cell.disabled = !playable;
    if (playable) cell.classList.add('playable');
    if (res && res.line && res.line.includes(i)) cell.classList.add('win');
  });

  $('score-me').querySelector('.sym').textContent = game.me;
  $('score-me').querySelector('.sym').className = `sym ${game.me}`;
  $('score-me').querySelector('.who').textContent = game.local ? myName() : `${myName()} (you)`;
  $('score-me').querySelector('b').textContent = game.scores.me;
  $('score-them').querySelector('.sym').textContent = game.them;
  $('score-them').querySelector('.sym').className = `sym ${game.them}`;
  $('score-them').querySelector('.who').textContent = game.theirName;
  $('score-them').querySelector('b').textContent = game.scores.them;
  $('score-draw').querySelector('b').textContent = game.scores.draw;
  $('score-me').classList.toggle('turn', myTurn);
  $('score-them').classList.toggle('turn', !res && !myTurn);

  let status;
  if (game.local) {
    const nameOf = (sym) => (sym === game.me ? myName() : game.theirName);
    if (!res) status = `${nameOf(turn)}'s turn (${turn})`;
    else if (res.winner === 'draw') status = "It's a draw!";
    else status = `${nameOf(res.winner)} wins! 🎉`;
  }
  else if (!res) status = myTurn ? 'Your turn' : `Waiting for ${game.theirName}…`;
  else if (res.winner === 'draw') status = "It's a draw!";
  else if (res.winner === game.me) status = 'You win! 🎉';
  else status = `${game.theirName} wins`;
  $('status').textContent = status;
  $('btn-again').hidden = !res;
}

function countResult() {
  const res = result(game.board);
  if (!res || game.counted) return;
  game.counted = true;
  if (res.winner === 'draw') game.scores.draw++;
  else if (res.winner === game.me) game.scores.me++;
  else game.scores.them++;
}

function onCellClick(i) {
  if (game && game.local) {
    // Same rules as online play: whoever's turn it is plays this cell.
    const symbol = turnOf(game.board, game.round);
    if (!isLegal(game.board, game.round, symbol, i)) return;
    game.board = play(game.board, game.round, symbol, i);
    countResult();
    render();
    return;
  }
  if (!game || !conn || !isLegal(game.board, game.round, game.me, i)) return;
  game.board = play(game.board, game.round, game.me, i);
  conn.send({ t: 'move', round: game.round, i });
  countResult();
  render();
}

function startRound(round) {
  if (round <= game.round) return; // already there (both clicked at once)
  game.round = round;
  game.board = emptyBoard();
  game.counted = false;
  render();
}

function onMessage(msg) {
  if (!game) return;
  switch (msg.t) {
    case 'hello':
      game.theirName = String(msg.name || 'Opponent').slice(0, 16);
      break;
    case 'move':
      if (msg.round === game.round && isLegal(game.board, game.round, game.them, msg.i)) {
        game.board = play(game.board, game.round, game.them, msg.i);
        countResult();
      } else {
        console.warn('Ignored out-of-sync move', msg);
      }
      break;
    case 'again':
      if (Number.isInteger(msg.round)) startRound(msg.round);
      break;
    case 'bye':
      endConnection(`${game.theirName} left the game.`);
      return;
  }
  render();
}

function startConnection(connection, mySymbol) {
  conn = connection;
  game = newGame(mySymbol);
  conn.onmessage = onMessage;
  conn.onclose = () => endConnection('The connection to the other player was lost.');
  conn.send({ t: 'hello', name: myName() });
  notice('');
  show('game');
  render();
}

function endConnection(message) {
  if (conn) { conn.onclose = () => {}; conn.close(); }
  conn = null;
  game = null;
  show('menu');
  startupNotice();
  if (message) notice(escapeHtml(message), 'error');
}

// ---------- Host ----------
function joinLink(code) {
  return `${location.origin}${location.pathname}#join=${code}`;
}

$('btn-host').addEventListener('click', async () => {
  const my = ++attempt;
  notice('');
  $('busy-text').textContent = 'Creating a game…';
  show('busy');
  try {
    const handle = await hostGame();
    if (my !== attempt) { handle.cancel(); return; }
    pending = handle;
    $('room-code').textContent = handle.code;
    $('room-link').textContent = joinLink(handle.code);
    show('wait');
    const connection = await handle.connected;
    pending = null;
    if (my !== attempt) { connection.close(); return; }
    startConnection(connection, 'X');
  } catch (err) {
    pending = null;
    if (my !== attempt) return;
    show('menu');
    showError(err);
  }
});

$('btn-copy').addEventListener('click', async () => {
  const link = $('room-link').textContent;
  try {
    await navigator.clipboard.writeText(link);
    $('btn-copy').textContent = 'Copied!';
  } catch {
    $('btn-copy').textContent = 'Copy failed';
  }
  setTimeout(() => { $('btn-copy').textContent = 'Copy link'; }, 1500);
});

if (navigator.share) {
  $('btn-share').hidden = false;
  $('btn-share').addEventListener('click', () => {
    navigator.share({ title: 'Tic Tac Toe', text: `Join my tic tac toe game! Code: ${$('room-code').textContent}`, url: $('room-link').textContent })
      .catch(() => {});
  });
}

function cancelPending() {
  attempt++;
  if (pending) { pending.cancel(); pending = null; }
  show('menu');
}
$('btn-wait-cancel').addEventListener('click', cancelPending);
$('btn-busy-cancel').addEventListener('click', cancelPending);

// ---------- Local (same screen, no WebRTC) ----------
$('btn-local').addEventListener('click', () => {
  if (conn || pending) return;
  game = newGame('X', true);
  notice('');
  show('game');
  render();
});

// ---------- Join ----------
const codeInput = $('join-code');
codeInput.addEventListener('input', () => { codeInput.value = normalizeCode(codeInput.value); });

async function join(code) {
  code = normalizeCode(code);
  if (code.length !== CODE_LENGTH) {
    notice(`Enter the ${CODE_LENGTH}-character code from the host.`, 'error');
    return;
  }
  const my = ++attempt;
  notice('');
  $('busy-text').textContent = `Joining game ${code}…`;
  show('busy');
  try {
    const connection = await joinGame(code);
    if (my !== attempt) { connection.close(); return; }
    startConnection(connection, 'O');
  } catch (err) {
    if (my !== attempt) return;
    show('menu');
    showError(err);
  }
}

$('join-form').addEventListener('submit', (e) => {
  e.preventDefault();
  join(codeInput.value);
});

// ---------- In game ----------
$('btn-again').addEventListener('click', () => {
  if (!game || (!conn && !game.local)) return;
  const round = game.round + 1;
  if (conn) conn.send({ t: 'again', round });
  startRound(round);
});

$('btn-leave').addEventListener('click', () => {
  if (conn) conn.send({ t: 'bye' });
  // Give the message a moment to leave before closing the channel.
  const c = conn;
  conn = null;
  game = null;
  setTimeout(() => c && c.close(), 200);
  show('menu');
  startupNotice();
});

window.addEventListener('beforeunload', () => {
  if (conn) conn.send({ t: 'bye' });
  if (pending) pending.cancel();
});

// ---------- Start ----------
startupNotice();
show('menu');

// Join links look like .../#join=ABC123 (a ?room=ABC123 query works too).
function joinFromLink() {
  const linkCode = new URLSearchParams(location.hash.slice(1)).get('join') || params.get('room');
  if (!linkCode) return;
  // Drop the code from the address bar so a refresh doesn't rejoin a used room.
  history.replaceState(null, '', location.pathname + location.search);
  if (conn || pending) return; // already playing or hosting
  codeInput.value = normalizeCode(linkCode);
  join(linkCode);
}
window.addEventListener('hashchange', joinFromLink);
if (document.readyState === 'complete') joinFromLink();
else window.addEventListener('load', joinFromLink, { once: true });
