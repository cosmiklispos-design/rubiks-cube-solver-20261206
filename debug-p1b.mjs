import { readFileSync } from 'node:fs';
import { Cube, twistOf, flipOf, sliceOf, initTables } from './cube.mjs';

const T = initTables();
const P = '/home/hatch/workspace/makefun-all/rubiks-cube-solver-01-run-20261206-kit/rubiks-cube-solver-01-run-20261206-kit/practice/input';
const OPP = [3, 4, 5, 0, 1, 2];
const SLICE_GOAL = 494;

const cube = Cube.fromFacelets(readFileSync(P + '/i001/cube.txt', 'utf8').trim());
const h1 = (t, f, s) => Math.max(T.twistFlipPrun[t * 2048 + f], T.sliceFlipPrun[s * 2048 + f]);

let nodes = 0;
function p1(t, f, s, d, d1, prevFace, moves) {
  nodes++;
  if (nodes > 20000000) throw new Error('cap 20M');
  if (t === 0 && f === 0 && s === SLICE_GOAL) return [...moves];
  if (d === d1) return null;
  if (d + h1(t, f, s) > d1) return null;
  // greedy: order children by resulting h ascending
  const kids = [];
  for (let m = 0; m < 18; m++) {
    const face = (m / 3) | 0;
    if (face === prevFace || face === OPP[prevFace]) continue;
    const nt = T.twistMove[t * 18 + m], nf = T.flipMove[f * 18 + m], ns = T.sliceMove[s * 18 + m];
    kids.push([h1(nt, nf, ns), m, nt, nf, ns]);
  }
  kids.sort((a, b) => a[0] - b[0]);
  for (const [h, m, nt, nf, ns] of kids) {
    if (d + 1 + h > d1) continue;
    moves.push(m);
    const r = p1(nt, nf, ns, d + 1, d1, (m / 3) | 0, moves);
    if (r) return r;
    moves.pop();
  }
  return null;
}

for (let d1 = 8; d1 <= 12; d1++) {
  nodes = 0;
  const t0 = Date.now();
  let r = null;
  try { r = p1(twistOf(cube.co), flipOf(cube.eo), sliceOf(cube.ep), 0, d1, -1, []); } catch (e) { console.log('d1', d1, 'cap hit'); }
  console.log('d1 =', d1, 'nodes =', nodes, 'time =', Date.now() - t0, 'ms', r ? 'FOUND: ' + r.map((m) => 'URFDLB'[(m / 3) | 0] + ['', '2', "'"][m % 3]).join(' ') : 'none');
  if (r) break;
}
