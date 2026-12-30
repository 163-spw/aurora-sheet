// Headless logic tests: stub the browser, eval the game's script, play full matches.
import { readFileSync } from 'fs';
const html = readFileSync(new URL('./game/index.html', import.meta.url), 'utf8');
const js = html.match(/<script>([\s\S]*)<\/script>/)[1];
const grad = { addColorStop() {} };
const ctxStub = new Proxy({}, {
  get: (t, p) => (String(p).startsWith('create') ? () => grad : () => {}),
  set: () => true,
});
global.document = { getElementById: () => ({ getContext: () => ctxStub, addEventListener() {},
  getBoundingClientRect: () => ({ left:0, top:0, width:1280, height:720 }) }) };
global.window = { addEventListener() {} };
global.location = { search: '' };
global.requestAnimationFrame = () => {};
global.performance = { now: () => 0 };
eval(js);
const A = window.__aurora;
function settle() {
  for (let i = 0; i < 60 * 30; i++) {
    for (const st of A.G.stones) if (Math.hypot(st.vx, st.vy) > 0) A.stepStone(st, 1/60, false);
    for (let a = 0; a < A.G.stones.length; a++)
      for (let b = a + 1; b < A.G.stones.length; b++) A.collide(A.G.stones[a], A.G.stones[b]);
    if (!A.G.stones.some(st => Math.hypot(st.vx, st.vy) > 3.5)) break;
  }
  for (const st of A.G.stones) { st.vx = 0; st.vy = 0; }
  A.shotFinished();
}
let failures = 0;
const check = (name, ok) => { console.log((ok ? 'PASS' : 'FAIL') + ' ' + name); if (!ok) failures++; };
const draw = A.predictPath(0, 362, 1);
check('draw weight reaches the house area', draw.end.x > 1080 && draw.end.x < 1420);
check('curl bends the stone sideways', Math.abs(draw.end.y - 360) > 25);
for (const diff of ['rookie', 'club', 'champion']) {
  A.newMatch(diff);
  let guard = 0;
  while (A.G.mode !== 'matchEnd' && guard++ < 120) {
    if (A.G.mode === 'endScore') { A.nextEndOrMatch(); continue; }
    if (A.G.turn === 1) A.aiThrow();
    else A.throwStone(0, (Math.random() - 0.5) * 0.035, 362 + (Math.random() - 0.5) * 26, Math.random() < 0.5 ? 1 : -1);
    settle();
  }
  check(diff + ': full 4-end match completes', A.G.mode === 'matchEnd' && A.G.endScores[0].length === 4);
  console.log('  ', diff, 'final', A.G.scores, 'ends', A.G.endScores);
}
A.stageShot('play');
check('staged play shot has both teams + trails', A.G.stones.length >= 6 && A.G.trails.length > 20);
A.stageShot('end');
check('staged end shot is scoring view', A.G.mode === 'endScore');
console.log(failures ? failures + ' FAILURES' : 'ALL TESTS PASS');
process.exit(failures ? 1 : 0);
