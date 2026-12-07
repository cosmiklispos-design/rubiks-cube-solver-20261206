// Derive whole-cube rotation permutations by 3D geometry (run once, offline).
// Facelet (face, r, c) -> 3D position + outward normal, using the net's
// viewing conventions (U: F at bottom; D: F at top; others: up = +y).
// Rotation matrices: Rx90 (x,y,z)->(x,-z,y); Rz90 (x,y,z)->(-y,x,z).
const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
function posNormal(face, r, c) {
  switch (face) {
    case 'U': return { p: [c - 1, 1, r - 1], n: [0, 1, 0] };
    case 'D': return { p: [c - 1, -1, 1 - r], n: [0, -1, 0] };
    case 'F': return { p: [c - 1, 1 - r, 1], n: [0, 0, 1] };
    case 'B': return { p: [1 - c, 1 - r, -1], n: [0, 0, -1] };
    case 'R': return { p: [1, 1 - r, 1 - c], n: [1, 0, 0] };
    case 'L': return { p: [-1, 1 - r, c - 1], n: [-1, 0, 0] };
  }
}
const key = (p, n) => p.join(',') + '|' + n.join(',');
const lookup = new Map();
for (let fi = 0; fi < 6; fi++) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
  const { p, n } = posNormal(FACES[fi], r, c);
  lookup.set(key(p, n), fi * 9 + r * 3 + c);
}
function rotMatrix(name) {
  if (name === 'Rx90') return ([x, y, z]) => [x, -z, y];
  if (name === 'Rz90') return ([x, y, z]) => [-y, x, z];
  throw new Error(name);
}
function faceNormal(face) {
  return { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] }[face];
}
for (const name of ['Rx90', 'Rz90']) {
  const R = rotMatrix(name);
  // perm[newIdx] = oldIdx  (facelet at old position moves to new position)
  const perm = new Array(54);
  for (let fi = 0; fi < 6; fi++) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const { p, n } = posNormal(FACES[fi], r, c);
    const np = R(p), nn = R(n);
    const ni = lookup.get(key(np, nn));
    if (ni === undefined) throw new Error('no target for ' + FACES[fi] + r + c);
    perm[ni] = fi * 9 + r * 3 + c;
  }
  // face map: face X moves to face Y
  const faceMap = {};
  for (const f of FACES) {
    const nn = R(faceNormal(f));
    const y = FACES.find((g) => faceNormal(g).join() === nn.join());
    faceMap[f] = y;
  }
  // move map: a turn of face Y in the rotated frame = turn of face X originally
  // (faceMap[X] = Y  =>  moveMap[Y] = X)
  const moveMap = {};
  for (const [x, y] of Object.entries(faceMap)) moveMap[y] = x;
  console.log(name, 'faceMap:', JSON.stringify(faceMap), 'moveMap:', JSON.stringify(moveMap));
  console.log(name, 'PERM =', JSON.stringify(perm));
  // inverse perm
  const inv = new Array(54);
  perm.forEach((old, nw) => { inv[old] = nw; });
  console.log(name, 'PERM_INV =', JSON.stringify(inv));
  // sanity: applying perm 4x = identity
  let p4 = perm.map((_, i) => i);
  for (let k = 0; k < 4; k++) p4 = p4.map((i) => perm[i]);
  console.log(name, 'perm^4 == identity:', p4.every((v, i) => v === i));
}
