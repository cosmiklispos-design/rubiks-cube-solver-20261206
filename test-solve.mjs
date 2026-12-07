import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName, initTables } from './cube.mjs';
import { solveCube } from './solve.mjs';

const K = process.argv[2] ? +process.argv[2] : 6000000; // per-cube node budget
const t0 = Date.now();
initTables();
console.log('tables:', Date.now() - t0, 'ms');

const manifest = JSON.parse(readFileSync('practice-ref/manifest.json', 'utf8'));
const P = process.env.PRACTICE_DIR ?? '/home/hatch/workspace/makefun-all/rubiks-cube-solver-01-run-20261206-kit/rubiks-cube-solver-01-run-20261206-kit/practice/input';
let totalPts = 0, totalNodes = 0;
for (const inst of manifest.instances) {
  const cube = Cube.fromFacelets(readFileSync(join(P, inst.id, 'cube.txt'), 'utf8').trim());
  const t1 = Date.now();
  const { moves, nodes } = solveCube(cube, K);
  const dt = Date.now() - t1;
  totalNodes += nodes;
  if (!moves) { console.log(inst.id, 'NO SOLUTION'); continue; }
  const check = cube.clone().apply(moves);
  const ok = check.isSolved();
  const par = inst.key.par;
  const pts = ok ? 200 + 800 * Math.min(1, par / moves.length) ** 2 : 0;
  totalPts += pts;
  console.log(`${inst.id} par=${par} len=${moves.length} pts=${pts.toFixed(0)} nodes=${nodes} time=${dt}ms solved=${ok} :: ${moves.map(moveName).join(' ')}`);
}
console.log('TOTAL score:', Math.round(totalPts * 100), 'of 1000000; total nodes:', totalNodes, '; total time:', Date.now() - t0, 'ms');
