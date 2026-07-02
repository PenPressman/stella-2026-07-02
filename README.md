# Starfall Merge

A tiny browser physics game. Drop glowing cosmic orbs into a well; when two of
the same kind touch they fuse into the next celestial body up — stardust to
meteoroid to comet to moon to planet, all the way to a blazing star. Stack too
high and the well overflows.

It's a fresh, dependency-free take on the "drop-and-merge" puzzle: a canvas, a
small hand-rolled circle-physics loop, and no build step.

## How to run

It's a static page — just open it in a browser:

```
# from this directory, either open the file directly...
open index.html          # macOS   (use "start index.html" on Windows,
                         #          or "xdg-open index.html" on Linux)

# ...or serve it locally if your browser blocks file:// scripts
python3 -m http.server 8000
# then visit http://localhost:8000
```

**Play:** move the mouse (or drag a finger) to aim, click/tap to drop the orb.
Matching orbs merge and score points. Keep the pile below the dashed rim.

## Tests

```
npm test        # or: node --test
```

This runs the physics unit tests (merging, tier limits, gravity, wall/floor
containment) plus a smoke test that `index.html` loads its canvas and scripts.
Requires Node 18+ (uses the built-in test runner — no packages to install).

## What "working correctly" looks like

- `npm test` prints `# pass 6` and `# fail 0`.
- Opening `index.html` shows a starfield well with an orb hovering at the top
  that follows your cursor.
- Clicking drops the orb; it falls, bounces, and settles under gravity.
- Dropping two orbs of the **same** kind so they touch replaces them with a
  single larger orb, and the **Score** counter goes up.
- Letting the pile rise and rest above the dashed rim ends the game and shows a
  "Play again" button; your best score persists across rounds.
