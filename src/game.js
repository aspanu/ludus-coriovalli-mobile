export const SIDES = {
  HOUND: "HOUND",
  HARE: "HARE",
};

export const TURN_LIMIT = 50;

export const NODES = {
  A0: { x: 90, y: 24 },
  A1: { x: 180, y: 24 },
  A2: { x: 270, y: 24 },
  U0: { x: 20, y: 104 },
  U1: { x: 100, y: 104 },
  U2: { x: 180, y: 104 },
  U3: { x: 260, y: 104 },
  U4: { x: 340, y: 104 },
  L1: { x: 20, y: 220 },
  R1: { x: 340, y: 220 },
  L2: { x: 20, y: 300 },
  R2: { x: 340, y: 300 },
  D0: { x: 20, y: 400 },
  D1: { x: 100, y: 400 },
  D2: { x: 180, y: 400 },
  D3: { x: 260, y: 400 },
  D4: { x: 340, y: 400 },
  B0: { x: 90, y: 478 },
  B1: { x: 180, y: 478 },
  B2: { x: 270, y: 478 },
};

export const EDGES = [
  ["A0", "A1"],
  ["A1", "A2"],
  ["A1", "U2"],
  ["U0", "U1"],
  ["U1", "U2"],
  ["U2", "U3"],
  ["U3", "U4"],
  ["U0", "L1"],
  ["L1", "L2"],
  ["L2", "D0"],
  ["U1", "L1"],
  ["L2", "D1"],
  ["U4", "R1"],
  ["R1", "R2"],
  ["R2", "D4"],
  ["U3", "R1"],
  ["R2", "D3"],
  ["D0", "D1"],
  ["D1", "D2"],
  ["D2", "D3"],
  ["D3", "D4"],
  ["U2", "D2"],
  ["D2", "B1"],
  ["B0", "B1"],
  ["B1", "B2"],
];

export const ADJACENCY = EDGES.reduce((graph, [from, to]) => {
  graph[from] ??= [];
  graph[to] ??= [];
  graph[from].push(to);
  graph[to].push(from);
  return graph;
}, {});

const INITIAL_PIECES = {
  D1: { side: SIDES.HOUND, node: "U0" },
  D2: { side: SIDES.HOUND, node: "L1" },
  D3: { side: SIDES.HOUND, node: "L2" },
  D4: { side: SIDES.HOUND, node: "D0" },
  H1: { side: SIDES.HARE, node: "R1" },
  H2: { side: SIDES.HARE, node: "R2" },
};

export function opponent(side) {
  return side === SIDES.HOUND ? SIDES.HARE : SIDES.HOUND;
}

export function compareHareScores(scores) {
  if (scores.length < 2) return null;
  const [first, second] = scores;
  if (first.moves === second.moves) return { winner: null, tied: true };
  return {
    winner: first.moves > second.moves ? first.competitor : second.competitor,
    tied: false,
  };
}

export function positionKey(pieces, currentPlayer) {
  const positions = Object.entries(pieces)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, piece]) => `${id}:${piece.node}`)
    .join("|");
  return `${currentPlayer}|${positions}`;
}

export function getLegalDestinations(pieceId, pieces) {
  const piece = pieces[pieceId];
  if (!piece) return [];
  const occupied = new Set(Object.values(pieces).map(({ node }) => node));
  return (ADJACENCY[piece.node] ?? []).filter((node) => !occupied.has(node));
}

export function getMovesForSide(side, pieces) {
  return Object.entries(pieces)
    .filter(([, piece]) => piece.side === side)
    .flatMap(([pieceId]) =>
      getLegalDestinations(pieceId, pieces).map((toNode) => ({ pieceId, toNode })),
    );
}

function movePieces(pieces, move) {
  return {
    ...pieces,
    [move.pieceId]: {
      ...pieces[move.pieceId],
      node: move.toNode,
    },
  };
}

function terminalResult(pieces, nextPlayer, turnCount, history) {
  if (getMovesForSide(nextPlayer, pieces).length === 0) {
    return {
      winner: opponent(nextPlayer),
      reason: nextPlayer === SIDES.HARE ? "TRAPPED" : "BLOCKED",
    };
  }

  const key = positionKey(pieces, nextPlayer);
  const repetitions = history.filter((position) => position === key).length;
  if (repetitions >= 3) {
    return { winner: SIDES.HARE, reason: "REPETITION" };
  }

  if (turnCount >= TURN_LIMIT) {
    return { winner: SIDES.HARE, reason: "SURVIVED" };
  }

  return null;
}

export function createGame({
  mode = "CPU",
  difficulty = "MEDIUM",
  humanSide = SIDES.HOUND,
} = {}) {
  const pieces = structuredClone(INITIAL_PIECES);
  const currentPlayer = SIDES.HOUND;
  return {
    mode,
    difficulty,
    humanSide,
    cpuSide: mode === "CPU" ? opponent(humanSide) : null,
    pieces,
    currentPlayer,
    turnCount: 0,
    history: [positionKey(pieces, currentPlayer)],
    moveLog: [],
    status: "PLAYING",
    winner: null,
    reason: null,
  };
}

export function commitMove(game, move) {
  if (game.status !== "PLAYING") return game;

  const piece = game.pieces[move.pieceId];
  if (!piece || piece.side !== game.currentPlayer) return game;
  if (!getLegalDestinations(move.pieceId, game.pieces).includes(move.toNode)) return game;

  const pieces = movePieces(game.pieces, move);
  const currentPlayer = opponent(game.currentPlayer);
  const turnCount = game.turnCount + 1;
  const history = [...game.history, positionKey(pieces, currentPlayer)];
  const result = terminalResult(pieces, currentPlayer, turnCount, history);

  return {
    ...game,
    pieces,
    currentPlayer,
    turnCount,
    history,
    moveLog: [
      {
        turn: turnCount,
        side: piece.side,
        pieceId: move.pieceId,
        fromNode: piece.node,
        toNode: move.toNode,
      },
      ...game.moveLog,
    ],
    status: result ? "FINISHED" : "PLAYING",
    winner: result?.winner ?? null,
    reason: result?.reason ?? null,
  };
}

const NODE_WEIGHT = Object.fromEntries(
  Object.keys(NODES).map((node) => [node, (ADJACENCY[node] ?? []).length]),
);

function evaluate(game, perspective) {
  if (game.winner) {
    const tempo = TURN_LIMIT - game.turnCount;
    return game.winner === perspective ? 100_000 + tempo : -100_000 - tempo;
  }

  const hareMoves = getMovesForSide(SIDES.HARE, game.pieces).length;
  const houndMoves = getMovesForSide(SIDES.HOUND, game.pieces).length;
  const hareFreedom = Object.values(game.pieces)
    .filter((piece) => piece.side === SIDES.HARE)
    .reduce((score, piece) => score + NODE_WEIGHT[piece.node], 0);
  const houndReach = Object.values(game.pieces)
    .filter((piece) => piece.side === SIDES.HOUND)
    .reduce((score, piece) => score + NODE_WEIGHT[piece.node], 0);

  const hareScore =
    hareMoves * 24 -
    houndMoves * 4 +
    hareFreedom * 7 -
    houndReach * 2 +
    game.turnCount * 1.4;

  return perspective === SIDES.HARE ? hareScore : -hareScore;
}

function search(game, depth, alpha, beta, perspective) {
  if (depth === 0 || game.status === "FINISHED") {
    return evaluate(game, perspective);
  }

  const moves = getMovesForSide(game.currentPlayer, game.pieces);
  const maximizing = game.currentPlayer === perspective;
  let best = maximizing ? -Infinity : Infinity;

  for (const move of moves) {
    const score = search(commitMove(game, move), depth - 1, alpha, beta, perspective);
    if (maximizing) {
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, score);
      beta = Math.min(beta, best);
    }
    if (beta <= alpha) break;
  }

  return best;
}

export function chooseCpuMove(game, difficulty = game.difficulty) {
  const moves = getMovesForSide(game.currentPlayer, game.pieces);
  if (moves.length <= 1) return moves[0] ?? null;

  if (difficulty === "EASY" && Math.random() < 0.45) {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const depth = difficulty === "HARD" ? 5 : difficulty === "MEDIUM" ? 3 : 1;
  const perspective = game.currentPlayer;
  let bestScore = -Infinity;
  let bestMoves = [];

  for (const move of moves) {
    const score = search(
      commitMove(game, move),
      depth - 1,
      -Infinity,
      Infinity,
      perspective,
    );
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}
