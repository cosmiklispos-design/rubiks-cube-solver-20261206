// SPDX-License-Identifier: MIT
// Cube model, coordinates, move tables and pruning tables for a Kociemba
// two-phase 3x3x3 solver. All code written fresh in this session.
//
// Faces U=0, R=1, F=2, D=3, L=4, B=5. A move number m = face*3 + power,
// power 0 = quarter turn clockwise, 1 = half turn, 2 = counter-clockwise.
// Corners: 0=URF 1=UFL 2=ULB 3=UBR 4=DFR 5=DLF 6=DBL 7=DRB.
// Edges: 0=UR 1=UF 2=UL 3=UB 4=DR 5=DF 6=DL 7=DB 8=FR 9=FL 10=BL 11=BR.

export const FACES = 'URFDLB';
export const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

// The six basic quarter turns as cubie permutations and orientation deltas.
// cp[to] = corner that moves into position `to`; co[to] = twist added there.
// ep[to] / eo[to] likewise for edges. (The task's move definitions.)
const BASIC_CP = [
  [3, 0, 1, 2, 4, 5, 6, 7], // U
  [4, 1, 2, 0, 7, 5, 6, 3], // R
  [1, 5, 2, 3, 0, 4, 6, 7], // F
  [0, 1, 2, 3, 5, 6, 7, 4], // D
  [0, 2, 6, 3, 4, 1, 5, 7], // L
  [0, 1, 3, 7, 4, 5, 2, 6], // B
];
const BASIC_CO = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [2, 0, 0, 1, 1, 0, 0, 2],
  [1, 2, 0, 0, 2, 1, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 1, 2, 0, 0, 2, 1, 0],
  [0, 0, 1, 2, 0, 0, 2, 1],
];
const BASIC_EP = [
  [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], // U
  [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], // R
  [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], // F
  [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], // D
  [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], // L
  [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], // B
];
const BASIC_EO = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
];

// Compose the 18 moves (each basic turn applied 1, 2 or 3 times).
function composeMove(face, times) {
  let cp = [0, 1, 2, 3, 4, 5, 6, 7];
  let co = [0, 0, 0, 0, 0, 0, 0, 0];
  let ep = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  let eo = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const bcp = BASIC_CP[face], bco = BASIC_CO[face], bep = BASIC_EP[face], beo = BASIC_EO[face];
  for (let k = 0; k < times; k++) {
    const ncp = new Array(8), nco = new Array(8), nep = new Array(12), neo = new Array(12);
    for (let i = 0; i < 8; i++) { ncp[i] = cp[bcp[i]]; nco[i] = (co[bcp[i]] + bco[i]) % 3; }
    for (let i = 0; i < 12; i++) { nep[i] = ep[bep[i]]; neo[i] = (eo[bep[i]] + beo[i]) % 2; }
    cp = ncp; co = nco; ep = nep; eo = neo;
  }
  return { cp, co, ep, eo };
}
export const MOVE = [];
for (let face = 0; face < 6; face++) for (let power = 0; power < 3; power++) MOVE.push(composeMove(face, power + 1));

/** A cube in cubie form. */
export class Cube {
  constructor(cp, co, ep, eo) {
    this.cp = cp ? cp.slice() : [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = co ? co.slice() : [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = ep ? ep.slice() : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = eo ? eo.slice() : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }
  clone() { return new Cube(this.cp, this.co, this.ep, this.eo); }
  turn(m) {
    const mv = MOVE[m];
    const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
    for (let i = 0; i < 8; i++) { cp[i] = this.cp[mv.cp[i]]; co[i] = (this.co[mv.cp[i]] + mv.co[i]) % 3; }
    for (let i = 0; i < 12; i++) { ep[i] = this.ep[mv.ep[i]]; eo[i] = (this.eo[mv.ep[i]] + mv.eo[i]) % 2; }
    this.cp = cp; this.co = co; this.ep = ep; this.eo = eo;
    return this;
  }
  apply(moves) { for (const m of moves) this.turn(m); return this; }
  isSolved() {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }
  /** The inverse cube: solving it and inverting the moves solves this one. */
  inverse() {
    const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
    for (let i = 0; i < 8; i++) { cp[this.cp[i]] = i; co[this.cp[i]] = (3 - this.co[i]) % 3; }
    for (let i = 0; i < 12; i++) { ep[this.ep[i]] = i; eo[this.ep[i]] = this.eo[i]; }
    return new Cube(cp, co, ep, eo);
  }
  /** The facelet string (Kociemba order U, R, F, D, L, B). */
  toFacelets() {
    const out = new Array(54);
    for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
    for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++)
      out[CORNER_FACELET[i][(n + this.co[i]) % 3]] = CORNER_COLOR[this.cp[i]][n];
    for (let i = 0; i < 12; i++) for (let n = 0; n < 2; n++)
      out[EDGE_FACELET[i][(n + this.eo[i]) % 2]] = EDGE_COLOR[this.ep[i]][n];
    return out.join('');
  }
  static fromFacelets(s) {
    if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
    for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
    const c = new Cube();
    const seenC = new Set();
    for (let i = 0; i < 8; i++) {
      let ori = 0;
      while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
      if (ori === 3) return null;
      const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]];
      const col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
      const j = CORNER_COLOR.findIndex((cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === col1 && cc[2] === col2);
      if (j < 0 || seenC.has(j)) return null;
      seenC.add(j);
      c.cp[i] = j; c.co[i] = ori;
    }
    const seenE = new Set();
    for (let i = 0; i < 12; i++) {
      const a = s[EDGE_FACELET[i][0]], b = s[EDGE_FACELET[i][1]];
      let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
      let o = 0;
      if (j < 0) { j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a); o = 1; }
      if (j < 0 || seenE.has(j)) return null;
      seenE.add(j);
      c.ep[i] = j; c.eo[i] = o;
    }
    if (c.toFacelets() !== s) return null;
    return c;
  }
}

const f = (face, n) => 9 * FACES.indexOf(face) + n - 1;
const CORNER_FACELET = [
  [f('U', 9), f('R', 1), f('F', 3)], [f('U', 7), f('F', 1), f('L', 3)],
  [f('U', 1), f('L', 1), f('B', 3)], [f('U', 3), f('B', 1), f('R', 3)],
  [f('D', 3), f('F', 9), f('R', 7)], [f('D', 1), f('L', 9), f('F', 7)],
  [f('D', 7), f('B', 9), f('L', 7)], [f('D', 9), f('R', 9), f('B', 7)],
];
const EDGE_FACELET = [
  [f('U', 6), f('R', 2)], [f('U', 8), f('F', 2)], [f('U', 4), f('L', 2)], [f('U', 2), f('B', 2)],
  [f('D', 6), f('R', 8)], [f('D', 2), f('F', 8)], [f('D', 4), f('L', 8)], [f('D', 8), f('B', 8)],
  [f('F', 6), f('R', 4)], [f('F', 4), f('L', 6)], [f('B', 6), f('L', 4)], [f('B', 4), f('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

/** Parse a move string into move numbers, or null on a bad token. */
export function parseMoves(text) {
  const out = [];
  for (const tok of text.split(/\s+/)) {
    if (tok === '') continue;
    const m = /^([URFDLB])([2']?)$/.exec(tok);
    if (m === null) return null;
    out.push(FACES.indexOf(m[1]) * 3 + (m[2] === '' ? 0 : m[2] === '2' ? 1 : 2));
  }
  return out;
}

// ---- Coordinates (factorial / combinatorial number systems) ----

const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880];
function binom(n, k) {
  if (k < 0 || k > n || n < 0) return 0;
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return r;
}

/** Corner orientation as a base-3 number over the first 7 corners (0..2186). */
export function twistOf(co) {
  let t = 0;
  for (let i = 6; i >= 0; i--) t = t * 3 + co[i];
  return t;
}
export function twistToCo(t) {
  const co = new Array(8).fill(0);
  let sum = 0;
  for (let i = 0; i < 7; i++) { co[i] = t % 3; t = (t / 3) | 0; sum += co[i]; }
  co[7] = (3 - (sum % 3)) % 3;
  return co;
}
/** Edge orientation as a base-2 number over the first 11 edges (0..2047). */
export function flipOf(eo) {
  let v = 0;
  for (let i = 10; i >= 0; i--) v = v * 2 + eo[i];
  return v;
}
export function flipToEo(v) {
  const eo = new Array(12).fill(0);
  let sum = 0;
  for (let i = 0; i < 11; i++) { eo[i] = v & 1; v >>= 1; sum += eo[i]; }
  eo[11] = sum % 2;
  return eo;
}
/** Slice: colex rank of the 4 positions holding the middle-slice edges (FR,FL,BL,BR). */
export function sliceOf(ep) {
  const q = [];
  for (let i = 0; i < 12; i++) if (ep[i] >= 8) q.push(i);
  let idx = 0;
  for (let k = 0; k < 4; k++) idx += binom(q[k], k + 1);
  return idx;
}
export function sliceToEp(s) {
  const q = [];
  let rest = s;
  for (let k = 3; k >= 0; k--) {
    let x = k;
    while (binom(x + 1, k + 1) <= rest) x++;
    q[k] = x;
    rest -= binom(x, k + 1);
  }
  const ep = new Array(12);
  const mid = [8, 9, 10, 11];
  let mi = 0, ui = 0;
  for (let i = 0; i < 12; i++) {
    if (q.includes(i)) ep[i] = mid[mi++];
    else ep[i] = ui++;
  }
  return ep;
}
/** Permutation of the 8 corners as a factorial number (0..40319). */
export function cornPermOf(cp) {
  let idx = 0;
  for (let i = 0; i < 8; i++) {
    let c = 0;
    for (let j = i + 1; j < 8; j++) if (cp[j] < cp[i]) c++;
    idx += c * FACT[7 - i];
  }
  return idx;
}
export function permToArr(idx, n) {
  const avail = [];
  for (let i = 0; i < n; i++) avail.push(i);
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    const k = (idx / f) | 0;
    idx -= k * f;
    out[i] = avail.splice(k, 1)[0];
  }
  return out;
}
/** Permutation of the 8 U/D edges (positions 0..7 hold edges 0..7) as a number. */
export function edgeUDOf(ep) {
  let idx = 0;
  for (let i = 0; i < 8; i++) {
    let c = 0;
    for (let j = i + 1; j < 8; j++) if (ep[j] < ep[i]) c++;
    idx += c * FACT[7 - i];
  }
  return idx;
}
/** Permutation of the 4 middle-slice edges (positions 8..11 hold edges 8..11). */
export function midOf(ep) {
  let idx = 0;
  for (let i = 0; i < 4; i++) {
    let c = 0;
    for (let j = i + 1; j < 4; j++) if (ep[8 + j] < ep[8 + i]) c++;
    idx += c * FACT[3 - i];
  }
  return idx;
}

// ---- Move tables (built once, lazily) ----

export let T = null;

function buildMoveTables() {
  const twistMove = new Int16Array(2187 * 18);
  const flipMove = new Int16Array(2048 * 18);
  const sliceMove = new Int16Array(495 * 18);
  const cornMove = new Int32Array(40320 * 10);
  const edgeMove = new Int32Array(40320 * 10);
  const midMove = new Int16Array(24 * 10);
  // Phase-2 moves: U U2 U' D D2 D' R2 L2 F2 B2 -> move numbers
  const P2 = [0, 1, 2, 9, 10, 11, 4, 13, 7, 16];

  for (let t = 0; t < 2187; t++) {
    const co = twistToCo(t);
    for (let m = 0; m < 18; m++) {
      const mv = MOVE[m];
      let nt = 0;
      for (let i = 6; i >= 0; i--) nt = nt * 3 + ((co[mv.cp[i]] + mv.co[i]) % 3);
      twistMove[t * 18 + m] = nt;
    }
  }
  for (let v = 0; v < 2048; v++) {
    const eo = flipToEo(v);
    for (let m = 0; m < 18; m++) {
      const mv = MOVE[m];
      let nf = 0;
      for (let i = 10; i >= 0; i--) nf = nf * 2 + ((eo[mv.ep[i]] + mv.eo[i]) % 2);
      flipMove[v * 18 + m] = nf;
    }
  }
  for (let s = 0; s < 495; s++) {
    const ep = sliceToEp(s);
    for (let m = 0; m < 18; m++) {
      const mv = MOVE[m];
      const nep = new Array(12);
      for (let i = 0; i < 12; i++) nep[i] = ep[mv.ep[i]];
      sliceMove[s * 18 + m] = sliceOf(nep);
    }
  }
  for (let c = 0; c < 40320; c++) {
    const cp = permToArr(c, 8);
    for (let k = 0; k < 10; k++) {
      const mv = MOVE[P2[k]];
      const ncp = new Array(8);
      for (let i = 0; i < 8; i++) ncp[i] = cp[mv.cp[i]];
      cornMove[c * 10 + k] = cornPermOf(ncp);
    }
  }
  for (let e = 0; e < 40320; e++) {
    const ep8 = permToArr(e, 8);
    for (let k = 0; k < 10; k++) {
      const mv = MOVE[P2[k]];
      const nep = new Array(8);
      for (let i = 0; i < 8; i++) nep[i] = ep8[mv.ep[i]];
      edgeMove[e * 10 + k] = edgeUDOf(nep);
    }
  }
  for (let md = 0; md < 24; md++) {
    const mp = permToArr(md, 4).map((x) => x + 8);
    for (let k = 0; k < 10; k++) {
      const mv = MOVE[P2[k]];
      const nmp = new Array(4);
      for (let i = 0; i < 4; i++) nmp[i] = mp[mv.ep[8 + i] - 8];
      midMove[md * 10 + k] = midOf([0, 0, 0, 0, 0, 0, 0, 0, ...nmp]);
    }
  }
  return { twistMove, flipMove, sliceMove, cornMove, edgeMove, midMove, P2 };
}

/** BFS pruning table: state count n, move table (n x nMoves), goal index 0, depth cap. */
function bfsPrune(n, nMoves, move, cap) {
  const prun = new Int8Array(n).fill(-1);
  const queue = new Int32Array(n);
  let head = 0, tail = 0;
  prun[0] = 0;
  queue[tail++] = 0;
  while (head < tail) {
    const s = queue[head++];
    const d = prun[s];
    if (d >= cap) continue;
    for (let m = 0; m < nMoves; m++) {
      const ns = move[s * nMoves + m];
      if (prun[ns] < 0) { prun[ns] = d + 1; queue[tail++] = ns; }
    }
  }
  for (let i = 0; i < n; i++) if (prun[i] < 0) prun[i] = cap + 1;
  return prun;
}

/** BFS on a product of two coordinates: index = a*NB + b. Starts from `goal`. */
function bfsPrune2(nA, nB, nMoves, moveA, moveB, cap, goal = 0) {
  const n = nA * nB;
  const prun = new Int8Array(n).fill(-1);
  const queue = new Int32Array(n);
  let head = 0, tail = 0;
  prun[goal] = 0;
  queue[tail++] = goal;
  while (head < tail) {
    const s = queue[head++];
    const d = prun[s];
    if (d >= cap) continue;
    const a = (s / nB) | 0, b = s % nB;
    for (let m = 0; m < nMoves; m++) {
      const ns = moveA[a * nMoves + m] * nB + moveB[b * nMoves + m];
      if (prun[ns] < 0) { prun[ns] = d + 1; queue[tail++] = ns; }
    }
  }
  for (let i = 0; i < n; i++) if (prun[i] < 0) prun[i] = cap + 1;
  return prun;
}

/** Build all tables (move tables + pruning tables). Call once at startup. */
export function initTables() {
  if (T) return T;
  const mt = buildMoveTables();
  const CAP = 12;
  const twistFlipPrun = bfsPrune2(2187, 2048, 18, mt.twistMove, mt.flipMove, CAP, 0);
  // Slice goal is 494 (mid edges in the middle slice), not 0: BFS must start there.
  const sliceFlipPrun = bfsPrune2(495, 2048, 18, mt.sliceMove, mt.flipMove, CAP, 494 * 2048);
  const sliceTwistPrun = bfsPrune2(495, 2187, 18, mt.sliceMove, mt.twistMove, CAP, 494 * 2187);
  const cornMidPrun = bfsPrune2(40320, 24, 10, mt.cornMove, mt.midMove, CAP, 0);
  const edgeMidPrun = bfsPrune2(40320, 24, 10, mt.edgeMove, mt.midMove, CAP, 0);
  T = { ...mt, twistFlipPrun, sliceFlipPrun, sliceTwistPrun, cornMidPrun, edgeMidPrun };
  return T;
}
