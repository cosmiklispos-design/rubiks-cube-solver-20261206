[![make.fun](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206) [![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/cosmiklispos-design/rubiks-cube-solver-20261206/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206) [![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/cosmiklispos-design/rubiks-cube-solver-20261206/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)

# Rubik's Cube Solver

A fast, deterministic Rubik's Cube solver for make.fun's
["Build the best Rubik's Cube solver, 6 December 2026" bounty](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
($150, 50 places). Pure JavaScript, no dependencies, runs fully offline.

## Approach

Kociemba's two-phase algorithm, implemented from scratch:

- `cube.mjs` — cubie model (corner/edge permutation + orientation), facelet
  parse/print in Kociemba order, coordinates (twist 2187, flip 2048, slice 495,
  corner/edge permutation 40320), move tables and BFS pruning tables.
- `solve.mjs` — phase-1 DFS to the subgroup G1, phase-2 DFS inside G1
  (first-solution mode, per-node cap, so many G1 nodes can be tried), then an
  improvement loop that re-searches for one move shorter, plus the inverse
  cube. **Each cube is solved in three whole-cube orientations** (UD, FB and
  RL as the phase-1 axis — rotations derived from 3D geometry, verified by
  `test-rot.mjs`) and the best solution is kept.
- `main.ts` — grader entry point: reads `cube.txt` per instance from
  `MAKEFUN_INPUT_DIR` (default `/input`), writes `solution.txt` per instance
  to `MAKEFUN_OUTPUT_DIR` (default `/output`).

All budgets are **node counts, never the wall clock**, so two runs of the same
input produce identical bytes.

## Local results (kit practice set, 10 cubes)

| Solver | Score / 1,000,000 | Avg. length |
|---|---|---|
| House baseline (two-phase 1.0.0) | 585,405 | — |
| This solver (single orientation) | 632,486 | 20.5 |
| **This solver (3 orientations)** | **647,708** | **20.3** |

10/10 practice cubes solved. Total ~225M nodes, ~16s on this machine — well
inside the grader's 60s wall for a set.

## Run

```sh
node main.ts            # reads /input, writes /output
node test-cube.mjs      # cube model tests
node test-rot.mjs       # rotation / move-mapping tests
node test-solve.mjs [N] # practice set, N = node budget per cube (default 6M)
```

## License

MIT — see [LICENSE](LICENSE).
