import { Cube, moveName } from './cube.mjs';

// Rotation permutations derived by 3D geometry (derive-rot.mjs, verified perm^4 == identity).
const RX90_PERM = [53, 52, 51, 50, 49, 48, 47, 46, 45, 11, 14, 17, 10, 13, 16, 9, 12, 15, 0, 1, 2, 3, 4, 5, 6, 7, 8, 18, 19, 20, 21, 22, 23, 24, 25, 26, 42, 39, 36, 43, 40, 37, 44, 41, 38, 35, 34, 33, 32, 31, 30, 29, 28, 27];
const RX90_INV = [18, 19, 20, 21, 22, 23, 24, 25, 26, 15, 12, 9, 16, 13, 10, 17, 14, 11, 27, 28, 29, 30, 31, 32, 33, 34, 35, 53, 52, 51, 50, 49, 48, 47, 46, 45, 38, 41, 44, 37, 40, 43, 36, 39, 42, 8, 7, 6, 5, 4, 3, 2, 1, 0];
// faceMap: letter L (face whose centre the sticker belongs to) becomes faceMap[L]
// after the rotation. moveMap[Y] = X: a turn of face Y in the rotated frame is
// a turn of face X originally. Faces U=0 R=1 F=2 D=3 L=4 B=5.
const RX90_FACE = { U: 'F', R: 'R', F: 'D', D: 'B', L: 'L', B: 'U' };
const RX90_FACE_INV = { U: 'B', R: 'R', F: 'U', D: 'F', L: 'L', B: 'D' };
const RX90_MOVE = [5, 1, 0, 2, 4, 3];
const RZ90_PERM = [11, 14, 17, 10, 13, 16, 9, 12, 15, 29, 32, 35, 28, 31, 34, 27, 30, 33, 20, 23, 26, 19, 22, 25, 18, 21, 24, 38, 41, 44, 37, 40, 43, 36, 39, 42, 2, 5, 8, 1, 4, 7, 0, 3, 6, 51, 48, 45, 52, 49, 46, 53, 50, 47];
const RZ90_INV = [42, 39, 36, 43, 40, 37, 44, 41, 38, 6, 3, 0, 7, 4, 1, 8, 5, 2, 24, 21, 18, 25, 22, 19, 26, 23, 20, 15, 12, 9, 16, 13, 10, 17, 14, 11, 33, 30, 27, 34, 31, 28, 35, 32, 29, 47, 50, 53, 46, 49, 52, 45, 48, 51];
const RZ90_FACE = { U: 'L', R: 'U', F: 'F', D: 'R', L: 'D', B: 'B' };
const RZ90_FACE_INV = { U: 'R', R: 'D', F: 'F', D: 'L', L: 'U', B: 'B' };
const RZ90_MOVE = [1, 3, 2, 4, 0, 5];

const rotateFacelets = (s, perm, faceMap) => { let o = ''; for (let i = 0; i < 54; i++) o += faceMap[s[perm[i]]]; return o; };
const rotateCube = (c, perm, faceMap) => Cube.fromFacelets(rotateFacelets(c.toFacelets(), perm, faceMap));
const mapMove = (m, moveMap) => moveMap[(m / 3) | 0] * 3 + (m % 3);

let fails = 0;
let seed = 4242;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

for (const [name, perm, inv, fm, fmi, mm] of [['Rx90', RX90_PERM, RX90_INV, RX90_FACE, RX90_FACE_INV, RX90_MOVE], ['Rz90', RZ90_PERM, RZ90_INV, RZ90_FACE, RZ90_FACE_INV, RZ90_MOVE]]) {
  // 1. rotate 4x = identity (via facelets)
  const c0 = new Cube();
  for (let i = 0; i < 15; i++) c0.turn((rnd() * 18) | 0);
  let s = c0.toFacelets();
  for (let k = 0; k < 4; k++) s = rotateFacelets(s, perm, fm);
  if (s !== c0.toFacelets()) { console.log('FAIL', name, 'perm^4'); fails++; }
  // 2. rotate then inverse = identity
  const back = rotateFacelets(rotateFacelets(c0.toFacelets(), perm, fm), inv, fmi);
  if (back !== c0.toFacelets()) { console.log('FAIL', name, 'inv'); fails++; }
  // 3. move mapping: apply m' to rotated cube, rotate back == apply map(m') to original
  for (let trial = 0; trial < 100; trial++) {
    const c = new Cube();
    for (let i = 0; i < 12; i++) c.turn((rnd() * 18) | 0);
    const mPrime = (rnd() * 18) | 0;
    const rot = rotateCube(c, perm, fm);
    rot.turn(mPrime);
    const backCube = rotateCube(rot, inv, fmi);
    const expected = c.clone().turn(mapMove(mPrime, mm));
    if (backCube.toFacelets() !== expected.toFacelets()) {
      console.log('FAIL', name, 'move map trial', trial, 'mPrime', moveName(mPrime), '->', moveName(mapMove(mPrime, mm)));
      fails++;
      break;
    }
  }
  // 4. rotated cube is a valid cube (parse ok) and rotation preserves solved-ness
  const solved = rotateCube(new Cube(), perm, fm);
  if (!solved.isSolved()) { console.log('FAIL', name, 'solved not preserved'); fails++; }
}
console.log(fails === 0 ? 'ROTATION TESTS PASSED' : 'FAILURES: ' + fails);
