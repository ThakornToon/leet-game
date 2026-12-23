import test from "node:test";
import assert from "node:assert/strict";
import { solve } from "../games/stone-game-ii.js";

test("Stone Game II examples", () => {
  assert.equal(solve([2, 7, 9, 4, 4]).dp[0][1], 10);
  assert.equal(solve([1, 2, 3, 4, 5, 100]).dp[0][1], 104);
});

test("optimal turns obey M and reproduce the first player's score", () => {
  for (const piles of [[1], [3, 1], [2, 7, 9, 4, 4], [1, 2, 3, 4, 5, 100]]) {
    const { turns, dp } = solve(piles);
    let index = 0, m = 1, score = 0;
    for (const turn of turns) {
      assert.equal(turn.i, index);
      assert.equal(turn.m, m);
      assert.ok(turn.x >= 1 && turn.x <= 2 * m);
      if (turn.player === 0) score += turn.score;
      index += turn.x;
      m = Math.max(m, turn.x);
    }
    assert.equal(index, piles.length);
    assert.equal(score, dp[0][1]);
  }
});
