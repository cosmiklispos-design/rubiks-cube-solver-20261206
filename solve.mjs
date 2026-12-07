// SPDX-License-Identifier: MIT
// Two-phase solver (Kociemba) with deterministic node budgets.
// All code written fresh in this session. No wall-clock use anywhere:
// budgets are node counts, so two runs produce identical bytes.
import {
  Cube, MOVE, moveName, twistOf, flipOf, sliceOf, cornPermOf, edgeUDOf, midOf,
  initTables,
} from './cube.mjs';

// ---- Whole-cube rotations: solve in 3 orientations (UD, FB, RL as phase-1
// axis). Permutations derived by 3D geometry (derive-rot.mjs); the move
// mapping is verified by test-rot.mjs (100 random trials per rotation).
// faceMap: a sticker belonging to face X now belongs to faceMap[X].
// unmap[Y] = X: a turn of face Y in the rotated frame is a turn of face X
// originally. Faces U=0 R=1 F=2 D=3 L=4 B=5.
const RX90_PERM = [53, 52, 51, 50, 49, 48, 47, 46, 45, 11, 14, 17, 10, 13, 16, 9, 12, 15, 0, 1, 2, 3, 4, 5, 6, 7, 8, 18, 19, 20, 21, 22, 23, 24, 25, 26, 42, 39, 36, 43, 40, 37, 44, 41, 38, 35, 34, 33, 32, 31, 30, 29, 28, 27];
const RX90_FACE = { U: 'F', R: 'R', F: 'D', D: 'B', L: 'L', B: 'U' };
const RX90_UNMAP = [5, 1, 0, 2, 4, 3];
const RZ90_PERM = [11, 14, 17, 10, 13, 16, 9, 12, 15, 29, 32, 35, 28, 31, 34, 27, 30, 33, 20, 23, 26, 19, 22, 25, 18, 21, 24, 38, 41, 44, 37, 40, 43, 36, 39, 42, 2, 5, 8, 1, 4, 7, 0, 3, 6, 51, 48, 45, 52, 49, 46, 53, 50, 47];
const RZ90_FACE = { U: 'L', R: 'U', F: 'F', D: 'R', L: 'D', B: 'B' };
const RZ90_UNMAP = [1, 3, 2, 4, 0, 5];
const ROTATIONS = [
  { perm: RX90_PERM, faceMap: RX90_FACE, unmap: RX90_UNMAP },
  { perm: RZ90_PERM, faceMap: RZ90_FACE, unmap: RZ90_UNMAP },
];
function rotateCube(cube, rot) {
  const s = cube.toFacelets();
  let o = '';
  for (let i = 0; i < 54; i++) o += rot.faceMap[s[rot.perm[i]]];
  return Cube.fromFacelets(o);
}
function unmapMove(m, unmap) { return unmap[(m / 3) | 0] * 3 + (m % 3); }

const OPP = [3, 4, 5, 0, 1, 2]; // opposite face
const P2 = [0, 1, 2, 9, 10, 11, 4, 13, 7, 16]; // U U2 U' D D2 D' R2 L2 F2 B2
const P2FACE = [0, 0, 0, 3, 3, 3, 1, 4, 2, 5];
const SLICE_GOAL = 494; // solved slice coordinate
const EXHAUSTED = Symbol('budget');

function invertMove(m) {
  const p = m % 3;
  return m - p + (p === 1 ? 1 : p === 0 ? 2 : 0);
}

class Ctx {
  constructor(budget) { this.used = 0; this.budget = budget; this.limit = budget; this.g1Left = 0; }
  tick() { if (++this.used > this.limit) throw EXHAUSTED; }
}

// ---- Phase 2: solve inside G1 (moves P2 only), minimal depth ----
function p2dfs(c, e, md, d, lim, moves, ctx, prevFace, T) {
  ctx.tick();
  if (c === 0 && e === 0 && md === 0) return true;
  if (d === lim) return false;
  const h = Math.max(T.cornMidPrun[c * 24 + md], T.edgeMidPrun[e * 24 + md]);
  if (d + h > lim) return false;
  for (let k = 0; k < 10; k++) {
    const f = P2FACE[k];
    if (f === prevFace || f === OPP[prevFace]) continue;
    moves.push(P2[k]);
    if (p2dfs(T.cornMove[c * 10 + k], T.edgeMove[e * 10 + k], T.midMove[md * 10 + k], d + 1, lim, moves, ctx, f, T)) return true;
    moves.pop();
  }
  return false;
}

function phase2Search(c, e, md, maxDepth, ctx, T) {
  const h0 = Math.max(T.cornMidPrun[c * 24 + md], T.edgeMidPrun[e * 24 + md]);
  for (let lim = h0; lim <= maxDepth; lim++) {
    const moves = [];
    if (p2dfs(c, e, md, 0, lim, moves, ctx, -1, T)) return moves;
  }
  return null;
}

// Fast phase 2: single DFS with a depth limit, first solution found (any
// length up to the limit). Much cheaper than proving the minimal depth,
// so we can afford to try many more phase-1 nodes and keep the best total.
// nodeCap bounds the work spent on ONE G1 node: a node whose phase 2 would
// take forever is skipped (return null) instead of eating the budget.
function phase2First(c, e, md, maxDepth, ctx, T, nodeCap = 30000) {
  const start = ctx.used;
  const prevLimit = ctx.limit;
  ctx.limit = Math.min(ctx.limit, start + nodeCap);
  const moves = [];
  let ok = false;
  try {
    ok = p2dfs(c, e, md, 0, maxDepth, moves, ctx, -1, T);
  } catch (err) {
    if (err !== EXHAUSTED) throw err;
    ok = false;
  } finally {
    ctx.limit = prevLimit;
  }
  return ok ? moves : null;
}

// ---- Phase 1: reach G1; at each G1 node, run phase 2 ----
function p1dfs(t, f, s, d, d1, maxTotal, moves, ctx, prevFace, T, cube, onG1, mode = 'min') {
  ctx.tick();
  if (t === 0 && f === 0 && s === SLICE_GOAL) {
    if (ctx.g1Left > 0) {
      ctx.g1Left--;
      const g1 = cube.clone().apply(moves);
      const p2 = mode === 'first'
        ? phase2First(cornPermOf(g1.cp), edgeUDOf(g1.ep), midOf(g1.ep), maxTotal - d, ctx, T)
        : phase2Search(cornPermOf(g1.cp), edgeUDOf(g1.ep), midOf(g1.ep), maxTotal - d, ctx, T);
      if (p2) {
        if (onG1([...moves, ...p2], d)) return true;
      }
    }
  }
  if (d === d1) return false;
  const h = Math.max(
    T.twistFlipPrun[t * 2048 + f],
    T.sliceFlipPrun[s * 2048 + f],
    T.sliceTwistPrun[s * 2187 + t],
  );
  if (d + h > d1) return false;
  for (let m = 0; m < 18; m++) {
    const face = (m / 3) | 0;
    if (face === prevFace || face === OPP[prevFace]) continue;
    moves.push(m);
    if (p1dfs(T.twistMove[t * 18 + m], T.flipMove[f * 18 + m], T.sliceMove[s * 18 + m], d + 1, d1, maxTotal, moves, ctx, face, T, cube, onG1, mode)) return true;
    moves.pop();
  }
  return false;
}

// Search one phase-1 depth level. Returns the best solution found at that
// level (or null). Tries up to g1Cap G1 nodes; firstOnly stops at the first.
// mode 'min' finds the minimal phase-2 per node (slow, exact); 'first'
// takes the first phase-2 solution per node (fast, lets us try many nodes).
function searchD1(cube, d1, maxTotal, ctx, { chunk, g1Cap = 60, firstOnly = true, mode = 'min' } = {}) {
  const T = ctx.T;
  const prevLimit = ctx.limit;
  ctx.limit = Math.min(ctx.budget, ctx.used + chunk);
  let best = null;
  try {
    ctx.g1Left = g1Cap;
    const moves = [];
    p1dfs(twistOf(cube.co), flipOf(cube.eo), sliceOf(cube.ep), 0, d1, maxTotal, moves, ctx, -1, T, cube, (sol) => {
      if (!best || sol.length < best.length) best = sol;
      return firstOnly;
    }, mode);
  } catch (e) {
    if (e !== EXHAUSTED) throw e;
  } finally {
    ctx.limit = prevLimit;
  }
  return best;
}

/** Solve one cube in ONE orientation. `share` = node budget. Returns {moves, nodes}. */
export function solveOrientation(cube, share) {
  const ctx = new Ctx(share);
  ctx.T = initTables();
  let best = null;
  let bestD1 = null;
  const consider = (sol, d1) => {
    if (sol && (!best || sol.length < best.length)) { best = sol; bestD1 = d1; }
  };
  const remaining = () => ctx.budget - ctx.used;

  try {
    // Pass 1: first solution. Find the minimal phase-1 depth, try many G1
    // nodes there AND one level deeper (a longer phase 1 often gives a much
    // shorter phase 2), keep the best total.
    for (let d1 = 0; d1 <= 12 && !best; d1++) {
      const r = searchD1(cube, d1, 22, ctx, { chunk: Math.min(2000000, remaining()), g1Cap: 800, firstOnly: false, mode: 'first' });
      if (r) {
        consider(r, d1);
        if (d1 + 1 <= 12 && remaining() > 200000) {
          const r2 = searchD1(cube, d1 + 1, 22, ctx, { chunk: Math.min(2000000, remaining()), g1Cap: 800, firstOnly: false, mode: 'first' });
          if (r2) consider(r2, d1 + 1);
        }
      }
    }
    if (!best) {
      // Safety net: a longer total is still a passing answer.
      const r = searchBoundedLoose(cube, ctx, 26);
      consider(r, null);
    }
    // Improvement helper: try maxTotal = best-1 with phase-1 depths centred
    // on `centerD1` (the productive depths live near the current split).
    const improveOn = (c, centerD1, invert) => {
      while (best && best.length > 14 && remaining() > 100000) {
        const target = best.length - 1;
        let improved = false;
        const order = [];
        for (let dd = 0; dd <= 12; dd++) order.push(dd);
        if (centerD1 !== null) order.sort((a, b) => Math.abs(a - centerD1) - Math.abs(b - centerD1));
        for (const d1 of order) {
          if (remaining() <= 50000) break;
          if (d1 > target) continue;
          const r = searchD1(c, d1, target, ctx, { chunk: Math.min(2000000, remaining()), g1Cap: 500, firstOnly: true, mode: 'first' });
          if (r) {
            const sol = invert ? r.slice().reverse().map(invertMove) : r;
            if (sol.length < best.length) { best = sol; bestD1 = d1; }
            improved = true;
            break;
          }
        }
        if (!improved) break;
      }
    };
    // Pass 2: improve on the cube itself.
    improveOn(cube, bestD1, false);
    // Pass 3: the inverse cube searches differently; its solutions invert.
    const inv = cube.inverse();
    if (best && remaining() > 200000) {
      let invBest = null;
      let invD1 = null;
      for (let d1 = 0; d1 <= 12 && !invBest; d1++) {
        invBest = searchD1(inv, d1, 22, ctx, { chunk: Math.min(1500000, remaining()), g1Cap: 500, firstOnly: false, mode: 'first' });
        if (invBest) invD1 = d1;
      }
      if (invBest) {
        consider(invBest.slice().reverse().map(invertMove), invD1);
        improveOn(inv, invD1, true);
      }
    }
  } catch (e) {
    if (e !== EXHAUSTED) throw e;
  }
  return { moves: best, nodes: ctx.used };
}

/** Solve one cube in all 3 orientations (UD / FB / RL as the phase-1 axis),
 * splitting the node budget across them with rollover, and return the best
 * solution mapped back to the original frame. Returns {moves, nodes}. */
export function solveCube(cube, share) {
  let best = null;
  let totalNodes = 0;
  let remaining = share;
  const orientations = [{ cube, unmap: null }];
  for (const rot of ROTATIONS) {
    const rc = rotateCube(cube, rot);
    if (rc) orientations.push({ cube: rc, unmap: rot.unmap });
  }
  for (let i = 0; i < orientations.length; i++) {
    const o = orientations[i];
    const sub = Math.floor(remaining / (orientations.length - i));
    if (sub < 100000) break;
    const { moves, nodes } = solveOrientation(o.cube, sub);
    totalNodes += nodes;
    remaining -= nodes;
    if (moves) {
      const sol = o.unmap ? moves.map((m) => unmapMove(m, o.unmap)) : moves;
      if (!best || sol.length < best.length) best = sol;
    }
    if (best && best.length <= 16) break; // near-optimal already
  }
  return { moves: best, nodes: totalNodes };
}

// Fallback: a looser search that accepts any solution up to maxTotal.
function searchBoundedLoose(cube, ctx, maxTotal) {
  let best = null;
  for (let d1 = 0; d1 <= 12 && ctx.used < ctx.budget; d1++) {
    const r = searchD1(cube, d1, maxTotal, ctx, { chunk: Math.min(1000000, ctx.budget - ctx.used), g1Cap: 40, firstOnly: true });
    if (r) { best = r; break; }
  }
  return best;
}
