import assert from "node:assert/strict";
import test from "node:test";

import {
  ADJACENCY,
  EDGES,
  NODES,
  SIDES,
  chooseCpuMove,
  commitMove,
  createGame,
  getLegalDestinations,
} from "./game.js";

test("board graph keeps the detached corners and uninterrupted centre", () => {
  assert.equal(Object.keys(NODES).length, 20);
  assert.equal(EDGES.length, 25);
  assert.deepEqual(ADJACENCY.A0, ["A1"]);
  assert.deepEqual(ADJACENCY.A2, ["A1"]);
  assert.deepEqual(ADJACENCY.B0, ["B1"]);
  assert.deepEqual(ADJACENCY.B2, ["B1"]);
  assert.ok(ADJACENCY.U2.includes("D2"));
});

test("starting Hound has one large-target destination", () => {
  const game = createGame();
  assert.deepEqual(getLegalDestinations("D1", game.pieces), ["U1"]);
});

test("committing a move hands the turn to the Hares", () => {
  const game = commitMove(createGame(), { pieceId: "D1", toNode: "U1" });
  assert.equal(game.currentPlayer, SIDES.HARE);
  assert.equal(game.turnCount, 1);
  assert.equal(game.moveLog[0].fromNode, "U0");
  assert.equal(game.moveLog[0].toNode, "U1");
});

test("CPU always chooses a legal move", () => {
  const afterHound = commitMove(createGame(), { pieceId: "D1", toNode: "U1" });
  const move = chooseCpuMove(afterHound, "MEDIUM");
  assert.ok(move);
  assert.ok(getLegalDestinations(move.pieceId, afterHound.pieces).includes(move.toNode));
});
