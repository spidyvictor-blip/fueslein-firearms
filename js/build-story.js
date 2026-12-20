/* ==========================================================================
   FUESLEIN FIREARMS · BUILD STORY (the "From bench to pickup" scroll section)
   --------------------------------------------------------------------------
   A 1911 drawn as a flat blueprint that follows the scroll:

     chapter 1  Consult   the outline draws itself in
     chapter 2  Design    a faint preview of the final colors appears
     chapter 3  Prep      the gun comes apart and turns bare-metal gray
     chapter 4  Finish    each part takes its color, one after another
     chapter 5  Check     the parts slide back together
     chapter 6  Pickup    the finished gun, lit up

   The part outlines come from js/lab-models.js (the same data the 3D Finish
   Lab uses), turned into flat side views here. No 3D library is needed.

   Sections in this file
     1  Settings ....... colors, how far each part moves, labels
     2  Shapes ......... turn the model data into SVG paths
     3  Build the SVG
     4  Scroll ......... work out progress and redraw
   ========================================================================== */
import { MODELS } from './lab-models.js';

const svg = document.getElementById('storySvg');
const section = document.getElementById('process');
if (svg && section) start();

function start() {
/* ---------------------------------------------------------------- 1 SETTINGS */
const NS = 'http://www.w3.org/2000/svg';
const gun = MODELS.find(m => m.id === '1911');

// Final colors for the finished build (Cerakote H-Series look-alikes)
const FINISH = {
  slide: '#8a6644', frame: '#2c2c2f', barrel: '#c9c9c4', bushing: '#c9c9c4', magbase: '#c9c9c4',
  grips: '#7a4628', sights: '#202022', screws: '#b8b8b4',
  hammer: '#8a6644', thumbsafety: '#8a6644', slidestop: '#8a6644', magrelease: '#8a6644',
  trigger: '#8a6644', gripsafety: '#8a6644', mainspring: '#2c2c2f',
};
const BARE = '#8e8f93';   // blasted steel

// How far each part moves when the gun comes apart: [x, y] in millimetres (y is up),
// plus a small tilt in degrees so the exploded view feels less rigid.
const EXPLODE = {
  slide: [0, 50, 0], sights: [0, 50, 0], barrel: [22, 24, 0], bushing: [58, 24, 0],
  hammer: [-22, 30, -12], gripsafety: [-34, 4, 6], mainspring: [-34, -26, 0],
  grips: [10, -84, 0], screws: [10, -84, 0], thumbsafety: [-4, 26, 0],
  slidestop: [4, 22, 0], magrelease: [16, -28, 0], trigger: [18, -38, 0], frame: [0, 0, 0], magbase: [0, 0, 0],
};

// Part names shown while the gun is apart: [x, y, text-anchor] in exploded coordinates
const LABELS = {
  slide: [34, 190, 'start'], barrel: [150, 133, 'middle'], bushing: [249, 161, 'end'],
  hammer: [-30, 163, 'middle'], gripsafety: [-38, 117, 'middle'], mainspring: [-43, -27, 'middle'],
  thumbsafety: [12, 140, 'middle'], slidestop: [101, 125, 'start'], frame: [130, 88, 'middle'],
  grips: [70, -40, 'start'], trigger: [98, 44, 'start'],
};

// Drawing order, back to front
const ORDER = ['barrel', 'hammer', 'magbase', 'frame', 'mainspring', 'gripsafety', 'trigger', 'slide', 'bushing', 'sights', 'grips', 'screws', 'magrelease', 'slidestop', 'thumbsafety'];

// What the camera frames: tight on the assembled gun, wide when it's apart (x, y, w, h with y up)
const VIEW_TOGETHER = [-38, -12, 246, 166];
const VIEW_APART = [-70, -84, 336, 288];

/* ---------------------------------------------------------------- 2 SHAPES */
const f = n => +n.toFixed(2);
const rect = (x0, y0, x1, y1) => `M${f(x0)} ${f(y0)}H${f(x1)}V${f(y1)}H${f(x0)}Z`;
const circle = (cx, cy, r) => `M${f(cx - r)} ${f(cy)}a${r} ${r} 0 1 0 ${f(2 * r)} 0a${r} ${r} 0 1 0 ${f(-2 * r)} 0Z`;

// one solid from lab-models.js → a flat side-view path
function outline(s) {
  if (s.type === 'extrude') return [s.d, ...(s.holes || [])].join(' ');
  if (s.type === 'box') return rect(s.x[0], s.y[0], s.x[1], s.y[1]);
  if (s.type === 'cyl') return s.axis === 'z' ? circle(s.x, s.y, s.r) : rect(s.from, s.y - s.r, s.to, s.y + s.r);
  if (s.type === 'lathe') {
    const top = s.pts.map(([x, r]) => [x, s.y + r]), bot = s.pts.map(([x, r]) => [x, s.y - r]).reverse();
    const solidCore = s.pts[0][1] === 0 && s.pts[s.pts.length - 1][1] === 0;
    const poly = pts => 'M' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + 'Z';
    return solidCore ? poly([...top, ...bot]) : poly(top) + ' ' + poly(bot);   // hollow parts: two rings
  }
  return '';
}
// Small dark details drawn on top of the color: serrations, ejection port, trigger holes
const DETAILS = {
  slide: [
    ...Array.from({ length: 10 }, (_, i) => rect(6 + i * 2.6, 112.6, 7.2 + i * 2.6, 130.5)),
    ...Array.from({ length: 7 }, (_, i) => rect(146 + i * 2.6, 112.6, 147.2 + i * 2.6, 130.5)),
    rect(63, 121, 96, 133.4),
  ].join(' '),
  trigger: [80, 84.5, 89].map(y => circle(71, y, 1.4)).join(' '),
};
const bbox = d => {
  const n = d.match(/-?\d*\.?\d+/g).map(Number);   // good enough for these absolute paths
  const xs = [], ys = [];
  // paths here are absolute "x y" pairs, except circle() arcs which we skip in favour of their start point
  for (let i = 0; i + 1 < n.length; i += 2) { xs.push(n[i]); ys.push(n[i + 1]); }
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};

/* ---------------------------------------------------------------- 3 BUILD THE SVG */
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const shade = (hex, amt) => {   // lighten (+) or darken (−) a hex color
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v + (amt > 0 ? (255 - v) * amt : v * amt)))));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
};
const defs = el('defs', {}, svg);
// The drawing uses y-up millimetres, so the whole thing sits in a flipped group.
const world = el('g', { transform: 'scale(1,-1)' }, svg);
const glow = el('ellipse', { cx: 85, cy: 70, rx: 165, ry: 84, fill: 'url(#storyGlow)', opacity: 0 }, world);
const labelLayer = el('g', { class: 'story-labels' }, svg);
const glowGrad = el('radialGradient', { id: 'storyGlow' }, defs);
el('stop', { offset: '0', 'stop-color': '#ff6a2b', 'stop-opacity': '.22' }, glowGrad);
el('stop', { offset: '1', 'stop-color': '#ff6a2b', 'stop-opacity': '0' }, glowGrad);

// a vertical gradient per color: lighter on top. The group is flipped, so y1=1 is the visual top.
const grad = (id, hex) => {
  const g = el('linearGradient', { id, x1: 0, y1: 1, x2: 0, y2: 0 }, defs);
  el('stop', { offset: '0', 'stop-color': shade(hex, 0.26) }, g);
  el('stop', { offset: '.55', 'stop-color': hex }, g);
  el('stop', { offset: '1', 'stop-color': shade(hex, -0.45) }, g);
  return `url(#${id})`;
};
const bareFill = grad('gBare', BARE);

const parts = ORDER.map((id, i) => {
  const p = gun.parts.find(q => q.id === id);
  if (!p) return null;
  // each solid gets its own filled path (so overlapping solids don't cancel each other out);
  // left and right copies of the same piece look identical from the side, so draw them once
  const shapes = [...new Set(p.solids.map(outline))];
  const d = shapes.join(' ');
  const g = el('g', { class: 'pt' }, world);
  const bare = el('g', { opacity: 0 }, g), col = el('g', { opacity: 0 }, g);
  const colFill = grad('g-' + id, FINISH[id] || '#555');
  shapes.forEach(sd => {
    el('path', { d: sd, fill: bareFill, 'fill-rule': 'evenodd' }, bare);
    el('path', { d: sd, fill: colFill, 'fill-rule': 'evenodd' }, col);
  });
  const det = DETAILS[id] ? el('path', { d: DETAILS[id], fill: 'rgba(0,0,0,.5)', opacity: 0 }, g) : null;
  const line = el('path', { d, class: 'ln', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 }, g);
  const b = bbox(d);
  const lab = LABELS[id] ? el('text', { 'text-anchor': LABELS[id][2], opacity: 0 }, labelLayer) : null;
  if (lab) lab.textContent = p.name;
  return { id, i, g, bare, col, det, line, lab, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, move: EXPLODE[id] || [0, 0, 0] };
}).filter(Boolean);

/* ---------------------------------------------------------------- 4 SCROLL */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const lerp = (a, b, t) => a + (b - a) * t;
const chaps = [...document.querySelectorAll('#storyChaps .chap')];
const steps = [...document.querySelectorAll('#storySteps li')];
const stage = svg.parentElement;
let last = -1, active = -1;

function draw(p) {
  const seg = k => clamp((p - k / 6) * 6);           // 0→1 across chapter k (0-based)
  const drawIn = ease(clamp(seg(0) / 0.85));
  const apart = ease(seg(2)) * (1 - ease(seg(4)));
  const lineAlpha = 1 - 0.72 * ease(seg(3));

  // camera
  const v = VIEW_TOGETHER.map((a, k) => lerp(a, VIEW_APART[k], apart));
  svg.setAttribute('viewBox', `${f(v[0])} ${f(-(v[1] + v[3]))} ${f(v[2])} ${f(v[3])}`);
  const scale = (svg.clientWidth || 800) / v[2];       // screen pixels per millimetre
  svg.style.setProperty('--sw', f(1.15 / scale));
  labelLayer.style.fontSize = f(11.5 / scale) + 'px';

  parts.forEach(pt => {
    const [mx, my, rot] = pt.move;
    pt.g.setAttribute('transform', `translate(${f(mx * apart)} ${f(my * apart)}) rotate(${f(rot * apart)} ${f(pt.cx)} ${f(pt.cy)})`);
    pt.line.setAttribute('stroke-dashoffset', f(1 - drawIn));
    pt.line.style.opacity = f(lineAlpha);
    // color: a faint preview while designing, gone during prep, then part by part while finishing
    let col;
    if (p < 2 / 6) col = 0.32 * ease(seg(1));
    else if (p < 3 / 6) col = 0.32 * (1 - ease(clamp(seg(2) * 1.8)));
    else col = ease(clamp(seg(3) * 1.45 - pt.i / parts.length * 0.45));
    const bare = ease(clamp(seg(2) * 1.6));                 // blasted gray stays under the color
    pt.bare.setAttribute('opacity', f(bare));
    pt.col.setAttribute('opacity', f(col));
    if (pt.det) pt.det.setAttribute('opacity', f(Math.max(bare, col) * 0.9));
    if (pt.lab) {
      const [lx, ly] = LABELS[pt.id];
      pt.lab.setAttribute('x', lx); pt.lab.setAttribute('y', -ly);
      pt.lab.setAttribute('opacity', f(clamp((apart - 0.7) / 0.3)));
    }
  });
  glow.setAttribute('opacity', f(ease(seg(5))));
  stage.style.setProperty('--grid', f(1 - ease(seg(3))));

  // chapter text + step markers
  const k = Math.min(5, Math.floor(p * 6));
  if (k !== active) {
    active = k;
    chaps.forEach((c, j) => c.classList.toggle('on', j === k));
    steps.forEach((s, j) => s.classList.toggle('on', j <= k));
  }
  steps.forEach((s, j) => s.style.setProperty('--f', f(clamp((p - j / 6) * 6))));
}

function progress() {
  const r = section.getBoundingClientRect();
  const travel = section.offsetHeight - innerHeight;
  return clamp(-r.top / Math.max(1, travel));
}
function frame() {
  const r = section.getBoundingClientRect();
  if (r.bottom > -100 && r.top < innerHeight + 100) {   // only redraw while the section is near the screen
    const p = progress();
    if (Math.abs(p - last) > 0.0004) { last = p; draw(p); }
  }
  requestAnimationFrame(frame);
}
draw(0);
requestAnimationFrame(frame);
addEventListener('resize', () => { last = -1; });
}
