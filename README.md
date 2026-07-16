# Ludus Coriovalli

A mobile-first, open source web implementation of Ludus Coriovalli: four Hounds try to trap two Hares on a compact reconstructed Roman game board.

<p align="center">
  <img src="docs/game-mobile.jpg" width="390" alt="Ludus Coriovalli mobile game showing Hounds, Hares, a highlighted legal move, the two-round status, and bottom controls" />
</p>

## Why this version

The original web experience inspired a more phone-friendly pass. This implementation keeps the game in view, removes the blocking launch screen, uses large thumb targets, and makes legal moves impossible to miss.

## Features

- Responsive 390 × 844 primary play surface
- Player vs. CPU and local two-player modes
- Easy, medium, and hard CPU levels powered by local alpha–beta search
- Two-round matches automatically swap sides so each competitor plays the Hares once
- Exact 20-node board topology with detached outer corners
- Instant tap-to-move plus forgiving pointer drag-and-drop
- Large, high-contrast legal-move targets
- Move history, concise rules, keyboard focus states, and reduced-motion support
- No account, backend, tracking, or network request during play

## Development

```bash
npm install
npm run dev
```

Quality checks:

```bash
npm run check
```

## Game rules

Players alternate moving one piece to an adjacent empty node along a connecting line. The Hounds win when the Hares have no legal move. The Hares win by surviving 50 moves or by repeating the same position three times. A match contains two rounds with sides swapped; the competitor whose Hare round lasts longer wins the match.

## Technology

React 19, Vite, Phosphor Icons, generated custom piece marks, and a small framework-independent game engine in `src/game.js`.

## License

MIT. See [LICENSE](LICENSE).
