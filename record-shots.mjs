// Record the game's own canvas draw calls for each ?shot= staging,
// so screenshots are rasterised from the game's real rendering code.
import { readFileSync, writeFileSync } from 'fs';
const html = readFileSync(new URL('./game/index.html', import.meta.url), 'utf8');
const js = html.match(/<script>([\s\S]*)<\/script>/)[1];

function makeRecorder() {
  const ops = [];
  const state = { fillStyle:'#000', strokeStyle:'#000', lineWidth:1, globalAlpha:1,
    font:'10px sans-serif', textAlign:'left', lineCap:'butt', dash:[] };
  let stack = [], m = [1,0,0,1,0,0], path = [];
  const apply = (x,y) => [m[0]*x + m[2]*y + m[4], m[1]*x + m[3]*y + m[5]];
  const scaleF = () => Math.hypot(m[0], m[1]);
  const col = c => (c && c.__grad) ? { grad:c.stops, radial:!!c.radial, cx:c.cx, cy:c.cy, r:c.r } : c;
  const ctx = {
    save(){ stack.push({ state:{...state}, m:[...m] }); },
    restore(){ const s = stack.pop(); if (s){ Object.assign(state, s.state); m = s.m; } },
    translate(x,y){ m[4] += m[0]*x + m[2]*y; m[5] += m[1]*x + m[3]*y; },
    rotate(a){ const c=Math.cos(a), s=Math.sin(a);
      m = [m[0]*c+m[2]*s, m[1]*c+m[3]*s, -m[0]*s+m[2]*c, -m[1]*s+m[3]*c, m[4], m[5]]; },
    scale(x,y){ m = [m[0]*x, m[1]*x, m[2]*y, m[3]*y, m[4], m[5]]; },
    beginPath(){ path = []; },
    moveTo(x,y){ path.push({ t:'M', p:apply(x,y) }); },
    lineTo(x,y){ path.push({ t:'L', p:apply(x,y) }); },
    arc(x,y,r,a0,a1){ const [cx,cy]=apply(x,y); path.push({ t:'A', cx, cy, r:r*scaleF(), a0, a1 }); },
    ellipse(x,y,rx,ry){ const [cx,cy]=apply(x,y); path.push({ t:'E', cx, cy, rx:rx*scaleF(), ry:ry*scaleF() }); },
    arcTo(x1,y1,x2,y2){ path.push({ t:'L', p:apply(x1,y1) }); path.push({ t:'L', p:apply(x2,y2) }); },
    closePath(){ path.push({ t:'Z' }); },
    fill(){ ops.push({ op:'fill', path:[...path], color:col(state.fillStyle), alpha:state.globalAlpha }); },
    stroke(){ ops.push({ op:'stroke', path:[...path], color:col(state.strokeStyle),
      width:state.lineWidth*scaleF(), alpha:state.globalAlpha, dash:state.dash }); },
    fillRect(x,y,w,h){ const [ax,ay]=apply(x,y), [bx,by]=apply(x+w,y+h);
      ops.push({ op:'rect', x:Math.min(ax,bx), y:Math.min(ay,by), w:Math.abs(bx-ax), h:Math.abs(by-ay),
        color:col(state.fillStyle), alpha:state.globalAlpha }); },
    fillText(text,x,y){ const [ax,ay]=apply(x,y);
      ops.push({ op:'text', text:String(text), x:ax, y:ay, color:col(state.fillStyle),
        alpha:state.globalAlpha, font:state.font, align:state.textAlign }); },
    strokeText(text,x,y){ const [ax,ay]=apply(x,y);
      ops.push({ op:'text', text:String(text), x:ax, y:ay, color:col(state.strokeStyle),
        alpha:state.globalAlpha, font:state.font, align:state.textAlign, stroke:state.lineWidth }); },
    setLineDash(d){ state.dash = d; },
    createLinearGradient(x0,y0,x1,y1){ return { __grad:true, stops:[], x0,y0,x1,y1,
      addColorStop(o,c){ this.stops.push([o,c]); } }; },
    createRadialGradient(x0,y0,r0,x1,y1,r1){ const [cx,cy]=apply(x1,y1);
      return { __grad:true, radial:true, cx, cy, r:r1*scaleF(), stops:[],
        addColorStop(o,c){ this.stops.push([o,c]); } }; },
    measureText(){ return { width:10 }; },
  };
  for (const k of Object.keys(state)) {
    Object.defineProperty(ctx, k, { get:()=>state[k], set:v=>{ state[k]=v; } });
  }
  return { ctx, ops };
}

const shots = { '1-start':'start', '2-play':'play', '3-end':'end', '4-aim':'aim' };
for (const [name, kind] of Object.entries(shots)) {
  const { ctx, ops } = makeRecorder();
  global.document = { getElementById: () => ({ getContext: () => ctx, addEventListener() {},
    getBoundingClientRect: () => ({ left:0, top:0, width:1280, height:720 }) }) };
  global.window = { addEventListener() {} };
  global.location = { search: '?shot=' + kind };
  global.requestAnimationFrame = () => {};
  global.performance = { now: () => 0 };
  eval(js);
  writeFileSync(new URL('./shots-' + name + '.json', import.meta.url), JSON.stringify(ops));
  console.log(name, ops.length, 'ops');
}
