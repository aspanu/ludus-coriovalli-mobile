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

function Board({ game, selectedPiece, legalMoves, disabled, onNodePress }) {
  const pieceByNode = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(game.pieces).map(([pieceId, piece]) => [piece.node, { pieceId, ...piece }]),
      ),
    [game.pieces],
  );

  return (
    <section className="board-stage" aria-label="Ludus Coriovalli game board">
      <div className="board" role="group" aria-label="Twenty-node game board">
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
          const classNames = [
            "node",
            piece ? `piece ${piece.side.toLowerCase()}` : "empty",
            isLegal ? "legal" : "",
            isSelected ? "selected" : "",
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
              style={nodeStyle(nodeId)}
              type="button"
              aria-label={label}
              aria-pressed={isSelected}
              disabled={disabled && !isLegal}
              onClick={() => onNodePress(nodeId, piece)}
            >
              {piece && <PieceMark side={piece.side} />}
              {isLegal && <Plus size={34} weight="bold" aria-hidden="true" />}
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

function Sheet({ title, eyebrow, onClose, children }) {
  return (
    <>
      <button className="sheet-backdrop" type="button" aria-label="Close panel" onClick={onClose} />
      <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div className="sheet-grip" aria-hidden="true" />
        <header className="sheet-header">
          <div>
            {eyebrow && <p className="sheet-eyebrow">{eyebrow}</p>}
            <h2 id="sheet-title">{title}</h2>
          </div>
          <button className="icon-button compact" type="button" aria-label="Close panel" onClick={onClose}>
            <X size={22} weight="bold" aria-hidden="true" />
          </button>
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
  const [game, setGame] = useState(() => createGame());
  const [selectedPiece, setSelectedPiece] = useState("D1");
  const [sheet, setSheet] = useState(null);
  const [thinking, setThinking] = useState(false);
  const [draftConfig, setDraftConfig] = useState({
    mode: "CPU",
    difficulty: "MEDIUM",
    humanSide: SIDES.HOUND,
  });
  const cpuTimer = useRef(null);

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
    if (game.status !== "PLAYING" || !isCpuTurn || cpuTimer.current) return;
    setThinking(true);
    const expectedTurn = game.turnCount;
    cpuTimer.current = window.setTimeout(() => {
      setGame((current) => {
        if (
          current.status !== "PLAYING" ||
          current.mode !== "CPU" ||
          current.currentPlayer !== current.cpuSide ||
          current.turnCount !== expectedTurn
        ) {
          return current;
        }
        const move = chooseCpuMove(current);
        return move ? commitMove(current, move) : current;
      });
      setSelectedPiece(null);
      setThinking(false);
      cpuTimer.current = null;
    }, 560);
  }, [game.currentPlayer, game.mode, game.status, game.turnCount, isCpuTurn]);

  useEffect(
    () => () => {
      if (cpuTimer.current) window.clearTimeout(cpuTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (game.status === "FINISHED") setSheet("result");
  }, [game.status]);

  function cancelCpuTurn() {
    if (cpuTimer.current) {
      window.clearTimeout(cpuTimer.current);
      cpuTimer.current = null;
    }
    setThinking(false);
  }

  function beginGame(config = draftConfig) {
    cancelCpuTurn();
    const nextGame = createGame(config);
    setGame(nextGame);
    setSelectedPiece(config.mode === "CPU" && config.humanSide === SIDES.HOUND ? "D1" : null);
    setSheet(null);
  }

  function openSheet(nextSheet) {
    if (nextSheet === "new") {
      setDraftConfig({
        mode: game.mode,
        difficulty: game.difficulty,
        humanSide: game.humanSide,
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

  const resultTitle = game.winner ? `${SIDE_LABELS[game.winner]} win` : "Game over";
  const resultCopy =
    game.reason === "TRAPPED"
      ? "The Hares have no legal move left."
      : game.reason === "BLOCKED"
        ? "The Hounds have no legal move left."
        : game.reason === "REPETITION"
          ? "The position repeated three times, so the Hares escape."
          : "The Hares survived all 50 moves.";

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
      />

      <div className="opponent-label" aria-live="polite">
        {game.mode === "CPU" ? (
          <>
            <Robot size={19} weight="bold" aria-hidden="true" />
            <strong>CPU</strong>
            <span>·</span>
            <span>{game.difficulty}</span>
          </>
        ) : (
          <>
            <UsersThree size={19} weight="bold" aria-hidden="true" />
            <strong>LOCAL</strong>
            <span>·</span>
            <span>2 PLAYER</span>
          </>
        )}
      </div>

      <BottomNav activeSheet={sheet} onOpen={openSheet} />

      <p className="sr-only" aria-live="polite">
        {thinking
          ? `CPU is choosing a ${SIDE_LABELS[game.currentPlayer]} move.`
          : `${SIDE_LABELS[game.currentPlayer]} to move. ${remaining} moves remain.`}
      </p>

      {sheet === "new" && (
        <Sheet title="New game" eyebrow="Choose your match" onClose={() => setSheet(null)}>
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
            <>
              <div className="field-group">
                <h3>Play as</h3>
                <div className="segment-grid two">
                  {[SIDES.HOUND, SIDES.HARE].map((side) => (
                    <SegmentedButton
                      key={side}
                      active={draftConfig.humanSide === side}
                      onClick={() => setDraftConfig((config) => ({ ...config, humanSide: side }))}
                    >
                      {SIDE_LABELS[side]}
                    </SegmentedButton>
                  ))}
                </div>
              </div>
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
            </>
          )}

          <button className="primary-button" type="button" onClick={() => beginGame()}>
            <GameController size={22} weight="bold" aria-hidden="true" />
            Start game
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
              <p>Select one of your pieces, then tap a glowing destination. Pieces move one step along a line to an empty node; they cannot jump.</p>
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
              <p>Hares thrive in the centre. Hounds are strongest when they advance as a connected line.</p>
            </section>
          </div>
        </Sheet>
      )}

      {sheet === "menu" && (
        <Sheet title="Game menu" eyebrow="Ludus Coriovalli" onClose={() => setSheet(null)}>
          <div className="menu-list">
            <button type="button" onClick={() => openSheet("new")}>
              <Plus size={22} weight="bold" aria-hidden="true" />
              <span><strong>New game</strong><small>Mode, side and difficulty</small></span>
            </button>
            <button type="button" onClick={() => openSheet("moves")}>
              <ListBullets size={22} weight="bold" aria-hidden="true" />
              <span><strong>Move history</strong><small>{game.turnCount} moves played</small></span>
            </button>
            <button type="button" onClick={() => openSheet("rules")}>
              <BookOpenText size={22} weight="bold" aria-hidden="true" />
              <span><strong>How to play</strong><small>Rules and strategy</small></span>
            </button>
            <button type="button" onClick={() => beginGame({
              mode: game.mode,
              difficulty: game.difficulty,
              humanSide: game.humanSide,
            })}>
              <ArrowCounterClockwise size={22} weight="bold" aria-hidden="true" />
              <span><strong>Restart position</strong><small>Keep the current setup</small></span>
            </button>
          </div>
          <div className="engine-note">
            <GearSix size={19} weight="bold" aria-hidden="true" />
            <span>CPU moves are calculated locally with alpha–beta search.</span>
          </div>
        </Sheet>
      )}

      {sheet === "result" && (
        <Sheet title={resultTitle} eyebrow="Match complete" onClose={() => setSheet(null)}>
          <div className="result-block">
            <div className={`result-icon ${game.winner?.toLowerCase()}`}>
              {game.winner && <PieceMark side={game.winner} />}
            </div>
            <p>{resultCopy}</p>
            <dl>
              <div><dt>Moves</dt><dd>{game.turnCount}</dd></div>
              <div><dt>Winner</dt><dd>{game.winner ? SIDE_LABELS[game.winner] : "—"}</dd></div>
            </dl>
          </div>
          <button className="primary-button" type="button" onClick={() => beginGame({
            mode: game.mode,
            difficulty: game.difficulty,
            humanSide: game.humanSide,
          })}>
            <ArrowCounterClockwise size={22} weight="bold" aria-hidden="true" />
            Play again
          </button>
        </Sheet>
      )}
    </div>
  );
}
