// SPDX-License-Identifier: MIT
// Rubik's Cube solver for make.fun's rubiks-cube-solver-01-run-20261206.
// Kociemba two-phase search (cube.mjs / solve.mjs), solved in three whole-cube
// orientations (UD, FB, RL as the phase-1 axis) with the best solution kept.
// All budgets are node counts, never the wall clock, so two runs of the same
// input produce identical bytes.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName, initTables } from './cube.mjs';
import { solveCube } from './solve.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Total node budget for the whole set. At ~14M nodes/sec a 10-cube set uses
// ~225M nodes (~16s), comfortably inside the grader's 60s wall. Unused
// budget rolls over to later cubes.
const TOTAL_BUDGET = 300000000;

initTables();
const ids = readdirSync(I).sort();
let remaining = TOTAL_BUDGET;
for (let i = 0; i < ids.length; i++) {
  const id = ids[i];
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const share = Math.floor(remaining / (ids.length - i));
  const { moves, nodes } = solveCube(cube, share);
  remaining -= nodes;
  if (!moves) throw new Error(`no solution for ${id}`);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
