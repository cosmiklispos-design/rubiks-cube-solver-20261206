import { readFileSync } from 'node:fs';
import { Cube, moveName, twistOf, flipOf, sliceOf, cornPermOf, edgeUDOf, midOf, initTables } from './cube.mjs';

const T = initTables();
const P = '/home/hatch/workspace/makefun-all/rubiks-cube-solver-01-run-20261206-kit/rubiks-cube-solver-01-run-20261206-kit/practice/input';
const OPP = [3, 4, 5, 0, 1, 2];
const P2 = [0, 1, 2, 9, 10, 11, 4, 13, 7, 16];
const P2FACE = [0, 0, 0, 3, 3, 3, 1, 4, 2, 5];
const SLICE_GOAL = 494;

const cube = Cube.fromFacelets(readFileSync(P + '/i001/cube.txt', 'utf8').trim());
console.log('root coords: t=', twistOf(cube.co), 'f=', flipOf(cube.eo), 's=', sliceOf(cube.ep));
console.log('root h1 =', Math.max(T.twistFlipPrun[twistOf(cube.co) * 2048 + flipOf(cube.eo)], T.sliceFlipPrun[sliceOf(cube.ep) * 2048 + flipOf(cube.eo)]));

// Phase-1 DFS only: count G1 nodes at each depth limit
let nodes = 0;
function p1count(t, f, s, d, d1, prevFace) {
  nodes++;
  if (nodes > 5000000) throw new Error('node cap');
  if (t === 0 && f === 0 && s === SLICE_GOAL) {
    console.log('  G1 found at depth', d);
    return 1;
  }
  if (d === d1) return 0;
  const h = Math.max(T.twistFlipPrun[t * 2048 + f], T.sliceFlipPrun[s * 2048 + f]);
  if (d + h > d1) return 0;
  let found = 0;
  for (let m = 0; m < 18; m++) {
    const face = (m / 3) | 0;
    if (face === prevFace || face === OPP[prevFace]) continue;
    found += p1count(T.twistMove[t * 18 + m], T.flipMove[f * 18 + m], T.sliceMove[s * 18 + m], d + 1, d1, face);
    if (found >= 5) return found;
  }
  return found;
}
for (let d1 = 0; d1 <= 12; d1++) {
  nodes = 0;
  try {
    const n = p1count(twistOf(cube.co), flipOf(cube.eo), sliceOf(cube.ep), 0, d1, -1);
    console.log('d1 =', d1, 'G1 found:', n, 'nodes:', nodes);
    if (n > 0) break;
  } catch (e) { console.log('d1 =', d1, 'nodes exceeded 5M'); break; }
}
