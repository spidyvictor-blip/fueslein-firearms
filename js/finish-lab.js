/* ==========================================================================
   FINISH LAB · interactive 3D Cerakote configurator
   --------------------------------------------------------------------------
   How it fits together
     1. COLORS ........ the paint and metal swatches people can pick
     2. PRESETS ....... one-click looks, painted by part "role"
     3. STATE ......... everything the customer has chosen (one object)
     4. TEXTURES ...... camo, wear, wood grain and surface detail, drawn on canvases
     5. GEOMETRY ...... turns the shapes in lab-models.js into 3D meshes
     6. MATERIALS ..... one material per part, with a small shader add-on for
                        camo / battleworn / engraving
     7. SCENE ......... studio lighting, backdrop, post-processing (ambient
                        occlusion, bloom, vignette), camera, orbit, picking
     8. PANEL UI ...... the buttons and lists beside the 3D view
     9. BUILD SHEET ... text sent to the quote form ("ff:lab-quote" event)

   The page loads Three.js (and three-bvh-csg, used to carve ports, slots and
   serrations) from a CDN through the import map in index.html.
   ========================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { MODELS } from './lab-models.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* --------------------------------------------------------------------------
   1 · COLORS
   kind: cerakote (sheen follows Matte/Satin/Gloss), metal, wood, polymer
   Colours on screen are approximate; codes are Cerakote H-Series references.
   -------------------------------------------------------------------------- */
const COLORS = {
  graphite:   { name: 'Graphite Black', code: 'H-146', hex: '#2B2B2C', group: 'Blacks & greys' },
  armor:      { name: 'Armor Black', code: 'H-190', hex: '#1C1C1D', group: 'Blacks & greys' },
  sigdark:    { name: 'Sig Dark Grey', code: 'H-210', hex: '#45474A', group: 'Blacks & greys' },
  tungsten:   { name: 'Tungsten', code: 'H-237', hex: '#5B5E61', group: 'Blacks & greys' },
  sniper:     { name: 'Sniper Grey', code: 'H-234', hex: '#6E7072', group: 'Blacks & greys' },
  satinal:    { name: 'Satin Aluminum', code: 'H-151', hex: '#A9ABAC', group: 'Blacks & greys' },
  storm:      { name: 'Stormtrooper White', code: 'H-297', hex: '#E7E6E1', group: 'Blacks & greys' },
  bright:     { name: 'Bright White', code: 'H-140', hex: '#F2F2EE', group: 'Blacks & greys' },
  bronze:     { name: 'Burnt Bronze', code: 'H-148', hex: '#7C5B3E', group: 'Earth & green' },
  fde:        { name: 'Flat Dark Earth', code: 'H-265', hex: '#9C8462', group: 'Earth & green' },
  magpulfde:  { name: 'Magpul FDE', code: 'H-267', hex: '#A38D6D', group: 'Earth & green' },
  patriot:    { name: 'Patriot Brown', code: 'H-226', hex: '#5C4A38', group: 'Earth & green' },
  odgreen:    { name: 'O.D. Green', code: 'H-236', hex: '#57583E', group: 'Earth & green' },
  snipergreen:{ name: 'Sniper Green', code: 'H-229', hex: '#5F6A4C', group: 'Earth & green' },
  zombie:     { name: 'Zombie Green', code: 'H-168', hex: '#6BB33A', group: 'Earth & green' },
  bluetitan:  { name: 'Blue Titanium', code: 'H-185', hex: '#4A6A8A', group: 'Blues & brights' },
  robin:      { name: "Robin's Egg Blue", code: 'H-175', hex: '#7FC6C4', group: 'Blues & brights' },
  cobalt:     { name: 'Cobalt', code: 'H-112', hex: '#24438C', group: 'Blues & brights' },
  nra:        { name: 'NRA Blue', code: 'H-171', hex: '#1F3A6B', group: 'Blues & brights' },
  usmcred:    { name: 'USMC Red', code: 'H-167', hex: '#9B1E23', group: 'Blues & brights' },
  orange:     { name: 'Hunter Orange', code: 'H-128', hex: '#E8641E', group: 'Blues & brights' },
  purple:     { name: 'Bright Purple', code: 'H-217', hex: '#6B3FA0', group: 'Blues & brights' },
  pink:       { name: 'Prison Pink', code: 'H-141', hex: '#E36FA1', group: 'Blues & brights' },
  goldck:     { name: 'Gold', code: 'H-122', hex: '#B8963E', group: 'Blues & brights' },
  stainless:  { name: 'Bare stainless', code: 'Metal', hex: '#C4C4C0', group: 'Metal & wood', kind: 'metal', rough: 0.3, metal: 1 },
  nitride:    { name: 'Black nitride', code: 'Metal', hex: '#232325', group: 'Metal & wood', kind: 'metal', rough: 0.42, metal: 0.8 },
  goldpvd:    { name: 'Gold PVD', code: 'Plating', hex: '#D9B45A', group: 'Metal & wood', kind: 'metal', rough: 0.24, metal: 1 },
  copper:     { name: 'Copper plate', code: 'Plating', hex: '#C47A4E', group: 'Metal & wood', kind: 'metal', rough: 0.28, metal: 1 },
  walnut:     { name: 'Walnut', code: 'Wood', hex: '#6B3F24', group: 'Metal & wood', kind: 'wood', rough: 0.55, metal: 0 },
  g10:        { name: 'Black G10', code: 'G10', hex: '#1B1B1C', group: 'Metal & wood', kind: 'polymer', rough: 0.7, metal: 0 },
};
const GROUPS = ['Blacks & greys', 'Earth & green', 'Blues & brights', 'Metal & wood'];
const SHEEN = { matte: { rough: 0.74, coat: 0 }, satin: { rough: 0.5, coat: 0.25 }, gloss: { rough: 0.3, coat: 0.85 } };
const FIXED = { lens: { hex: '#1b2a3a', rough: 0.08, metal: 0.6 }, bore: { hex: '#060606', rough: 0.9, metal: 0.2 }, rubber: { hex: '#141414', rough: 0.95, metal: 0 }, steel: { hex: '#9C9C98', rough: 0.35, metal: 1 } };

/* --------------------------------------------------------------------------
   2 · PRESETS  (role → colour key; roles are set on each part in lab-models.js)
   -------------------------------------------------------------------------- */
const PRESETS = [
  { name: 'Shop black',       main: 'graphite', body: 'graphite', accent: 'graphite', metal: 'nitride', grips: 'g10' },
  { name: 'Bronze & black',   main: 'bronze', body: 'graphite', accent: 'bronze', metal: 'nitride', grips: 'g10' },
  { name: 'Tactical FDE',     main: 'fde', body: 'fde', accent: 'armor', metal: 'nitride', grips: 'g10' },
  { name: 'Tungsten & copper',main: 'tungsten', body: 'graphite', accent: 'copper', metal: 'stainless', grips: 'walnut' },
  { name: 'Stormtrooper',     main: 'storm', body: 'armor', accent: 'armor', metal: 'stainless', grips: 'g10' },
  { name: "Robin's egg",      main: 'robin', body: 'graphite', accent: 'robin', metal: 'stainless', grips: 'walnut' },
  { name: 'Red & black',      main: 'usmcred', body: 'graphite', accent: 'graphite', metal: 'nitride', grips: 'g10' },
  { name: 'Gold & black',     main: 'graphite', body: 'graphite', accent: 'goldpvd', metal: 'goldpvd', grips: 'walnut' },
];

/* --------------------------------------------------------------------------
   3 · STATE  (one object; the build sheet is written from this)
   -------------------------------------------------------------------------- */
const state = {
  model: 'pistol',
  mode: 'solid',                       // solid | worn | camo
  sheen: 'satin',
  target: { type: 'part', id: null },  // what the palette paints: part | camo (i) | wear | engrave
  colors: {},                          // colors[modelId][partId] = colour key
  camo: { style: 'woodland', colors: ['fde', 'odgreen', 'patriot', 'graphite'] },
  wear: { color: 'stainless', amount: 0.52 },
  engrave: { style: 'none', color: 'goldpvd' },
};
const DEFAULTS = structuredClone({ camo: state.camo, wear: state.wear, engrave: state.engrave });
MODELS.forEach(m => { state.colors[m.id] = {}; m.parts.forEach(p => { if (!p.fixed) state.colors[m.id][p.id] = p.color; }); });
const model = () => MODELS.find(m => m.id === state.model);
const paintable = m => m.parts.filter(p => !p.fixed);

/* --------------------------------------------------------------------------
   4 · TEXTURES  (all tileable, drawn once on canvases)
   -------------------------------------------------------------------------- */
const rng = seed => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, wrap = true) {
  const t = new THREE.CanvasTexture(c);
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4; return t;
}
// blob drawn 9 times (wrapped) so the texture tiles seamlessly
function wrapDraw(ctx, size, draw) { for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) { ctx.save(); ctx.translate(dx, dy); draw(); ctx.restore(); } }

function camoTexture(style) {
  const N = 512, out = canvas(N), o = out.getContext('2d'), img = o.createImageData(N, N);
  const layers = [0, 1, 2].map(k => {
    const c = canvas(N), x = c.getContext('2d'), r = rng(101 + k * 37 + (style === 'digital' ? 7 : 0));
    x.fillStyle = '#fff';
    if (style === 'digital') {
      const cell = 14;
      for (let i = 0; i < 70; i++) {
        let cx = Math.floor(r() * N / cell), cy = Math.floor(r() * N / cell);
        for (let j = 0; j < 14; j++) { wrapDraw(x, N, () => x.fillRect(cx * cell, cy * cell, cell, cell)); cx += Math.round(r() * 2 - 1); cy += Math.round(r() * 2 - 1); }
      }
    } else if (style === 'tiger') {
      for (let i = 0; i < 22; i++) {
        const y0 = r() * N, len = 120 + r() * 220, x0 = r() * N, th = 10 + r() * 18;
        wrapDraw(x, N, () => { x.beginPath(); x.moveTo(x0, y0); for (let t = 0; t <= 1; t += 0.05) x.lineTo(x0 + t * len, y0 + Math.sin(t * 6 + i) * 14 - th * Math.sin(t * Math.PI)); for (let t = 1; t >= 0; t -= 0.05) x.lineTo(x0 + t * len, y0 + Math.sin(t * 6 + i) * 14 + th * Math.sin(t * Math.PI) * 0.4); x.closePath(); x.fill(); });
      }
    } else { // woodland blobs
      for (let i = 0; i < 16; i++) {
        const cx = r() * N, cy = r() * N, R = 34 + r() * 52, pts = 14, rot = r() * 6;
        const rad = [...Array(pts)].map(() => R * (0.55 + r() * 0.7));
        wrapDraw(x, N, () => {
          x.beginPath();
          for (let p = 0; p <= pts; p++) {
            const a = rot + p / pts * Math.PI * 2, rr = rad[p % pts], a2 = rot + (p + 0.5) / pts * Math.PI * 2, rr2 = (rr + rad[(p + 1) % pts]) / 2;
            const px = cx + Math.cos(a) * rr * 1.5, py = cy + Math.sin(a) * rr * 0.8;
            if (!p) x.moveTo(px, py); else x.quadraticCurveTo(cx + Math.cos(a2 - 0.2) * rr2 * 1.6, cy + Math.sin(a2 - 0.2) * rr2 * 0.85, px, py);
          }
          x.fill();
        });
      }
    }
    return x.getImageData(0, 0, N, N).data;
  });
  for (let i = 0; i < N * N; i++) { img.data[i * 4] = layers[0][i * 4]; img.data[i * 4 + 1] = layers[1][i * 4]; img.data[i * 4 + 2] = layers[2][i * 4]; img.data[i * 4 + 3] = 255; }
  o.putImageData(img, 0, 0);
  return tex(out);
}
function wearTexture() {
  // R = tileable fractal noise (where coating rubs thin), G = fine scratches
  const N = 512, c = canvas(N), x = c.getContext('2d'), img = x.createImageData(N, N), r = rng(9);
  const noise = new Float32Array(N * N);
  [[4, 0.5], [8, 0.25], [16, 0.14], [32, 0.07], [64, 0.04]].forEach(([f, amp]) => {
    const g = [...Array(f * f)].map(() => r());
    const at = (i, j) => g[((j % f + f) % f) * f + ((i % f + f) % f)];
    for (let y = 0; y < N; y++) for (let xx = 0; xx < N; xx++) {
      const u = xx / N * f, v = y / N * f, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
      const su = fu * fu * (3 - 2 * fu), sv = fv * fv * (3 - 2 * fv);
      const a = at(i, j) + (at(i + 1, j) - at(i, j)) * su, b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * su;
      noise[y * N + xx] += (a + (b - a) * sv) * amp;
    }
  });
  const sc = canvas(N), sx = sc.getContext('2d');
  sx.strokeStyle = '#fff'; sx.lineCap = 'round';
  for (let i = 0; i < 110; i++) {
    const px = r() * N, py = r() * N, a = r() * 6.28, l = 6 + r() * 34; sx.lineWidth = 0.5 + r() * 1.3; sx.globalAlpha = 0.4 + r() * 0.6;
    wrapDraw(sx, N, () => { sx.beginPath(); sx.moveTo(px, py); sx.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); sx.stroke(); });
  }
  const s = sx.getImageData(0, 0, N, N).data;
  for (let i = 0; i < N * N; i++) { img.data[i * 4] = Math.min(255, noise[i] * 255); img.data[i * 4 + 1] = s[i * 4 + 3]; img.data[i * 4 + 3] = 255; }
  x.putImageData(img, 0, 0);
  return tex(c);
}
function woodTexture() {
  const N = 256, c = canvas(N), x = c.getContext('2d'), r = rng(5);
  for (let y = 0; y < N; y++) { const v = 0.5 + 0.25 * Math.sin(y * 0.19 + Math.sin(y * 0.05) * 3) + 0.2 * Math.sin(y * 0.9); x.fillStyle = `rgb(${v * 255},${v * 255},${v * 255})`; x.fillRect(0, y, N, 1); }
  x.globalAlpha = 0.25; for (let i = 0; i < 400; i++) { x.fillStyle = r() > 0.5 ? '#000' : '#fff'; x.fillRect(r() * N, r() * N, 1 + r() * 8, 1); }
  return tex(c);
}

/* Surface detail (bump) + engraving mask for one model.
   Both canvases hold the LEFT side in their left half and the RIGHT side
   (mirrored so text reads correctly) in their right half. */
function detailCanvases(m, box) {
  const W = box.max.x - box.min.x, H = box.max.y - box.min.y;
  const S = Math.min(8, 4000 / (2 * W));
  const make = () => canvas(Math.ceil(2 * W * S), Math.ceil(H * S));
  const bump = make(), eng = make();
  const side = (ctx, s) => s === 'L'
    ? ctx.setTransform(S, 0, 0, -S, -box.min.x * S, box.max.y * S)
    : ctx.setTransform(-S, 0, 0, -S, (W + box.max.x) * S, box.max.y * S);
  return { bump, eng, side, S, W, H };
}
// fine speckle so sprayed Cerakote reads as a coating, not plastic
let grainPattern = null;
function grainFill(ctx) {
  if (!grainPattern) {
    const N = 128, c = canvas(N), x = c.getContext('2d'), img = x.createImageData(N, N), r = rng(77);
    for (let i = 0; i < N * N; i++) { const v = 128 + (r() - 0.5) * 12; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
    x.putImageData(img, 0, 0); grainPattern = c;
  }
  return ctx.createPattern(grainPattern, 'repeat');
}
function drawDetails(m, D) {
  const b = D.bump.getContext('2d'), e = D.eng.getContext('2d');
  b.setTransform(1, 0, 0, 1, 0, 0); b.fillStyle = grainFill(b); b.fillRect(0, 0, D.bump.width, D.bump.height);
  e.setTransform(1, 0, 0, 1, 0, 0); e.fillStyle = '#000'; e.fillRect(0, 0, D.eng.width, D.eng.height);
  for (const s of ['L', 'R']) {
    D.side(b, s); b.globalAlpha = 0.6; m.details(b); b.globalAlpha = 1;
    if (state.engrave.style !== 'none') { D.side(e, s); engraving(e, m, s, '#fff'); D.side(b, s); b.globalAlpha = 0.45; engraving(b, m, s, '#000'); b.globalAlpha = 1; }
  }
}
// laser engraving artwork, drawn inside model.engrave.area
function engraving(ctx, m, side, ink) {
  const [x0, y0, x1, y1] = state.engrave.style === 'mark' ? m.engrave.mark : m.engrave.area, w = x1 - x0, h = y1 - y0;
  ctx.save(); ctx.fillStyle = ctx.strokeStyle = ink;
  if (state.engrave.style === 'mark') {
    const t = (str, y, size, weight, maxW) => {
      ctx.save(); ctx.translate(side === 'L' ? x0 + w * 0.06 : x1 - w * 0.06, y); ctx.scale(side === 'L' ? 1 : -1, -1);
      ctx.font = `${weight} ${size}px "Inter Tight", Inter, Arial, sans-serif`; ctx.textBaseline = 'alphabetic';
      ctx.fillText(str, 0, 0, maxW); ctx.restore();
    };
    t('FUESLEIN', y0 + h * 0.55, h * 0.42, 900, w * 0.88);
    t('FIREARMS · GRAND HAVEN, MI', y0 + h * 0.16, h * 0.2, 700, w * 0.88);
  } else if (state.engrave.style === 'scroll') {
    // procedural scrollwork: a vine with alternating curls and leaves
    ctx.lineCap = 'round'; ctx.lineWidth = Math.max(0.45, h * 0.035);
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
    const n = Math.max(3, Math.round(w / (h * 0.9))), step = w / n, mid = y0 + h / 2;
    ctx.beginPath(); for (let x = x0 + 1; x <= x1 - 1; x += 0.5) ctx.lineTo(x, mid + Math.sin((x - x0) / step * Math.PI) * h * 0.18); ctx.stroke();
    for (let i = 0; i < n; i++) {
      const cx = x0 + step * (i + 0.5), up = i % 2 ? -1 : 1, cy = mid + up * h * 0.18, R = h * 0.26;
      ctx.beginPath(); for (let a = 0; a < Math.PI * 3.2; a += 0.08) { const rr = R * (1 - a / (Math.PI * 3.6)); ctx.lineTo(cx + Math.cos(a * up) * rr, cy + up * Math.sin(a) * rr * 0.9); } ctx.stroke();
      for (let k = -1; k <= 1; k += 2) {
        ctx.beginPath(); const lx = cx + k * step * 0.32, ly = mid - up * h * 0.05;
        ctx.moveTo(lx, ly); ctx.quadraticCurveTo(lx + k * step * 0.12, ly - up * h * 0.35, lx + k * step * 0.02, ly - up * h * 0.42);
        ctx.quadraticCurveTo(lx - k * step * 0.06, ly - up * h * 0.2, lx, ly); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/* --------------------------------------------------------------------------
   5 · GEOMETRY  (shape strings → BufferGeometry, plus UVs for textures)
   -------------------------------------------------------------------------- */
function pathFrom(d, P) {
  const t = d.trim().split(/[\s,]+/); let i = 0;
  while (i < t.length) {
    const c = t[i++], n = () => +t[i++];
    if (c === 'M') P.moveTo(n(), n()); else if (c === 'L') P.lineTo(n(), n());
    else if (c === 'Q') P.quadraticCurveTo(n(), n(), n(), n()); else if (c === 'C') P.bezierCurveTo(n(), n(), n(), n(), n(), n());
    else if (c === 'Z') P.closePath();
  }
  return P;
}
/* Flat profile pushed along z. The outline keeps its true size; the edges are rounded inward.
     bevel : edge radius in mm
     round : 0 to 1, how much of the thickness is rounded over (0 = flat sides, 1 = fully
             rounded like a bar). This is what makes grips and trigger guards look hand-shaped. */
function extrude(d, holes, depth, bevel, z = 0, round = 0) {
  const shape = pathFrom(d, new THREE.Shape());
  (holes || []).forEach(h => shape.holes.push(pathFrom(h, new THREE.Path())));
  const inset = Math.min(bevel ?? 1, depth * 0.42);                        // how far the rounding reaches in from the outline
  const thick = Math.max(inset, Math.min(round, 0.96) * depth / 2);        // how deep the rounding runs along z
  const g = inset > 0
    ? new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.01, depth - 2 * thick), bevelEnabled: true, bevelThickness: thick, bevelSize: inset * 0.9, bevelOffset: -inset * 0.9, bevelSegments: round ? 10 : 5, curveSegments: 28 })
    : new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 28 });
  g.translate(0, 0, (inset > 0 ? -(depth - 2 * thick) / 2 : -depth / 2) + z);
  return g;
}

/* Smooth shading. Faces that meet at a gentle angle share their lighting, so curves and
   rounded edges look continuous instead of faceted. Faces that meet at more than `crease`
   degrees keep a crisp edge. Without this, every curve shows as a row of flat strips. */
function smoothNormals(geo, crease = 38) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position.array, corners = pos.length / 3, faces = corners / 3;
  const faceN = new Float32Array(faces * 3), byPoint = new Map();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let f = 0; f < faces; f++) {
    a.fromArray(pos, f * 9); b.fromArray(pos, f * 9 + 3); c.fromArray(pos, f * 9 + 6);
    b.sub(a); c.sub(a); b.cross(c).normalize();                             // this face's direction
    b.toArray(faceN, f * 3);
    for (let k = 0; k < 3; k++) {                                           // remember which faces touch each point
      const i = (f * 3 + k) * 3, key = Math.round(pos[i] * 500) + '_' + Math.round(pos[i + 1] * 500) + '_' + Math.round(pos[i + 2] * 500);
      let list = byPoint.get(key); if (!list) byPoint.set(key, list = []);
      list.push(f);
    }
  }
  const out = new Float32Array(corners * 3), limit = Math.cos(crease * Math.PI / 180);
  let corner = 0;
  for (let f = 0; f < faces; f++) {
    const nx = faceN[f * 3], ny = faceN[f * 3 + 1], nz = faceN[f * 3 + 2];
    for (let k = 0; k < 3; k++, corner++) {
      const i = corner * 3, key = Math.round(pos[i] * 500) + '_' + Math.round(pos[i + 1] * 500) + '_' + Math.round(pos[i + 2] * 500);
      let x = 0, y = 0, z = 0;
      for (const o of byPoint.get(key)) {                                   // blend in the neighbours that are nearly parallel
        const ox = faceN[o * 3], oy = faceN[o * 3 + 1], oz = faceN[o * 3 + 2];
        if (ox * nx + oy * ny + oz * nz >= limit) { x += ox; y += oy; z += oz; }
      }
      const len = Math.hypot(x, y, z) || 1;
      out[i] = x / len; out[i + 1] = y / len; out[i + 2] = z / len;
    }
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return g;
}
// one solid from lab-models.js → BufferGeometry (cuts and clips are applied in carve())
function solid(s) {
  let g;
  if (s.type === 'extrude') g = extrude(s.d, s.holes, s.depth, s.bevel, s.z, s.round);
  else if (s.type === 'box') {
    const [x0, x1] = s.x, [y0, y1] = s.y, [z0, z1] = s.z;
    g = extrude(`M ${x0} ${y0} L ${x1} ${y0} L ${x1} ${y1} L ${x0} ${y1} Z`, null, z1 - z0, s.bevel ?? 0.6, (z0 + z1) / 2, s.round);
  }
  else if (s.type === 'xext') {
    // cross-section drawn in (z, y), pushed along x: build along local z, then turn it
    g = extrude(s.d, s.holes, s.to - s.from, s.bevel ?? 0.8, 0, s.round);
    g.rotateY(-Math.PI / 2);                       // local z → −x, local x → +z
    g.translate((s.from + s.to) / 2, 0, 0);
  }
  else if (s.type === 'lathe') {
    // pts are [x, radius]; LatheGeometry spins (radius, height) around y, so turn y into x
    g = new THREE.LatheGeometry(s.pts.map(([x, r]) => new THREE.Vector2(r, x)), s.seg || 64);
    g.rotateZ(-Math.PI / 2);
    g.translate(0, s.y, s.z || 0);
  }
  else if (s.type === 'cyl') {
    const len = s.to - s.from, seg = s.seg || 48;
    g = new THREE.CylinderGeometry(s.r, s.r, len, seg, 1, false, s.flat ? Math.PI / seg : 0);
    if (s.axis === 'x') { g.rotateZ(-Math.PI / 2); g.translate((s.from + s.to) / 2, s.y, s.z || 0); }
    else if (s.axis === 'y') g.translate(s.x, (s.from + s.to) / 2, s.z || 0);
    else { g.rotateX(Math.PI / 2); g.translate(s.x, s.y, (s.from + s.to) / 2); }
  }
  if (s.rx) {                                      // rotate around the x axis through (y, z)
    const [deg, py, pz] = s.rx;
    g.translate(0, -py, -pz); g.rotateX(deg * Math.PI / 180); g.translate(0, py, pz);
  }
  return s.type === 'cyl' ? g : smoothNormals(g);        // cylinders already come with correct shading
}

/* Boolean cuts (three-bvh-csg). If the library can't load, guns still build,
   just without the carved details. */
let CSG = null;
async function loadCSG() {
  try {
    const lib = await Promise.race([import('three-bvh-csg'), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 8000))]);
    const ev = new lib.Evaluator(); ev.attributes = ['position', 'normal']; ev.useGroups = false;
    CSG = { lib, ev };
  } catch (e) { console.warn('CSG unavailable, building without cuts', e); }
}
// strip to position + normal, non-indexed: what the CSG evaluator wants
function clean(g) {
  const n = g.index ? g.toNonIndexed() : g;
  Object.keys(n.attributes).forEach(k => { if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); });
  n.clearGroups(); return n;
}
function mergeAll(list) {
  const gs = list.map(clean), count = gs.reduce((a, g) => a + g.attributes.position.count, 0);
  const P = new Float32Array(count * 3), N = new Float32Array(count * 3); let o = 0;
  gs.forEach(g => { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; });
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  return m;
}
function brush(g) { const b = new CSG.lib.Brush(g); b.updateMatrixWorld(); return b; }
function carve(s) {
  let g = solid(s);
  if (!CSG || (!s.clip && !s.cut)) return g;
  try {
    let a = brush(clean(g));
    if (s.clip) a = CSG.ev.evaluate(a, brush(clean(solid(s.clip))), CSG.lib.INTERSECTION);
    if (s.cut) a = CSG.ev.evaluate(a, brush(mergeAll(s.cut.map(solid))), CSG.lib.SUBTRACTION);
    return a.geometry;
  } catch (e) { console.warn('cut failed', e); return g; }
}
// aPat: world-space mm, projected along the dominant normal (camo/wear/wood)
// aDet + uv1: side-face coordinates into the detail canvases (left / right halves)
function addUVs(g, box, s) {
  const round = s.type === 'cyl' || s.type === 'lathe';
  const edgeGain = s.round || (s.bevel ?? 1) > 3 ? 0.3 : 1;   // big soft roundings (grips, stocks) aren't sharp edges
  const p = g.attributes.position, n = g.attributes.normal, N = p.count;
  const pat = new Float32Array(N * 2), det = new Float32Array(N * 2), edge = new Float32Array(N);
  const W = box.max.x - box.min.x, H = box.max.y - box.min.y;
  // edge = 1 on the thin bevel strips along a part's edges, 0 on its faces. A face counts as a
  // bevel when it leans off the main axes AND is narrow (under ~3 mm across), so big angled
  // faces like a slide's top chamfers don't read as one giant worn edge. Round parts get 0.3.
  const narrow = new Float32Array(N).fill(round ? 0 : 1);
  if (!round) {
    const idx = g.index ? g.index.array : null, tri = (idx ? idx.length : N) / 3, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    narrow.fill(0);
    for (let t = 0; t < tri; t++) {
      const i0 = idx ? idx[t * 3] : t * 3, i1 = idx ? idx[t * 3 + 1] : t * 3 + 1, i2 = idx ? idx[t * 3 + 2] : t * 3 + 2;
      A.fromBufferAttribute(p, i0); B.fromBufferAttribute(p, i1); C.fromBufferAttribute(p, i2);
      const ab = A.distanceTo(B), bc = B.distanceTo(C), ca = C.distanceTo(A), longest = Math.max(ab, bc, ca);
      const area = B.clone().sub(A).cross(C.clone().sub(A)).length() / 2, h = longest ? 2 * area / longest : 0;
      const k = THREE.MathUtils.smoothstep(3.2, 1.0, h);          // 1 when the strip is thin
      narrow[i0] = Math.max(narrow[i0], k); narrow[i1] = Math.max(narrow[i1], k); narrow[i2] = Math.max(narrow[i2], k);
    }
  }
  for (let i = 0; i < N; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    edge[i] = round ? 0.3 : Math.min(1, (1 - Math.max(ax, ay, az)) * 3.4) * narrow[i] * edgeGain;
    if (az >= ax && az >= ay) { pat[i * 2] = x; pat[i * 2 + 1] = y; } else if (ay >= ax) { pat[i * 2] = x; pat[i * 2 + 1] = z; } else { pat[i * 2] = z; pat[i * 2 + 1] = y; }
    if (az > 0.55) {
      det[i * 2] = n.getZ(i) > 0 ? (x - box.min.x) / (2 * W) : (W + box.max.x - x) / (2 * W);
      det[i * 2 + 1] = (y - box.min.y) / H;
    } else { det[i * 2] = -1; det[i * 2 + 1] = -1; }
  }
  g.setAttribute('aPat', new THREE.BufferAttribute(pat, 2));
  g.setAttribute('aDet', new THREE.BufferAttribute(det, 2));
  g.setAttribute('uv1', new THREE.BufferAttribute(det.slice(), 2));
  g.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1));
}

/* --------------------------------------------------------------------------
   6 · MATERIALS  (shader add-on: camo, battleworn, engraving, wood grain)
   -------------------------------------------------------------------------- */
const SHARED = {
  uMode: { value: 0 }, uPatScale: { value: 1 / 90 },
  uCamoMap: { value: null }, uCamo0: { value: new THREE.Color() }, uCamo1: { value: new THREE.Color() }, uCamo2: { value: new THREE.Color() }, uCamo3: { value: new THREE.Color() },
  uWearMap: { value: null }, uWearAmt: { value: 0.35 }, uWearColor: { value: new THREE.Color() }, uWearMetal: { value: 1 },
  uEngMap: { value: null }, uEngOn: { value: 0 }, uEngColor: { value: new THREE.Color() }, uEngMetal: { value: 1 },
  uWoodMap: { value: null },
};
const FRAG_HEAD = `
uniform float uMode, uPatScale, uWearAmt, uWearMetal, uEngOn, uEngMetal, uCamoOn, uPaint, uWood, uEngPart;
uniform vec3 uCamo0, uCamo1, uCamo2, uCamo3, uWearColor, uEngColor;
uniform sampler2D uCamoMap, uWearMap, uEngMap, uWoodMap;
varying vec2 vPat; varying vec2 vDet; varying float vEdge;`;
const FRAG_BODY = `
vec2 pu = vPat * uPatScale;
// micro surface: real coatings are never perfectly even, so roughness drifts a little
float grain = texture2D(uWearMap, pu * 7.0).r;
roughnessFactor = clamp(roughnessFactor * (0.92 + 0.16 * grain), 0.05, 1.0);
// light catches machined edges first (the "game asset" edge highlight)
if (uPaint > 0.5) diffuseColor.rgb *= 1.0 + vEdge * 0.16;
if (uWood > 0.5) { float g = texture2D(uWoodMap, vec2(pu.x * 0.6, pu.y * 5.0)).r; diffuseColor.rgb *= mix(0.62, 1.22, g); }
if (uPaint > 0.5 && uCamoOn > 0.5 && uMode > 1.5) {
  vec4 c = texture2D(uCamoMap, pu * 1.5);
  vec3 col = uCamo0; col = mix(col, uCamo1, c.r); col = mix(col, uCamo2, c.g); col = mix(col, uCamo3, c.b);
  diffuseColor.rgb = col;
}
if (uPaint > 0.5 && uMode > 0.5 && uMode < 1.5) {
  // wear shows first on edges and corners, then spreads with the noise; scratches on top
  vec2 wt = texture2D(uWearMap, pu * 1.4).rg;
  float v = vEdge * (0.55 + 0.85 * wt.r) + wt.r * 0.34 + wt.g * 0.32;   // edges first, flats only at high wear
  float m = smoothstep(1.0 - uWearAmt, 1.0 - uWearAmt + 0.06, v);
  diffuseColor.rgb = mix(diffuseColor.rgb, uWearColor, m);
  metalnessFactor = mix(metalnessFactor, uWearMetal, m);
  roughnessFactor = mix(roughnessFactor, 0.36, m);
}
if (uEngOn > 0.5 && uEngPart > 0.5 && vDet.x >= 0.0) {
  float e = texture2D(uEngMap, vDet).r;
  diffuseColor.rgb = mix(diffuseColor.rgb, uEngColor, e);
  metalnessFactor = mix(metalnessFactor, uEngMetal, e);
  roughnessFactor = mix(roughnessFactor, 0.3, e);
}`;
function makeMaterial(part, m) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x777777, roughness: 0.5, metalness: 0.1, envMapIntensity: 0.75 });
  mat.userData.u = {
    uCamoOn: { value: part.camo ? 1 : 0 }, uPaint: { value: part.fixed || part.role === 'grips' ? 0 : 1 },
    uWood: { value: 0 }, uEngPart: { value: m.engrave.part === part.id ? 1 : 0 },
  };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, SHARED, mat.userData.u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aPat; attribute vec2 aDet; attribute float aEdge; varying vec2 vPat; varying vec2 vDet; varying float vEdge;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPat = aPat; vDet = aDet; vEdge = aEdge;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + FRAG_BODY);
  };
  return mat;
}
// apply the current state to one part's material
function paintPart(part, mat) {
  if (part.fixed) { const f = FIXED[part.fixed]; mat.color.set(f.hex); mat.roughness = f.rough; mat.metalness = f.metal; mat.clearcoat = 0; mat.envMapIntensity = f.metal ? 1 : 0.3; return; }
  const c = COLORS[state.colors[state.model][part.id]] || COLORS.graphite, sh = SHEEN[state.sheen];
  mat.color.set(c.hex);
  const ck = !c.kind;
  mat.roughness = ck ? sh.rough : c.rough;
  mat.metalness = ck ? 0.12 : c.metal;
  mat.clearcoat = ck ? sh.coat : (c.kind === 'metal' ? 0.3 : 0);
  mat.clearcoatRoughness = 0.25;
  mat.envMapIntensity = c.kind === 'metal' ? 1.1 : 0.75;
  mat.userData.u.uWood.value = c.kind === 'wood' ? 1 : 0;
}

/* --------------------------------------------------------------------------
   7 · SCENE
   -------------------------------------------------------------------------- */
const stage = $('#labStage'), cvs = $('#labCanvas');
let renderer, scene, camera, controls, ground, keyLight, current = null;
let composer, gtao, grainPass;
let selected = null, hovered = null, pulseT = 0, visible = true, needsShot = false;
const TEX = {}, BUILT = {};   // BUILT caches carved geometry per gun so switching back is instant
// full effects on desktop; phones get the same look minus ambient occlusion + bloom
const HQ = !matchMedia('(max-width: 760px)').matches && !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

/* Studio lighting: an invisible "photo studio" of glowing panels that the
   metal and clear-coat reflect. Long strip lights give the crisp highlights
   you see on guns in modern shooters' gunsmith screens. */
function studioEnvironment() {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshBasicMaterial({ color: 0x0b0a09, side: THREE.BackSide }));
  room.position.y = 10; s.add(room);
  const panel = (w, h, power, color, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 1, 0); s.add(m);
  };
  panel(20, 5, 1.9, 0xffffff, [0, 14, 2]);          // overhead softbox (kept gentle so flat tops don't blow out)
  panel(3, 16, 7, 0xfff1df, [-15, 5, 7]);           // tall strip, front left
  panel(3, 16, 6.5, 0xe2ebff, [15, 5, -7]);         // tall strip, back right (cool rim)
  panel(16, 8, 2.6, 0xffffff, [3, 4, 17]);          // big front fill
  panel(12, 3, 1.0, 0xff8a50, [-8, 2, -17]);        // warm kicker from behind (brand orange)
  panel(30, 30, 0.5, 0x2a2420, [0, -4, 0]);         // dim bounce off the bench
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(s, 0.03).texture; pm.dispose();
  return env;
}

/* Backdrop: a soft pool of light behind the gun, fading to black at the edges,
   so dark finishes stand out from the background. */
function backdrop(w, h) {
  const c = canvas(Math.max(2, Math.round(w)), Math.max(2, Math.round(h))), x = c.getContext('2d');
  const g = x.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.62);
  g.addColorStop(0, '#4a4540'); g.addColorStop(0.4, '#262321'); g.addColorStop(1, '#080808');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* Final touch, like a game camera: soft vignette + a whisper of film grain */
const FinishShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 d = (vUv - 0.5) * vec2(1.15, 1.0);
      c.rgb *= mix(0.72, 1.0, smoothstep(0.85, 0.25, length(d)));
      float n = fract(sin(dot(vUv * 913.0 + uTime, vec2(12.9898, 78.233))) * 43758.5453);
      c.rgb += (n - 0.5) * 0.014;
      gl_FragColor = c;
    }`,
};

function initScene() {
  renderer = new THREE.WebGLRenderer({ canvas: cvs, antialias: true, alpha: false, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, HQ ? 2 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.4;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  scene.environment = studioEnvironment();
  camera = new THREE.PerspectiveCamera(26, 1, 1, 20000);
  keyLight = new THREE.DirectionalLight(0xfff0dc, 2.4); keyLight.castShadow = true; keyLight.shadow.mapSize.set(2048, 2048); keyLight.shadow.bias = -0.0004; keyLight.shadow.normalBias = 0.4; keyLight.shadow.radius = 7;
  const rim = new THREE.DirectionalLight(0xcfdcff, 3.0), fill = new THREE.DirectionalLight(0xffffff, 0.5), kick = new THREE.DirectionalLight(0xff8a4c, 0.45);
  scene.add(keyLight, keyLight.target, rim, fill, kick);
  scene.userData.rim = rim; scene.userData.fill = fill; scene.userData.kick = kick;
  ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.55 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // post-processing chain: render → ambient occlusion → bloom → tone map → vignette/grain
  // (if any of this fails, the lab simply renders without the extra effects)
  try {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
    if (HQ) {
      gtao = new GTAOPass(scene, camera, 1, 1);
      gtao.blendIntensity = 0.9;
      composer.addPass(gtao);
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.18, 0.35, 0.88));
    }
    composer.addPass(new OutputPass());
    grainPass = new ShaderPass(FinishShader); composer.addPass(grainPass);
  } catch (e) { console.warn('post-processing off', e); composer = null; gtao = null; }
  controls = new OrbitControls(camera, cvs);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
  controls.autoRotate = true; controls.autoRotateSpeed = 0.7;
  controls.minPolarAngle = 0.12; controls.maxPolarAngle = Math.PI * 0.6;
  controls.addEventListener('start', () => { setSpin(false); });
  // Mouse wheel zooms only once someone has clicked into the 3D view, so scrolling
  // down the page never gets stuck on the gun. Leaving the view hands the wheel back.
  controls.enableZoom = false;
  cvs.addEventListener('pointerdown', () => { controls.enableZoom = true; });
  cvs.addEventListener('pointerleave', () => { controls.enableZoom = false; });
  // Phones: a sideways swipe turns the gun, an up/down swipe scrolls the page.
  if (matchMedia('(pointer: coarse)').matches) {
    cvs.style.touchAction = 'pan-y';
    const hint = $('#labHint'); if (hint) hint.textContent = 'Swipe sideways to turn · Tap a part to paint it';
  }
  TEX.wear = wearTexture(); TEX.wood = woodTexture(); TEX.camo = {};
  SHARED.uWearMap.value = TEX.wear; SHARED.uWoodMap.value = TEX.wood;
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { threshold: 0.01 }).observe(stage);
  bindPicking();
  resize();
  requestAnimationFrame(loop);
}

// carve every solid of a gun once, then reuse (CSG is the slow part)
function geometryFor(m) {
  if (BUILT[m.id]) return BUILT[m.id];
  try { return buildGeometry(m); }
  catch (e) { console.warn('carving failed, using plain solids', e); CSG = null; return buildGeometry(m); }
}
function buildGeometry(m) {
  const geos = m.parts.map(p => p.solids.map(carve));
  // bounds from the uncut solids (cuts only remove material)
  const box = new THREE.Box3();
  m.parts.forEach(p => p.solids.forEach(s => { const g = solid(s); g.computeBoundingBox(); box.union(g.boundingBox); g.dispose(); }));
  geos.forEach((list, i) => list.forEach((g, k) => addUVs(g, box, m.parts[i].solids[k])));
  return (BUILT[m.id] = { geos, box });
}

function buildModel(m) {
  if (current) { scene.remove(current.group); current.group.traverse(o => { if (o.isMesh) o.material.dispose(); }); current.det.bump.dispose(); current.det.eng.dispose(); }
  const { geos, box } = geometryFor(m);
  const D = detailCanvases(m, box); drawDetails(m, D);
  const det = { canvas: D, bump: tex(D.bump, false), eng: tex(D.eng, false) };
  det.bump.channel = 1; det.bump.wrapS = det.bump.wrapT = THREE.ClampToEdgeWrapping;
  det.eng.wrapS = det.eng.wrapT = THREE.ClampToEdgeWrapping;
  SHARED.uEngMap.value = det.eng;
  const group = new THREE.Group(), parts = {};
  m.parts.forEach((p, i) => {
    const mat = makeMaterial(p, m);
    mat.bumpMap = det.bump; mat.bumpScale = 1.5;
    const meshes = geos[i].map(g => {
      const mesh = new THREE.Mesh(g, mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.part = p.fixed ? null : p.id;
      group.add(mesh); return mesh;
    });
    parts[p.id] = { part: p, mat, meshes };
  });
  scene.add(group);
  current = { m, group, parts, box, det };
  SHARED.uPatScale.value = 1 / (m.id === 'ar15' ? 170 : 95);
  // ground just under the model, light + shadow sized to it
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  ground.position.set(c.x, box.min.y - size.y * 0.06, 0); ground.scale.set(size.x * 4, size.x * 4, 1);
  keyLight.position.set(c.x - size.x * 0.6, c.y + size.x * 1.3, size.x * 0.9); keyLight.target.position.copy(c);
  const sc = keyLight.shadow.camera, e = size.x * 0.8; sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.near = 1; sc.far = size.x * 5; sc.updateProjectionMatrix();
  scene.userData.rim.position.set(c.x + size.x, c.y + size.x * 0.5, -size.x * 1.2);
  scene.userData.fill.position.set(c.x + size.x * 0.4, c.y - size.x * 0.2, size.x);
  scene.userData.kick.position.set(c.x - size.x * 1.2, c.y + size.x * 0.2, -size.x * 0.8);
  // ambient occlusion radius scales with the gun (world units are millimetres)
  if (gtao) gtao.updateGtaoMaterial({ radius: size.x * 0.045, thickness: size.x * 0.03, distanceExponent: 1.4, scale: 1.1, samples: 16 });
  applyAll();
  resize();
  setView('34', true);
}

function applyAll() {
  if (!current) return;
  const m = current.m;
  Object.values(current.parts).forEach(({ part, mat }) => paintPart(part, mat));
  SHARED.uMode.value = { solid: 0, worn: 1, camo: 2 }[state.mode];
  if (!TEX.camo[state.camo.style]) TEX.camo[state.camo.style] = camoTexture(state.camo.style);
  SHARED.uCamoMap.value = TEX.camo[state.camo.style];
  ['uCamo0', 'uCamo1', 'uCamo2', 'uCamo3'].forEach((k, i) => SHARED[k].value.set(COLORS[state.camo.colors[i]].hex));
  const wc = COLORS[state.wear.color]; SHARED.uWearColor.value.set(wc.hex); SHARED.uWearMetal.value = wc.kind === 'metal' ? wc.metal : 0.12; SHARED.uWearAmt.value = state.wear.amount;
  const ec = COLORS[state.engrave.color]; SHARED.uEngColor.value.set(ec.hex); SHARED.uEngMetal.value = ec.kind === 'metal' ? ec.metal : 0.12;
  SHARED.uEngOn.value = state.engrave.style === 'none' ? 0 : 1;
}
function redrawDetails() { if (!current) return; drawDetails(current.m, current.det.canvas); current.det.bump.needsUpdate = true; current.det.eng.needsUpdate = true; }

/* camera views */
const VIEWS = { '34': [0.3, 0.3, 1], left: [0, 0.06, 1], right: [0.02, 0.06, -1], top: [0.02, 1, 0.05], front: [1, 0.12, 0.25] };
let camAnim = null;
function setView(v, instant) {
  if (!current) return;
  const t = current.box.getCenter(new THREE.Vector3());
  const dir = new THREE.Vector3(...VIEWS[v]).normalize();
  const to = t.clone().add(dir.multiplyScalar(fitDist()));
  if (instant) { camera.position.copy(to); controls.target.copy(t); controls.update(); }
  else camAnim = { from: camera.position.clone(), to, t0: performance.now(), tFrom: controls.target.clone(), tTo: t };
  $$('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === v));
}
// distance that fits the whole gun in view for the current canvas shape
function fitDist() {
  const a = cvs.clientWidth / Math.max(1, cvs.clientHeight), t = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const size = current.box.getSize(new THREE.Vector3());
  return Math.max(size.x / (0.86 * t * a), size.y / (0.66 * t));   // leave a margin so the near end never touches the frame
}
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false);
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
  camera.aspect = w / h;
  if (scene.background) scene.background.dispose();
  scene.background = backdrop(w, h);
  if (current) {
    const d = fitDist(); controls.minDistance = d * 0.35; controls.maxDistance = d * 1.6;
    camera.near = d * 0.08; camera.far = d * 6;    // tight depth range = clean ambient occlusion
  }
  camera.updateProjectionMatrix();
}
let spinning = true;
// + / − buttons: move the camera toward or away from the gun
function zoom(dir) {
  if (!current) return;
  const t = controls.target, off = camera.position.clone().sub(t);
  const d = THREE.MathUtils.clamp(off.length() * (dir > 0 ? 0.8 : 1.25), controls.minDistance, controls.maxDistance);
  camAnim = { from: camera.position.clone(), to: t.clone().add(off.setLength(d)), t0: performance.now(), tFrom: t.clone(), tTo: t.clone() };
}
function setSpin(on) { spinning = on; controls.autoRotate = on; const b = $('#labSpin'); if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }

function loop(now) {
  requestAnimationFrame(loop);
  if (!visible || !current) return;
  if (camAnim) {
    const k = Math.min(1, (now - camAnim.t0) / 750), e = 1 - Math.pow(1 - k, 3);
    camera.position.lerpVectors(camAnim.from, camAnim.to, e); controls.target.lerpVectors(camAnim.tFrom, camAnim.tTo, e);
    if (k >= 1) camAnim = null;
  }
  controls.update();
  // highlight: selected part pulses briefly, hovered part glows faintly
  Object.entries(current.parts).forEach(([id, { mat }]) => {
    let g = 0;
    if (id === selected) g = Math.max(0, 1 - (now - pulseT) / 1600) * (0.5 + 0.5 * Math.sin((now - pulseT) / 90));
    if (id === hovered && id !== selected) g = Math.max(g, 0.28);
    mat.emissive.setRGB(1, 0.36, 0.12); mat.emissiveIntensity = g * 0.32;
  });
  if (composer) {
    try { grainPass.uniforms.uTime.value = (now % 10000) / 1000; composer.render(); }
    catch (e) { console.warn('post-processing failed, plain render from now on', e); composer = null; gtao = null; }
  }
  if (!composer) renderer.render(scene, camera);
  if (needsShot) { needsShot = false; saveShot(); }
}

/* picking: tap or click a part to select it; hover shows its name */
function bindPicking() {
  const ray = new THREE.Raycaster(), v = new THREE.Vector2(), tip = $('#labTip');
  const hit = e => {
    const r = cvs.getBoundingClientRect(); v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v, camera);
    const h = ray.intersectObjects(current.group.children, false).find(i => i.object.userData.part);
    return h ? h.object.userData.part : null;
  };
  let down = null;
  cvs.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  cvs.addEventListener('pointerup', e => {
    if (!down || !current) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || performance.now() - down.t > 500; down = null;
    if (moved) return;
    const id = hit(e); if (id) selectTarget({ type: 'part', id }, true);
  });
  cvs.addEventListener('pointermove', e => {
    if (!current || e.pointerType !== 'mouse' || e.buttons) { hovered = null; tip.hidden = true; return; }
    const id = hit(e); hovered = id; cvs.style.cursor = id ? 'pointer' : 'grab';
    if (id) { const r = stage.getBoundingClientRect(); tip.textContent = current.parts[id].part.name; tip.style.left = (e.clientX - r.left + 14) + 'px'; tip.style.top = (e.clientY - r.top + 14) + 'px'; tip.hidden = false; }
    else tip.hidden = true;
  });
  cvs.addEventListener('pointerleave', () => { hovered = null; tip.hidden = true; });
}

/* save a picture of the current view */
function saveShot() {
  try {
    const a = document.createElement('a'); a.href = cvs.toDataURL('image/png');
    a.download = `fueslein-finish-${state.model}.png`; document.body.appendChild(a); a.click(); a.remove();
  } catch (e) { toast('Your browser blocked the download'); }
}

/* --------------------------------------------------------------------------
   8 · PANEL UI
   -------------------------------------------------------------------------- */
const sw = (key, extra = '') => { const c = COLORS[key]; return `<i class="dot" style="--c:${c.hex}" ${extra}></i>`; };
function toast(msg) { window.dispatchEvent(new CustomEvent('ff:toast', { detail: msg })); }

function renderPanel() {
  const m = model();
  // step 1 · platform
  $$('#labModels [data-model]').forEach(b => b.setAttribute('aria-pressed', b.dataset.model === state.model));
  $('#labTag').textContent = m.tag;
  // step 2 · finish
  $$('#labModes [data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === state.mode));
  $$('#labSheen [data-sheen]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sheen === state.sheen));
  $('#labWorn').hidden = state.mode !== 'worn';
  $('#labCamo').hidden = state.mode !== 'camo';
  $('#labWearAmt').value = Math.round(state.wear.amount * 100);
  $('#labWearPct').textContent = Math.round(state.wear.amount * 100) + '%';
  $('#labWearColor').innerHTML = `${sw(state.wear.color)}<span>${esc(COLORS[state.wear.color].name)}</span>`;
  $$('#labCamoStyle [data-camo]').forEach(b => b.setAttribute('aria-pressed', b.dataset.camo === state.camo.style));
  $('#labCamoSlots').innerHTML = state.camo.colors.map((k, i) => `<button type="button" class="slot ${tgt('camo', i) ? 'on' : ''}" data-camo-slot="${i}" title="${esc(COLORS[k].name)}">${sw(k)}<span>${i ? 'Color ' + (i + 1) : 'Base'}</span></button>`).join('');
  // step 3 · parts
  $('#labParts').innerHTML = paintable(m).map(p => {
    const k = state.colors[m.id][p.id], c = COLORS[k], camo = state.mode === 'camo' && p.camo;
    return `<button type="button" class="part ${tgt('part', p.id) ? 'on' : ''}" data-part="${p.id}" aria-pressed="${tgt('part', p.id)}">
      ${camo ? '<i class="dot camo"></i>' : sw(k)}<span class="pn">${esc(p.name)}</span><span class="pc">${camo ? 'Camo' : esc(c.name)}</span></button>`;
  }).join('');
  // engraving
  $$('#labEngrave [data-eng]').forEach(b => b.setAttribute('aria-pressed', b.dataset.eng === state.engrave.style));
  $('#labEngColor').hidden = state.engrave.style === 'none';
  $('#labEngColor').innerHTML = `<button type="button" class="slot ${tgt('engrave') ? 'on' : ''}" data-eng-slot>${sw(state.engrave.color)}<span>Engraving: ${esc(COLORS[state.engrave.color].name)}</span></button>`;
  // step 4 · palette
  const t = state.target, cur = currentKey();
  $('#labPainting').textContent = targetLabel();
  $('#labPalette').innerHTML = GROUPS.map(g => `<div class="pg"><small>${g}</small><div class="sw-row">${Object.entries(COLORS).filter(([, c]) => c.group === g)
    .map(([k, c]) => `<button type="button" class="sw ${k === cur ? 'on' : ''}" aria-pressed="${k === cur}" data-color="${k}" style="--c:${c.hex}" title="${esc(c.name)} · ${c.code}" aria-label="${esc(c.name)} ${c.code}"></button>`).join('')}</div></div>`).join('');
  $('#labNow').textContent = `${COLORS[cur].name} · ${COLORS[cur].code}`;
  $('#labCallout').textContent = targetLabel();
  // presets
  $('#labPresets').innerHTML = PRESETS.map((p, i) => `<button type="button" class="preset" data-preset="${i}"><span class="pv">${['main', 'body', 'accent'].map(r => `<i style="background:${COLORS[p[r]].hex}"></i>`).join('')}</span>${esc(p.name)}</button>`).join('');
}
const tgt = (type, id) => state.target.type === type && (id === undefined || state.target.id === id);
function currentKey() {
  const t = state.target;
  if (t.type === 'camo') return state.camo.colors[t.id];
  if (t.type === 'wear') return state.wear.color;
  if (t.type === 'engrave') return state.engrave.color;
  return state.colors[state.model][t.id];
}
function targetLabel() {
  const t = state.target;
  if (t.type === 'camo') return t.id ? `Camo color ${t.id + 1}` : 'Camo base';
  if (t.type === 'wear') return 'Wear color';
  if (t.type === 'engrave') return 'Engraving color';
  const p = model().parts.find(p => p.id === t.id); return p ? p.name : '';
}
function selectTarget(t, fromModel) {
  state.target = t;
  if (t.type === 'part') { selected = t.id; pulseT = performance.now(); }
  renderPanel();
  if (fromModel) { const el = $(`#labParts [data-part="${t.id}"]`); el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}
function paint(key) {
  const t = state.target;
  if (t.type === 'camo') state.camo.colors[t.id] = key;
  else if (t.type === 'wear') state.wear.color = key;
  else if (t.type === 'engrave') state.engrave.color = key;
  else state.colors[state.model][t.id] = key;
  applyAll(); renderPanel();
}

function bindPanel() {
  const panel = $('#labPanel');
  panel.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.model) {
      if (b.dataset.model === state.model) return;
      state.model = b.dataset.model; state.target = { type: 'part', id: paintable(model())[0].id }; selected = null; renderPanel();
      if (!current) return;   // 3D still loading: it builds whichever gun is picked when it's ready
      stage.classList.add('swap');
      clearTimeout(bindPanel.swapTimer);
      bindPanel.swapTimer = setTimeout(() => { buildModel(model()); stage.classList.remove('swap'); renderPanel(); }, 160);
      return;
    }
    if (b.dataset.mode) { state.mode = b.dataset.mode; if (state.mode === 'camo') state.target = { type: 'camo', id: 0 }; else if (state.target.type === 'camo') state.target = { type: 'part', id: paintable(model())[0].id }; applyAll(); renderPanel(); return; }
    if (b.dataset.sheen) { state.sheen = b.dataset.sheen; applyAll(); renderPanel(); return; }
    if (b.dataset.camo) { state.camo.style = b.dataset.camo; applyAll(); renderPanel(); return; }
    if (b.dataset.camoSlot !== undefined) return selectTarget({ type: 'camo', id: +b.dataset.camoSlot });
    if (b.hasAttribute('data-wear-slot')) return selectTarget({ type: 'wear' });
    if (b.hasAttribute('data-eng-slot')) return selectTarget({ type: 'engrave' });
    if (b.dataset.part) return selectTarget({ type: 'part', id: b.dataset.part });
    if (b.dataset.color) return paint(b.dataset.color);
    if (b.dataset.eng) { state.engrave.style = b.dataset.eng; if (b.dataset.eng !== 'none') state.target = { type: 'engrave' }; else if (state.target.type === 'engrave') state.target = { type: 'part', id: paintable(model())[0].id }; redrawDetails(); applyAll(); renderPanel(); return; }
    if (b.dataset.preset) {
      const p = PRESETS[+b.dataset.preset];
      model().parts.forEach(pt => { if (!pt.fixed) state.colors[state.model][pt.id] = p[pt.role] || p.accent; });
      if (state.mode === 'camo') state.mode = 'solid';
      applyAll(); renderPanel(); toast(`${p.name} applied`); return;
    }
    if (b.id === 'labPaintAll') { const k = currentKey(); paintable(model()).forEach(pt => state.colors[state.model][pt.id] = k); applyAll(); renderPanel(); return; }
    if (b.id === 'labReset') {
      model().parts.forEach(pt => { if (!pt.fixed) state.colors[state.model][pt.id] = pt.color; });
      Object.assign(state, { mode: 'solid', sheen: 'satin', target: { type: 'part', id: paintable(model())[0].id } });
      Object.assign(state.engrave, DEFAULTS.engrave); Object.assign(state.wear, DEFAULTS.wear); state.camo = structuredClone(DEFAULTS.camo);
      if (current) { redrawDetails(); applyAll(); setView('34'); }
      renderPanel(); toast('Reset to the factory look'); return;
    }
    if (b.id === 'labQuote') { window.dispatchEvent(new CustomEvent('ff:lab-quote', { detail: buildSheet() })); return; }
  });
  $('#labWearAmt').addEventListener('input', e => { state.wear.amount = +e.target.value / 100; $('#labWearPct').textContent = e.target.value + '%'; applyAll(); });
  stage.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (!current) return;   // still loading
    if (b.dataset.view) { setView(b.dataset.view); setSpin(false); }
    if (b.dataset.zoom) { zoom(b.dataset.zoom === 'in' ? 1 : -1); setSpin(false); }
    if (b.id === 'labSpin') setSpin(!spinning);
    if (b.id === 'labShot') { needsShot = true; toast('Saving image…'); }
  });
}

/* --------------------------------------------------------------------------
   9 · BUILD SHEET  (plain text for the quote form)
   -------------------------------------------------------------------------- */
function buildSheet() {
  const m = model(), c = k => `${COLORS[k].name} (${COLORS[k].code})`;
  const lines = [`Finish Lab build — ${m.label}`, ''];
  const modeTxt = { solid: 'Solid colors', worn: `Battleworn, ${Math.round(state.wear.amount * 100)}% wear showing ${COLORS[state.wear.color].name}`, camo: `${state.camo.style[0].toUpperCase() + state.camo.style.slice(1)} camo: ${state.camo.colors.map(k => COLORS[k].name).join(' / ')}` }[state.mode];
  lines.push(`Pattern: ${modeTxt}`, `Sheen: ${state.sheen[0].toUpperCase() + state.sheen.slice(1)}`);
  if (state.engrave.style !== 'none') lines.push(`Laser engraving: ${state.engrave.style === 'mark' ? 'Shop mark' : 'Scrollwork'} on the ${m.parts.find(p => p.id === m.engrave.part).name.toLowerCase()}, filled ${COLORS[state.engrave.color].name}`);
  lines.push('', 'Parts:');
  paintable(m).forEach(p => lines.push(`- ${p.name}: ${state.mode === 'camo' && p.camo ? 'Camo' : c(state.colors[m.id][p.id])}`));
  return { text: lines.join('\n'), model: m.label, engraving: state.engrave.style !== 'none' };
}

/* --------------------------------------------------------------------------
   START
   -------------------------------------------------------------------------- */
function start() {
  try {
    const test = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (!test) throw new Error('no webgl');
    initScene();
    state.target = { type: 'part', id: paintable(model())[0].id };
    bindPanel(); renderPanel();
    Promise.all([document.fonts?.ready, loadCSG()])
      .then(() => { buildModel(model()); stage.classList.add('ready'); window.FF_LAB_READY = true; })
      .catch(err => { console.error(err); stage.classList.add('failed'); $('#labLoading').textContent = 'The 3D preview hit a snag. You can still pick colors and send the build.'; window.FF_LAB_READY = true; });
  } catch (err) {
    console.error(err);
    stage.classList.add('failed');
    $('#labLoading').textContent = 'The 3D preview needs a newer browser. You can still pick colors and send the build.';
    bindPanel(); renderPanel(); window.FF_LAB_READY = true;
  }
}
start();
