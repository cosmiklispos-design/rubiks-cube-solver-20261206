import { Cube, moveName, twistOf, flipOf, sliceOf, initTables } from './cube.mjs';

const T = initTables();
const OPP = [3, 4, 5, 0, 1, 2];
const SLICE_GOAL = 494;
const h1 = (t, f, s) => Math.max(T.twistFlipPrun[t * 2048 + f], T.sliceFlipPrun[s * 2048 + f]);

let seed = 999;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

let nodes = 0;
function p1(t, f, s, d, d1, prevFace, moves) {
  nodes++;
  if (nodes > 3000000) throw new Error('cap');
  if (t === 0 && f === 0 && s === SLICE_GOAL) return [...moves];
  if (d === d1) return null;
  if (d + h1(t, f, s) > d1) return null;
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

for (const k of [1, 3, 5, 8, 10, 12, 16]) {
  const cube = new Cube();
  const seq = [];
  for (let i = 0; i < k; i++) seq.push((rnd() * 18) | 0);
  cube.apply(seq);
  console.log(`--- scramble ${k} moves: ${seq.map(moveName).join(' ')}`);
  console.log('    root h1 =', h1(twistOf(cube.co), flipOf(cube.eo), sliceOf(cube.ep)));
  let found = null;
  for (let d1 = 0; d1 <= 12; d1++) {
    nodes = 0;
    try {
      const r = p1(twistOf(cube.co), flipOf(cube.eo), sliceOf(cube.ep), 0, d1, -1, []);
      if (r) { found = r; console.log(`    phase-1 depth ${d1} FOUND after ${nodes} nodes: ${r.map(moveName).join(' ')}`); break; }
    } catch (e) { console.log('    d1', d1, 'cap hit at', nodes); break; }
  }
  if (!found) console.log('    NO phase-1 solution up to depth 12!');
  // verify: apply found moves to cube, check G1
  if (found) {
    const g = cube.clone().apply(found);
    console.log('    verify G1: t=', twistOf(g.co), 'f=', flipOf(g.eo), 's=', sliceOf(g.ep), '(goal 0,0,494)');
  }
}
