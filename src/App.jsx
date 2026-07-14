import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowCounterClockwise,
  BookOpenText,
  Check,
  GameController,
  GearSix,
  ListBullets,
  Plus,
  Question,
  Robot,
  SlidersHorizontal,
  Trophy,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import "@fontsource/orbitron/latin-700.css";
import "@fontsource/barlow-condensed/latin-400.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";

import hareMark from "./assets/hare-mark.png";
import houndMark from "./assets/hound-mark.png";
import {
  EDGES,
  NODES,
  SIDES,
  TURN_LIMIT,
  chooseCpuMove,
  compareHareScores,
  commitMove,
  createGame,
  getLegalDestinations,
} from "./game.js";

const ICONS = {
  [SIDES.HOUND]: houndMark,
  [SIDES.HARE]: hareMark,
};

const SIDE_LABELS = {
  [SIDES.HOUND]: "Hounds",
  [SIDES.HARE]: "Hares",
};

const DEFAULT_MATCH_CONFIG = {
  mode: "CPU",
  difficulty: "MEDIUM",
};

const CPU_MOVE_DELAY = 90;

function humanSideForRound(round) {
  return round === 1 ? SIDES.HOUND : SIDES.HARE;
}

function competitorForSide(mode, round, side) {
  if (mode === "CPU") return side === humanSideForRound(round) ? "You" : "CPU";
  if (round === 1) return side === SIDES.HOUND ? "Player 1" : "Player 2";
  return side === SIDES.HOUND ? "Player 2" : "Player 1";
}

function hareCompetitor(mode, round) {
  return competitorForSide(mode, round, SIDES.HARE);
}

function firstMovablePiece(game, side) {
  return Object.entries(game.pieces).find(
    ([pieceId, piece]) => piece.side === side && getLegalDestinations(pieceId, game.pieces).length > 0,
  )?.[0] ?? null;
}

const NODE_LABELS = {
  A0: "top left outer node",
  A1: "top centre outer node",
  A2: "top right outer node",
  U0: "upper row, far left",
  U1: "upper row, inner left",
  U2: "upper row, centre",
  U3: "upper row, inner right",
  U4: "upper row, far right",
  L1: "left flank, upper",
  R1: "right flank, upper",
  L2: "left flank, lower",
  R2: "right flank, lower",
  D0: "lower row, far left",
  D1: "lower row, inner left",
  D2: "lower row, centre",
  D3: "lower row, inner right",
  D4: "lower row, far right",
  B0: "bottom left outer node",
  B1: "bottom centre outer node",
  B2: "bottom right outer node",
};

function nodeStyle(nodeId) {
  const node = NODES[nodeId];
  return {
    left: `${(node.x / 360) * 100}%`,
    top: `${(node.y / 500) * 100}%`,
  };
}

function PieceMark({ side, className = "" }) {
  return <img className={`piece-mark ${className}`} src={ICONS[side]} alt="" draggable="false" />;
}

function Board({ game, selectedPiece, legalMoves, disabled, onNodePress, onSelectPiece, onMovePiece }) {
  const boardRef = useRef(null);
  const [drag, setDrag] = useState(null);
  const pieceByNode = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(game.pieces).map(([pieceId, piece]) => [piece.node, { pieceId, ...piece }]),
      ),
    [game.pieces],
  );

  function nearestLegalTarget(pieceId, clientX, clientY) {
    const board = boardRef.current;
    if (!board) return null;

    const rect = board.getBoundingClientRect();
    const destinations = getLegalDestinations(pieceId, game.pieces);
    const dropRadius = Math.max(46, rect.width * 0.14);
    let nearest = null;
    let nearestDistance = Infinity;

    for (const nodeId of destinations) {
      const node = NODES[nodeId];
      const nodeX = rect.left + (node.x / 360) * rect.width;
      const nodeY = rect.top + (node.y / 500) * rect.height;
      const distance = Math.hypot(clientX - nodeX, clientY - nodeY);
      if (distance <= dropRadius && distance < nearestDistance) {
        nearest = nodeId;
        nearestDistance = distance;
      }
    }

    return nearest;
  }

  function startDrag(event, piece) {
    if (disabled || piece?.side !== game.currentPlayer) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    onSelectPiece(piece.pieceId);
    setDrag({
      pieceId: piece.pieceId,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dx: 0,
      dy: 0,
      moved: false,
      target: null,
    });
  }

  function updateDrag(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const moved = drag.moved || Math.hypot(dx, dy) > 5;
    const target = moved ? nearestLegalTarget(drag.pieceId, event.clientX, event.clientY) : null;
    setDrag((current) => current && { ...current, dx, dy, moved, target });
  }

  function finishDrag(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    const target = nearestLegalTarget(drag.pieceId, event.clientX, event.clientY);
    const moved = drag.moved || Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 5;
    setDrag(null);
    if (moved && target) onMovePiece(drag.pieceId, target);
  }

  return (
    <section className="board-stage" aria-label="Ludus Coriovalli game board">
      <div ref={boardRef} className="board" role="group" aria-label="Twenty-node game board">
        <svg className="board-edges" viewBox="0 0 360 500" aria-hidden="true">
          {EDGES.map(([from, to]) => (
            <line
              key={`${from}-${to}`}
              x1={NODES[from].x}
              y1={NODES[from].y}
              x2={NODES[to].x}
              y2={NODES[to].y}
            />
          ))}
        </svg>

        {Object.keys(NODES).map((nodeId) => {
          const piece = pieceByNode[nodeId];
          const isLegal = legalMoves.includes(nodeId);
          const isSelected = piece?.pieceId === selectedPiece;
          const isDragging = Boolean(piece && drag && piece.pieceId === drag.pieceId);
          const isDragTarget = nodeId === drag?.target;
          const classNames = [
            "node",
            piece ? `piece ${piece.side.toLowerCase()}` : "empty",
            isLegal ? "legal" : "",
            isSelected ? "selected" : "",
            isDragging ? "dragging" : "",
            isDragTarget ? "drag-target" : "",
          ]
            .filter(Boolean)
            .join(" ");

          const label = isLegal
            ? `Move selected piece to ${NODE_LABELS[nodeId]}`
            : piece
              ? `${SIDE_LABELS[piece.side]} piece ${piece.pieceId} at ${NODE_LABELS[nodeId]}`
              : `Empty ${NODE_LABELS[nodeId]}`;

          return (
            <button
              key={nodeId}
              className={classNames}
              style={{
                ...nodeStyle(nodeId),
                ...(isDragging
                  ? { "--drag-x": `${drag.dx}px`, "--drag-y": `${drag.dy}px` }
                  : {}),
              }}
              type="button"
              aria-label={label}
              aria-pressed={isSelected}
              aria-grabbed={isDragging || undefined}
              disabled={disabled && !isLegal}
              onPointerDown={(event) => {
                if (piece) startDrag(event, piece);
                else if (isLegal && selectedPiece) {
                  event.preventDefault();
                  onMovePiece(selectedPiece, nodeId);
                }
              }}
              onPointerMove={piece ? updateDrag : undefined}
              onPointerUp={piece ? finishDrag : undefined}
              onPointerCancel={piece ? () => setDrag(null) : undefined}
              onClick={(event) => {
                if (event.detail === 0) onNodePress(nodeId, piece);
              }}
            >
              {piece && <PieceMark side={piece.side} />}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function SegmentedButton({ active, children, onClick, icon: Icon }) {
  return (
    <button
      className={`segment ${active ? "active" : ""}`}
      type="button"
      aria-pressed={active}
      onClick={onClick}
    >
      {Icon && <Icon size={20} weight="bold" aria-hidden="true" />}
      <span>{children}</span>
      {active && <Check className="segment-check" size={16} weight="bold" aria-hidden="true" />}
    </button>
  );
}

function Sheet({ title, eyebrow, onClose, children, dismissible = true }) {
  return (
    <>
      {dismissible ? (
        <button className="sheet-backdrop" type="button" aria-label="Close panel" onClick={onClose} />
      ) : (
        <div className="sheet-backdrop" aria-hidden="true" />
      )}
      <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div className="sheet-grip" aria-hidden="true" />
        <header className="sheet-header">
          <div>
            {eyebrow && <p className="sheet-eyebrow">{eyebrow}</p>}
            <h2 id="sheet-title">{title}</h2>
          </div>
          {dismissible && (
            <button className="icon-button compact" type="button" aria-label="Close panel" onClick={onClose}>
              <X size={22} weight="bold" aria-hidden="true" />
            </button>
          )}
        </header>
        <div className="sheet-content">{children}</div>
      </section>
    </>
  );
}

function BottomNav({ activeSheet, onOpen }) {
  return (
    <nav className="bottom-nav" aria-label="Game actions">
      <div className="bottom-actions">
        <button
          className={activeSheet === "new" ? "active" : ""}
          type="button"
          onClick={() => onOpen("new")}
        >
          <Plus size={29} weight="bold" aria-hidden="true" />
          <span>New</span>
        </button>
        <button
          className={activeSheet === "moves" ? "active" : ""}
          type="button"
          onClick={() => onOpen("moves")}
        >
          <ListBullets size={29} weight="bold" aria-hidden="true" />
          <span>Moves</span>
        </button>
        <button
          className={activeSheet === "rules" ? "active" : ""}
          type="button"
          onClick={() => onOpen("rules")}
        >
          <Question size={29} weight="bold" aria-hidden="true" />
          <span>Rules</span>
        </button>
      </div>
    </nav>
  );
}

export function App() {
  const [match, setMatch] = useState({ round: 1, scores: [], config: DEFAULT_MATCH_CONFIG });
  const [game, setGame] = useState(() => createGame({
    ...DEFAULT_MATCH_CONFIG,
    humanSide: humanSideForRound(1),
  }));
  const [selectedPiece, setSelectedPiece] = useState("D1");
  const [sheet, setSheet] = useState(null);
  const [thinking, setThinking] = useState(false);
  const [draftConfig, setDraftConfig] = useState(DEFAULT_MATCH_CONFIG);
  const cpuTimer = useRef(null);
  const gameRef = useRef(game);
  const recordedRound = useRef(null);

  const legalMoves = selectedPiece
    ? getLegalDestinations(selectedPiece, game.pieces)
    : [];
  const remaining = Math.max(0, TURN_LIMIT - game.turnCount);
  const isCpuTurn = game.mode === "CPU" && game.currentPlayer === game.cpuSide;
  const canPlay = game.status === "PLAYING" && !thinking && !isCpuTurn;
  const turnTitle = thinking
    ? "CPU THINKING"
    : `${game.currentPlayer === SIDES.HOUND ? "HOUNDS" : "HARES"} TO MOVE`;

  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  useEffect(() => {
    if (game.status !== "PLAYING" || !isCpuTurn || cpuTimer.current) return;
    setThinking(true);
    const expectedTurn = game.turnCount;
    cpuTimer.current = window.setTimeout(() => {
      const current = gameRef.current;
      if (
        current.status === "PLAYING" &&
        current.mode === "CPU" &&
        current.currentPlayer === current.cpuSide &&
        current.turnCount === expectedTurn
      ) {
        const move = chooseCpuMove(current);
        const next = move ? commitMove(current, move) : current;
        setGame(next);
        setSelectedPiece(
          next.status === "PLAYING" && next.currentPlayer === next.humanSide
            ? firstMovablePiece(next, next.humanSide)
            : null,
        );
      }
      setThinking(false);
      cpuTimer.current = null;
    }, CPU_MOVE_DELAY);
  }, [game.currentPlayer, game.mode, game.status, game.turnCount, isCpuTurn]);

  useEffect(
    () => () => {
      if (cpuTimer.current) window.clearTimeout(cpuTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (game.status !== "FINISHED" || recordedRound.current === match.round) return;
    recordedRound.current = match.round;
    const score = {
      round: match.round,
      competitor: hareCompetitor(match.config.mode, match.round),
      moves: game.turnCount,
      reason: game.reason,
    };
    setMatch((current) => ({
      ...current,
      scores: [...current.scores.filter((entry) => entry.round !== current.round), score],
    }));
    setSheet("result");
  }, [game.reason, game.status, game.turnCount, match.config.mode, match.round]);

  function cancelCpuTurn() {
    if (cpuTimer.current) {
      window.clearTimeout(cpuTimer.current);
      cpuTimer.current = null;
    }
    setThinking(false);
  }

  function startRound(round, config = match.config, scores = match.scores) {
    cancelCpuTurn();
    const humanSide = humanSideForRound(round);
    const nextGame = createGame({ ...config, humanSide });
    recordedRound.current = null;
    setMatch({ round, scores, config });
    setGame(nextGame);
    setSelectedPiece(
      config.mode === "CPU" && humanSide === SIDES.HARE
        ? null
        : firstMovablePiece(nextGame, SIDES.HOUND),
    );
    setSheet(null);
  }

  function beginMatch(config = draftConfig) {
    startRound(1, config, []);
  }

  function openSheet(nextSheet) {
    if (nextSheet === "new") {
      setDraftConfig({
        mode: game.mode,
        difficulty: game.difficulty,
      });
    }
    setSheet(nextSheet);
  }

  function handleNodePress(nodeId, piece) {
    if (!canPlay) return;

    if (selectedPiece && legalMoves.includes(nodeId)) {
      setGame((current) => commitMove(current, { pieceId: selectedPiece, toNode: nodeId }));
      setSelectedPiece(null);
      return;
    }

    if (piece?.side === game.currentPlayer) {
      setSelectedPiece((current) => (current === piece.pieceId ? null : piece.pieceId));
    } else {
      setSelectedPiece(null);
    }
  }

  function handleMove(pieceId, nodeId) {
    if (!canPlay) return;
    setGame((current) => commitMove(current, { pieceId, toNode: nodeId }));
    setSelectedPiece(null);
  }

  const liveRoundScore = {
    round: match.round,
    competitor: hareCompetitor(match.config.mode, match.round),
    moves: game.turnCount,
    reason: game.reason,
  };
  const resultScores = match.scores.some((score) => score.round === match.round)
    ? match.scores
    : [...match.scores, liveRoundScore];
  const outcome = match.round === 2 ? compareHareScores(resultScores) : null;
  const matchVerb = outcome?.winner === "You" ? "win" : "wins";
  const resultTitle = match.round === 1
    ? "Round 1 complete"
    : outcome?.tied
      ? "Match tied"
      : `${outcome?.winner ?? "Match"} ${matchVerb}`;
  const resultCopy = match.round === 1
    ? `${liveRoundScore.competitor} lasted ${game.turnCount} moves as the Hares. Now swap sides.`
    : outcome?.tied
      ? `Both Hare rounds lasted ${game.turnCount} moves.`
      : `${outcome?.winner} lasted longer as the Hares and ${matchVerb} the match.`;

  return (
    <div className="mobile-prototype app-shell">
      <header className="top-bar">
        <button className="icon-button" type="button" aria-label="Open rules" onClick={() => openSheet("rules")}>
          <Question size={24} weight="bold" aria-hidden="true" />
        </button>
        <h1>Ludus</h1>
        <button className="icon-button" type="button" aria-label="Open menu" onClick={() => openSheet("menu")}>
          <SlidersHorizontal size={24} weight="bold" aria-hidden="true" />
        </button>
      </header>

      <section className={`turn-hud ${game.currentPlayer.toLowerCase()}`} aria-label="Current game status">
        <div className="turn-side">
          <PieceMark side={game.currentPlayer} className="hud-mark" />
          <p>{turnTitle}</p>
        </div>
        <div className="turn-count">
          <strong>{remaining}</strong>
          <span>Remain</span>
        </div>
      </section>

      <Board
        game={game}
        selectedPiece={selectedPiece}
        legalMoves={legalMoves}
        disabled={!canPlay}
        onNodePress={handleNodePress}
        onSelectPiece={setSelectedPiece}
        onMovePiece={handleMove}
      />

      <div className="opponent-label" aria-live="polite">
        {game.mode === "CPU" ? <Robot size={19} weight="bold" aria-hidden="true" /> : <UsersThree size={19} weight="bold" aria-hidden="true" />}
        <strong>ROUND {match.round}/2</strong>
        <span>·</span>
        <span>{competitorForSide(game.mode, match.round, game.currentPlayer)}</span>
        {game.mode === "CPU" && <span>· {game.difficulty}</span>}
      </div>

      <BottomNav activeSheet={sheet} onOpen={openSheet} />

      <p className="sr-only" aria-live="polite">
        {thinking
          ? `CPU is choosing a ${SIDE_LABELS[game.currentPlayer]} move.`
          : `${SIDE_LABELS[game.currentPlayer]} to move. ${remaining} moves remain.`}
      </p>

      {sheet === "new" && (
        <Sheet title="New match" eyebrow="Two rounds · sides swap" onClose={() => setSheet(null)}>
          <div className="field-group">
            <h3>Mode</h3>
            <div className="segment-grid two">
              <SegmentedButton
                active={draftConfig.mode === "CPU"}
                icon={Robot}
                onClick={() => setDraftConfig((config) => ({ ...config, mode: "CPU" }))}
              >
                Vs CPU
              </SegmentedButton>
              <SegmentedButton
                active={draftConfig.mode === "PVP"}
                icon={UsersThree}
                onClick={() => setDraftConfig((config) => ({ ...config, mode: "PVP" }))}
              >
                Local two player
              </SegmentedButton>
            </div>
          </div>

          {draftConfig.mode === "CPU" && (
            <div className="field-group">
              <h3>Difficulty</h3>
              <div className="segment-grid three">
                {["EASY", "MEDIUM", "HARD"].map((difficulty) => (
                  <SegmentedButton
                    key={difficulty}
                    active={draftConfig.difficulty === difficulty}
                    onClick={() => setDraftConfig((config) => ({ ...config, difficulty }))}
                  >
                    {difficulty.toLowerCase()}
                  </SegmentedButton>
                ))}
              </div>
            </div>
          )}

          <div className="match-note">
            <Trophy size={20} weight="bold" aria-hidden="true" />
            <span>Each competitor plays the Hares once. The longer Hare round wins.</span>
          </div>

          <button className="primary-button" type="button" onClick={() => beginMatch()}>
            <GameController size={22} weight="bold" aria-hidden="true" />
            Start match
          </button>
        </Sheet>
      )}

      {sheet === "moves" && (
        <Sheet title="Move history" eyebrow={`${game.turnCount} moves played`} onClose={() => setSheet(null)}>
          {game.moveLog.length === 0 ? (
            <div className="empty-state">
              <ListBullets size={34} weight="bold" aria-hidden="true" />
              <p>Your moves will appear here.</p>
            </div>
          ) : (
            <ol className="move-list">
              {game.moveLog.map((move) => (
                <li key={`${move.turn}-${move.pieceId}`}>
                  <span className={`move-turn ${move.side.toLowerCase()}`}>{move.turn}</span>
                  <PieceMark side={move.side} />
                  <span>
                    <strong>{SIDE_LABELS[move.side]}</strong>
                    <small>{move.pieceId}</small>
                  </span>
                  <code>
                    {move.fromNode} → {move.toNode}
                  </code>
                </li>
              ))}
            </ol>
          )}
        </Sheet>
      )}

      {sheet === "rules" && (
        <Sheet title="How to play" eyebrow="Four Hounds · Two Hares" onClose={() => setSheet(null)}>
          <div className="rules-copy">
            <section>
              <h3><GameController size={20} weight="bold" aria-hidden="true" /> The move</h3>
              <p>Tap a piece then a glowing destination, or drag the piece directly. Pieces move one step along a line to an empty node; they cannot jump.</p>
            </section>
            <section>
              <h3><PieceMark side={SIDES.HOUND} /> Hounds</h3>
              <p>Coordinate the four Hounds to leave both Hares without a legal move.</p>
            </section>
            <section>
              <h3><PieceMark side={SIDES.HARE} /> Hares</h3>
              <p>Stay mobile for 50 moves or repeat the same position three times to escape.</p>
            </section>
            <section>
              <h3><Trophy size={20} weight="bold" aria-hidden="true" /> Tip</h3>
              <p>A match has two rounds with sides swapped. Whoever lasts longer as the Hares wins.</p>
            </section>
          </div>
        </Sheet>
      )}

      {sheet === "menu" && (
        <Sheet title="Game menu" eyebrow="Ludus Coriovalli" onClose={() => setSheet(null)}>
          <div className="menu-list">
            <button type="button" onClick={() => openSheet("new")}>
              <Plus size={22} weight="bold" aria-hidden="true" />
              <span><strong>New match</strong><small>Two rounds with sides swapped</small></span>
            </button>
            <button type="button" onClick={() => openSheet("moves")}>
              <ListBullets size={22} weight="bold" aria-hidden="true" />
              <span><strong>Move history</strong><small>{game.turnCount} moves played</small></span>
            </button>
            <button type="button" onClick={() => openSheet("rules")}>
              <BookOpenText size={22} weight="bold" aria-hidden="true" />
              <span><strong>How to play</strong><small>Rules and strategy</small></span>
            </button>
            <button type="button" onClick={() => startRound(match.round, match.config, match.scores.filter((score) => score.round !== match.round))}>
              <ArrowCounterClockwise size={22} weight="bold" aria-hidden="true" />
              <span><strong>Restart round</strong><small>Keep the current match setup</small></span>
            </button>
          </div>
          <div className="engine-note">
            <GearSix size={19} weight="bold" aria-hidden="true" />
            <span>CPU moves are calculated locally with alpha–beta search.</span>
          </div>
        </Sheet>
      )}

      {sheet === "result" && (
        <Sheet
          title={resultTitle}
          eyebrow={match.round === 1 ? "Round 1 of 2" : "Match complete"}
          onClose={() => setSheet(null)}
          dismissible={false}
        >
          <div className="result-block">
            <div className="result-icon hare">
              <PieceMark side={SIDES.HARE} />
            </div>
            <p>{resultCopy}</p>
            <dl className="score-grid">
              {resultScores.map((score) => (
                <div key={score.round}>
                  <dt>{score.competitor}</dt>
                  <dd>{score.moves}<small> moves</small></dd>
                </div>
              ))}
            </dl>
          </div>
          <button
            className="primary-button"
            type="button"
            onClick={() => match.round === 1
              ? startRound(2, match.config, resultScores)
              : beginMatch(match.config)}
          >
            <ArrowCounterClockwise size={22} weight="bold" aria-hidden="true" />
            {match.round === 1 ? "Swap sides · Round 2" : "Play another match"}
          </button>
        </Sheet>
      )}
    </div>
  );
}
