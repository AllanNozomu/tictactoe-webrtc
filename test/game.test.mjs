import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyBoard, result, turnOf, isLegal, play, starterFor } from '../js/game.js';

const board = (s) => s.split('').map((c) => (c === '.' ? null : c));

test('empty board has no result and X starts round 1', () => {
  assert.equal(result(emptyBoard()), null);
  assert.equal(turnOf(emptyBoard(), 1), 'X');
});

test('starter alternates by round', () => {
  assert.equal(starterFor(1), 'X');
  assert.equal(starterFor(2), 'O');
  assert.equal(turnOf(emptyBoard(), 2), 'O');
  assert.equal(turnOf(board('O........'), 2), 'X');
});

test('detects rows, columns and diagonals', () => {
  assert.deepEqual(result(board('XXX.OO...')), { winner: 'X', line: [0, 1, 2] });
  assert.deepEqual(result(board('OX.OX.O..')), { winner: 'O', line: [0, 3, 6] });
  assert.deepEqual(result(board('X.O.XO..X')), { winner: 'X', line: [0, 4, 8] });
  assert.deepEqual(result(board('X.O.O.O.X')), { winner: 'O', line: [2, 4, 6] });
});

test('detects a draw', () => {
  assert.deepEqual(result(board('XOXXOOOXX')), { winner: 'draw' });
});

test('rejects illegal moves', () => {
  const b = board('X........');
  assert.equal(isLegal(b, 1, 'X', 1), false, 'not X turn');
  assert.equal(isLegal(b, 1, 'O', 0), false, 'occupied');
  assert.equal(isLegal(b, 1, 'O', 9), false, 'out of range');
  assert.equal(isLegal(b, 1, 'O', 1.5), false, 'not an integer');
  assert.equal(isLegal(board('XXX.OO...'), 1, 'O', 3), false, 'game over');
  assert.throws(() => play(b, 1, 'X', 1));
});

test('play returns a new board', () => {
  const b = emptyBoard();
  const n = play(b, 1, 'X', 4);
  assert.equal(b[4], null);
  assert.equal(n[4], 'X');
  assert.equal(turnOf(n, 1), 'O');
});
