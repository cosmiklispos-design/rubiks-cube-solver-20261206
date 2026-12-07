import { Cube, moveName, parseMoves, twistOf, twistToCo, flipOf, flipToEo, sliceOf, sliceToEp, cornPermOf, edgeUDOf, midOf, permToArr, initTables, MOVE, T } from './cube.mjs';

let fails = 0;
const check = (cond, msg) => { if (!cond) { fails++; console.log('FAIL:', msg); } };

// Coordinate round-trips
for (let t = 0; t < 2187; t++) if (twistOf(twistToCo(t)) !== t) { check(false, 'twist rt ' + t); break; }
for (let v = 0; v < 2048; v++) if (flipOf(flipToEo(v)) !== v) { check(false, 'flip rt ' + v); break; }
for (let s = 0; s < 495; s++) {
  const ep = sliceToEp(s);
  if (sliceOf(ep) !== s) { check(false, 'slice rt ' + s + ' got ' + sliceOf(ep)); break; }
}
for (let c = 0; c < 40320; c += 137) {
  const p = permToArr(c, 8);
  if (cornPermOf(p) !== c) { check(false, 'corn rt ' + c); break; }
}
console.log('coordinate round-trips done, fails =', fails);

// Move tables vs Cube application
const t0 = Date.now();
initTables();
console.log('initTables took', Date.now() - t0, 'ms');
const { twistMove, flipMove, sliceMove, cornMove, edgeMove, midMove, P2 } = T;
check(T.twistFlipPrun[0] === 0, 'twistFlipPrun[0]');
check(T.sliceFlipPrun[494 * 2048] === 0, 'sliceFlipPrun[goal]');
check(T.cornMidPrun[0] === 0, 'cornMidPrun[0]');
check(T.edgeMidPrun[0] === 0, 'edgeMidPrun[0]');

// Random cubes: coordinate move tables must agree with Cube.turn
let seed = 12345;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
for (let trial = 0; trial < 300; trial++) {
  const c = new Cube();
  const seq = [];
  for (let i = 0; i < 20; i++) seq.push((rnd() * 18) | 0);
  c.apply(seq);
  // twist/flip/slice via tables
  let t = twistOf(c.co), fl = flipOf(c.eo), s = sliceOf(c.ep);
  const c2 = new Cube();
  let t2 = 0, f2 = 0, s2 = sliceOf(c2.ep);
  for (const m of seq) {
    t2 = twistMove[t2 * 18 + m];
    f2 = flipMove[f2 * 18 + m];
    s2 = sliceMove[s2 * 18 + m];
  }
  if (t2 !== t || f2 !== fl || s2 !== s) { check(false, `coord tables disagree trial ${trial}`); break; }
  // phase-2 tables: apply only P2 moves
  const c3 = new Cube();
  const seq2 = [];
  for (let i = 0; i < 12; i++) seq2.push(P2[(rnd() * 10) | 0]);
  c3.apply(seq2);
  let cp2 = 0, ep2 = 0, md2 = 0;
  for (const m of seq2) {
    const k = P2.indexOf(m);
    cp2 = cornMove[cp2 * 10 + k];
    ep2 = edgeMove[ep2 * 10 + k];
    md2 = midMove[md2 * 10 + k];
  }
  if (cp2 !== cornPermOf(c3.cp) || ep2 !== edgeUDOf(c3.ep) || md2 !== midOf(c3.ep)) {
    check(false, `p2 tables disagree trial ${trial}: got ${cp2}/${cornPermOf(c3.cp)} ${ep2}/${edgeUDOf(c3.ep)} ${md2}/${midOf(c3.ep)}`);
    break;
  }
}
console.log('move-table agreement done, fails =', fails);

// fromFacelets round-trip on random cubes
for (let trial = 0; trial < 200; trial++) {
  const c = new Cube();
  const seq = [];
  for (let i = 0; i < 25; i++) seq.push((rnd() * 18) | 0);
  c.apply(seq);
  const s = c.toFacelets();
  const c2 = Cube.fromFacelets(s);
  if (!c2 || c2.toFacelets() !== s) { check(false, 'facelet rt trial ' + trial); break; }
}
console.log('facelet round-trips done, fails =', fails);
// pruning table sanity: max values
const maxOf = (a) => { let m = 0; for (let i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; return m; };
console.log('twistFlip max', maxOf(T.twistFlipPrun), 'sliceFlip max', maxOf(T.sliceFlipPrun), 'cornMid max', maxOf(T.cornMidPrun), 'edgeMid max', maxOf(T.edgeMidPrun));
console.log(fails === 0 ? 'ALL TESTS PASSED' : 'FAILURES: ' + fails);
