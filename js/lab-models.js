/* ==========================================================================
   FINISH LAB · GUN MODELS (pure data, no 3D code in this file)
   --------------------------------------------------------------------------
   Every gun is built from solids, measured in millimetres:
     x = rear (0) → muzzle,   y = bottom → top,   z = width (+z is the LEFT side)

   Solid types
     extrude : a flat SIDE profile (SVG-style path "M x y L x y Q cx cy x y Z")
               pushed out to a thickness (depth), centred on z (or at z)
     xext    : a CROSS-SECTION (path in z,y) pushed along the barrel axis
               from x=from to x=to. Rails, handguards, slide tops.
     lathe   : a turned part (barrels, scopes, muzzle devices). pts = [[x, radius], ...]
               spun around a line parallel to x at height y (and z). Walk the outline
               rear cap → outside → front cap (→ back along the bore for hollow parts).
     cyl     : a plain cylinder. axis 'x', 'y' or 'z'
     box     : a rounded block given as x:[from,to] y:[from,to] z:[from,to]

   Edges (extrude, xext and box)
     bevel : radius of the rounded edge, in mm. Small (about 1) for machined parts.
     round : 0 to 1. How much of the thickness is rounded over. Leave it out for
             flat-sided parts (slides, receivers). Use 0.6 to 0.8 for parts that
             are rounded in the hand: grips, trigger guards, stocks.

   Shaping (done with real 3D boolean cuts when the CSG library loads)
     clip : keep only the part of the solid that is also inside this solid.
            e.g. a slab slide profile clipped by a chamfered cross-section.
     cut  : a list of solids carved out: ejection ports, serrations, slots.
     rx   : [degrees, y, z] rotates a solid around the x axis through (y, z).

   Part fields
     id / name   : used in the parts list and the build sheet
     role        : main | body | accent | metal | grips | fixed  (presets paint by role)
     camo        : true if a camo pattern covers this part
     color       : starting colour key (see COLORS in finish-lab.js)
     fixed       : rubber, glass, bore and other bits the customer can't recolour

   details(ctx) draws fine surface texture (stipple, checkering, ribs) as a
   height map on the SIDE faces. ctx is already scaled to millimetres with y up.
   engrave.area / engrave.mark: where scrollwork / the shop mark go when engraving is on.
   ========================================================================== */

/* ---------- helpers that build solids ---------- */
const range = (a, b, step) => { const out = []; for (let x = a; x <= b + 1e-6; x += step) out.push(x); return out; };

// vertical serration grooves cut into both sides of a slide
const serrations = (x0, x1, pitch, w, y0, y1, side, deep) => range(x0, x1, pitch).flatMap(x => [
  { type: 'box', x: [x, x + w], y: [y0, y1], z: [side - deep, side + 4], bevel: 0 },
  { type: 'box', x: [x, x + w], y: [y0, y1], z: [-side - 4, -side + deep], bevel: 0 },
]);

// MIL-STD-1913 Picatinny rail: dovetail section with cross slots on a 10 mm pitch
const picatinny = (x0, x1, y) => ({
  type: 'xext', from: x0, to: x1, bevel: 0.5,
  d: `M -8 ${y} L 8 ${y} L 8 ${y + 2} L 10.6 ${y + 4} L 10.6 ${y + 6.4} L 8.8 ${y + 8.2} L -8.8 ${y + 8.2} L -10.6 ${y + 6.4} L -10.6 ${y + 4} L -8 ${y + 2} Z`,
  cut: range(x0 + 3, x1 - 8.2, 10).map(x => ({ type: 'box', x: [x, x + 5.2], y: [y + 4.3, y + 12], z: [-14, 14], bevel: 0 })),
});

// regular octagon cross-section (flat top and sides), as a path in z,y
const octagon = (apothem, yc) => {
  const R = apothem / Math.cos(Math.PI / 8);
  return range(0, 7, 1).map(k => {
    const a = (22.5 + 45 * k) * Math.PI / 180;
    return `${k ? 'L' : 'M'} ${(R * Math.cos(a)).toFixed(2)} ${(yc + R * Math.sin(a)).toFixed(2)}`;
  }).join(' ') + ' Z';
};

// the same solid on the left and the right side of the gun
const bothSides = s => [s,
  s.type === 'box' ? { ...s, z: [-s.z[1], -s.z[0]] }
  : s.type === 'cyl' ? { ...s, from: -s.to, to: -s.from }
  : { ...s, z: -s.z }];

/* ---------- helpers that draw surface texture in details() ---------- */
const stipple = (ctx, poly, density, r, seed = 3) => {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  ctx.save(); ctx.beginPath(); poly.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.clip();
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const n = Math.round((x1 - x0) * (y1 - y0) * density);
  for (let i = 0; i < n; i++) {
    ctx.beginPath(); ctx.arc(x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), r * (0.6 + rnd() * 0.7), 0, 7); ctx.fill();
  }
  ctx.restore();
};
const checker = (ctx, poly, pitch, w, alpha = 1) => {
  ctx.save(); ctx.beginPath(); poly.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.clip();
  ctx.lineWidth = w; ctx.globalAlpha = alpha;
  for (let k = -200; k < 300; k += pitch) {
    ctx.beginPath(); ctx.moveTo(-50, k); ctx.lineTo(250, k + 300); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-50, k + 300); ctx.lineTo(250, k); ctx.stroke();
  }
  ctx.restore(); ctx.globalAlpha = 1;
};

/* ==========================================================================
   1 · STRIKER PISTOL (Glock 19-style, 9mm)
   x = 0 at the back of the slide, y = 0 at the bottom of the magazine.
   ========================================================================== */
const PISTOL = {
  id: 'pistol', label: 'Glock-style 9mm', tag: 'GLOCK-STYLE · 9MM',
  engrave: { part: 'slide', area: [44, 101.5, 143, 114.5], mark: [44, 102.5, 96, 113.5] },
  parts: [
    { id: 'slide', name: 'Slide', role: 'main', camo: true, color: 'bronze',
      solids: [
        { type: 'extrude', depth: 25.5, bevel: 0.9,
          d: 'M 2 99.5 L 173 99.5 Q 176 99.5 176 102.5 L 176 119 Q 176 121 174 121 L 5 121 Q 2 121 2 118 Z',
          // flat sides with angled top edges
          clip: { type: 'xext', from: -2, to: 180, bevel: 0, d: 'M -12.75 98 L 12.75 98 L 12.75 115.6 L 9.4 121.5 L -9.4 121.5 L -12.75 115.6 Z' },
          cut: [
            { type: 'box', x: [76, 104], y: [111, 126], z: [-16, 1.5], bevel: 0 },          // ejection port (right side + top)
            { type: 'cyl', axis: 'x', from: 170, to: 180, y: 111.5, r: 6.6, seg: 32 },      // barrel opening
            { type: 'cyl', axis: 'x', from: 171, to: 180, y: 102.3, r: 2.4, seg: 20 },      // recoil spring guide opening
            ...serrations(12, 38, 3.1, 1.5, 100.8, 116, 12.75, 0.9),                        // rear serrations
            ...serrations(147, 166, 3.1, 1.5, 100.8, 116, 12.75, 0.9),                      // front serrations
          ] },
        { type: 'box', x: [58, 76], y: [110.8, 114], z: [-13.4, -12.3], bevel: 0.4 },       // extractor
      ] },
    { id: 'barrel', name: 'Barrel', role: 'metal', color: 'stainless',
      solids: [
        { type: 'lathe', y: 111.5, pts: [[78, 0], [78, 6.2], [177.2, 6.2], [177.8, 5.6], [177.8, 0]] },
        { type: 'box', x: [76.5, 103.5], y: [106, 120.6], z: [-9.2, 9.2], bevel: 0.8 },     // chamber hood, seen through the port
      ] },
    { id: 'frame', name: 'Frame', role: 'body', camo: true, color: 'graphite',
      solids: [
        // upper frame: dust cover with accessory rail, and the tang at the back
        { type: 'extrude', depth: 25, bevel: 1.8,
          d: 'M 3 99.5 L 164 99.5 L 164 89 Q 164 85.5 160.5 85.5 L 122 85.5 L 118.5 84 L 86 84 Q 80 84 78.5 78 L 76 64.5 L 71 58 L 45 66 ' +
             'L 22 80 Q 21 92 10 93.5 L 2 94.5 Q -2.5 95 -2 97 Q -1.5 99.5 3 99.5 Z',
          cut: [
            { type: 'box', x: [146, 151.5], y: [83, 88.2], z: [-14, 14], bevel: 0 },        // rail cross slot
            ...bothSides({ type: 'box', x: [128, 166], y: [89.8, 91.6], z: [11.5, 14], bevel: 0 }),   // rail grooves
          ] },
        // trigger guard: a little narrower than the frame, with softened edges
        { type: 'extrude', depth: 19, bevel: 2.2, round: 0.35,
          d: 'M 117 86 L 127 86 Q 124.4 85 124 82 L 122.5 59 Q 122 52 115 52 L 76 52 Q 69.5 52 67 47 L 60 52 L 72 66 L 76 64.5 ' +
             'Q 75.5 59 80 59 L 111 59 Q 116 59 116.4 64 L 117.6 80 Z' },
        // grip: fatter than the frame and rounded front and back. It runs up to just under
        // the slide so it swells smoothly out of the frame instead of ending in a ledge.
        { type: 'extrude', depth: 30, bevel: 7, round: 0.7,
          d: 'M -6.5 15 C -5 40 17 62 19.5 80 Q 20.5 90 15 94.5 L 66 95.5 Q 73.5 95.5 73.5 89 L 73 68 Q 70 64 69.5 60 L 67 47 L 51.5 9 ' +
             'Q 50.5 6 47 6 L -3.5 10.6 Q -7 11 -6.5 15 Z' },
      ] },
    { id: 'trigger', name: 'Trigger', role: 'accent', color: 'graphite',
      solids: [
        { type: 'extrude', depth: 6.5, bevel: 1, round: 0.5, d: 'M 95 86 Q 100.5 77 99 66.5 Q 98.6 63.4 96 63.6 L 94.4 63.9 Q 95.6 73 92 86 Z' },
        { type: 'extrude', depth: 1.6, bevel: 0.3, d: 'M 96 84 Q 101.6 77 100.2 67.5 L 99.2 67.5 Q 100.4 76.8 95 84 Z' },    // trigger safety blade
      ] },
    { id: 'slidestop', name: 'Slide stop', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 1.8, bevel: 0.5, z: 12.6, d: 'M 104 95.4 L 118 95.4 Q 122.5 95.4 122.5 98 L 122.5 98.9 L 104 98.9 Z' }] },
    { id: 'takedown', name: 'Takedown lever', role: 'accent', color: 'graphite',
      solids: bothSides({ type: 'box', x: [130, 137], y: [92.6, 96.4], z: [11.6, 13.5], bevel: 0.5 }) },
    { id: 'magrelease', name: 'Mag release', role: 'accent', color: 'graphite',
      solids: [{ type: 'box', x: [65, 73.5], y: [64, 73], z: [10.5, 15.2], bevel: 1.2 }] },
    { id: 'sights', name: 'Sights', role: 'accent', color: 'armor',
      solids: [
        { type: 'extrude', depth: 16, bevel: 0.6, d: 'M 8 120.6 L 21 120.6 L 21 122.4 L 19 125.8 L 8 125.8 Z',
          cut: [{ type: 'box', x: [6, 23], y: [123, 128], z: [-1.9, 1.9], bevel: 0 }] },    // rear sight with its notch
        { type: 'extrude', depth: 3.6, bevel: 0.5, d: 'M 164 120.6 L 170 120.6 L 169.4 125.4 L 165 125.4 Z' },   // front sight
      ] },
    { id: 'baseplate', name: 'Mag baseplate', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 30, bevel: 2, round: 0.4,
        d: 'M -8 11.6 L 51 6.6 Q 54 6.2 53.4 3.6 L 52.6 1.4 Q 52 0 49.5 0.2 L -6.5 5.2 Q -9 5.6 -8.8 8 Q -8.8 11.2 -8 11.6 Z' }] },
    { id: 'pins', name: 'Pins', role: 'fixed', fixed: 'steel',
      solids: [
        { type: 'cyl', axis: 'z', x: 97, y: 88.8, from: -12.75, to: 12.75, r: 1.7 },        // trigger pin
        { type: 'cyl', axis: 'z', x: 105, y: 92.6, from: -12.75, to: 12.75, r: 1.4 },       // locking block pin
      ] },
    { id: 'bore', name: 'Bore', role: 'fixed', fixed: 'bore',
      solids: [
        { type: 'cyl', axis: 'x', from: 177.6, to: 178.1, y: 111.5, r: 4.4 },
        { type: 'cyl', axis: 'x', from: 170, to: 175.4, y: 102.3, r: 2.2, seg: 20 },        // recoil spring guide
      ] },
  ],
  details(ctx) {
    ctx.strokeStyle = ctx.fillStyle = '#000';
    ctx.globalAlpha = 0.85;
    stipple(ctx, [[2, 17], [45, 13], [60, 55], [22, 73]], 1.5, 0.34);    // fine grip texture
    ctx.globalAlpha = 1;
  },
};

/* ==========================================================================
   2 · AR-15 RIFLE (16" carbine, free-float M-LOK, 1-6x optic)
   x = 0 at the butt pad, the bore runs along y = 200.
   ========================================================================== */
const HG = { y: 197.5, apothem: 19.5 };     // handguard centre line and half-width
const mlokCuts = (() => {
  const xs = range(500, 740, 40), cuts = [];
  xs.forEach(x => {
    cuts.push(...bothSides({ type: 'box', x: [x, x + 32], y: [HG.y - 3.6, HG.y + 3.6], z: [14, 27], bevel: 0 }));   // left + right
    [0, 45, -45, 135, -135].forEach(a => cuts.push({                                                                // bottom + 4 diagonals
      type: 'box', x: [x, x + 32], y: [HG.y - 27, HG.y - 14], z: [-3.6, 3.6], bevel: 0, rx: [a, HG.y, 0] }));
  });
  return cuts;
})();
// side window of the stock, used as a see-through hole
const STOCK_WINDOW = 'M 28 146 Q 28 138.5 33.5 141 L 118 177 Q 126 181 118 181 L 34 181 Q 28 181 28 175 Z';

const AR15 = {
  id: 'ar15', label: 'AR-15 rifle', tag: 'AR-15 · 5.56',
  engrave: { part: 'lower', area: [405, 128, 455, 156], mark: [405, 128, 455, 156] },
  parts: [
    { id: 'upper', name: 'Upper receiver', role: 'main', camo: true, color: 'tungsten',
      solids: [
        { type: 'extrude', depth: 28, bevel: 1.2,
          d: 'M 296 178 L 482 178 L 482 217.5 L 300 217.5 Q 296 217.5 296 213 Z',
          // flat sides below the bore, round above it
          clip: { type: 'xext', from: 290, to: 484, bevel: 0, d: 'M -14 176 L 14 176 L 14 202 Q 14 214 5.5 216.4 L 5.5 218 L -5.5 218 L -5.5 216.4 Q -14 214 -14 202 Z' } },
        picatinny(298, 482, 217),
        { type: 'lathe', y: 206, z: -15, pts: [[302, 0], [302, 6.2], [334, 6.2], [338, 4.8], [338, 0]] },   // forward assist housing
        { type: 'extrude', depth: 5, bevel: 0.8, z: -14.5, d: 'M 336 206 L 352 206 L 352 216 Q 344 216 336 210 Z' }, // brass deflector
      ] },
    { id: 'fassist', name: 'Forward assist', role: 'accent', color: 'graphite',
      solids: [{ type: 'lathe', y: 206, z: -15, pts: [[294, 0], [294, 5], [295, 5.6], [302.5, 5.6], [302.5, 0]] }] },
    { id: 'dustcover', name: 'Dust cover', role: 'accent', color: 'graphite',
      solids: [{ type: 'box', x: [352, 420], y: [188, 203], z: [-15.2, -13.4], bevel: 0.6 }] },
    { id: 'charging', name: 'Charging handle', role: 'accent', color: 'graphite',
      solids: [
        { type: 'box', x: [276, 300], y: [213, 221], z: [-17, 17], bevel: 1.6 },
        { type: 'box', x: [278, 294], y: [215, 220], z: [15, 22], bevel: 1.2 },          // latch
      ] },
    { id: 'lower', name: 'Lower receiver', role: 'body', camo: true, color: 'tungsten',
      solids: [
        { type: 'extrude', depth: 25, bevel: 1.3,
          d: 'M 285 178 L 484 178 Q 490 178 490 172 L 490 166 Q 490 158.5 483 158.5 L 463 158.5 L 460.5 118 Q 460 112 454 113 ' +
             'L 404 123 Q 399.5 124 399.5 128 L 399.5 149 L 336 149 L 322 146 Q 303 147 295 158 Q 288 166 285 178 Z' },
        { type: 'cyl', axis: 'x', from: 283.5, to: 297, y: 200, r: 19.6, seg: 48 },             // ring that holds the buffer tube
        // flared magazine well
        { type: 'extrude', depth: 30, bevel: 2.2, d: 'M 399.5 160 L 399.5 128 Q 399.5 124 404 123 L 454 113 Q 460 112 460.5 118 L 463 160 Z' },
        // trigger guard (narrower than the receiver)
        { type: 'extrude', depth: 12, bevel: 1.8, round: 0.7,
          d: 'M 334 150 L 334 137 Q 334 129.5 341.5 129 L 401 126 L 401 131.5 L 345 134.5 Q 341.5 134.7 341.5 138.5 L 341.5 150 Z' },
      ] },
    { id: 'grip', name: 'Pistol grip', role: 'body', color: 'armor',
      solids: [{ type: 'extrude', depth: 31, bevel: 7, round: 0.75,
        d: 'M 304 153 L 337 153 Q 341.5 152.5 340.5 146.5 L 337.5 132 L 313 67 Q 310.8 61 305 63.2 L 276.5 75 Q 271 77.5 273.5 83.5 L 296 146 Q 298.5 153 304 153 Z' }] },
    { id: 'trigger', name: 'Trigger', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 6, bevel: 1, round: 0.5, d: 'M 362 149 Q 368.5 142 365 135.6 L 362.6 136 Q 364.5 142 359.5 149 Z' }] },
    { id: 'magrelease', name: 'Mag release', role: 'accent', color: 'graphite',
      solids: [{ type: 'cyl', axis: 'z', x: 410, y: 160, from: -17, to: -12, r: 5 }] },
    { id: 'boltcatch', name: 'Bolt catch', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 2.2, bevel: 0.5, z: 13.6, d: 'M 438 160 L 452 160 L 456 176 L 446 176 Q 440 170 438 160 Z' }] },
    { id: 'safety', name: 'Safety selector', role: 'accent', color: 'graphite',
      solids: [
        { type: 'cyl', axis: 'z', x: 330, y: 165, from: 12, to: 15, r: 6.5 },
        { type: 'extrude', depth: 2.6, bevel: 0.6, z: 15.6, d: 'M 328 162 L 350 163.5 Q 353 165 350 166.5 L 328 168 Z' },
      ] },
    { id: 'buffer', name: 'Buffer tube', role: 'metal', color: 'graphite',
      solids: [
        { type: 'lathe', y: 200, pts: [[150, 0], [150, 15], [270, 15], [270, 0]] },
        { type: 'cyl', axis: 'x', from: 270, to: 281.5, y: 200, r: 18.2, seg: 12 },             // castle nut
        { type: 'lathe', y: 200, pts: [[281.5, 0], [281.5, 20.4], [283.5, 20.4], [283.5, 0]] },  // end plate
      ] },
    { id: 'stock', name: 'Stock', role: 'body', camo: true, color: 'armor',
      solids: [
        // collapsible stock: a sleeve around the buffer tube with a triangular strut below
        { type: 'extrude', depth: 40, bevel: 5, round: 0.5,
          d: 'M 8 222 L 150 219 Q 168 218.5 172 212 L 174 190 Q 174 183 167 181 L 150 177 L 60 132 Q 30 118 12 118 L 8 118 Z',
          holes: [STOCK_WINDOW] },
        { type: 'extrude', depth: 16, bevel: 1.6, d: 'M 150 181 L 172 186 L 172 178 Q 172 174 168 173 L 154 170 Q 150 169.5 150 173 Z' },   // adjustment latch
      ] },
    { id: 'buttpad', name: 'Butt pad', role: 'fixed', fixed: 'rubber',
      solids: [{ type: 'extrude', depth: 42, bevel: 3, round: 0.4, d: 'M -2 119 L 9.5 118 L 9.5 222.5 L -2 221.5 Q -5 221 -5 217 L -5 124 Q -5 119.5 -2 119 Z' }] },
    { id: 'handguard', name: 'Handguard', role: 'main', camo: true, color: 'tungsten',
      solids: [
        { type: 'xext', from: 484, to: 776, bevel: 1, d: octagon(HG.apothem, HG.y), holes: [octagon(HG.apothem - 3, HG.y)], cut: mlokCuts },
        picatinny(486, 776, 217),
      ] },
    { id: 'barrel', name: 'Barrel', role: 'metal', color: 'nitride',
      solids: [
        { type: 'lathe', y: 200, pts: [[480, 0], [480, 9.6], [640, 9.6], [640, 12.4], [668, 12.4], [668, 9.6], [782, 9.6], [786, 8.4], [846, 8.4], [846, 0]] },   // with gas block
        { type: 'cyl', axis: 'x', from: 482, to: 642, y: 210.4, r: 2.4, seg: 16 },               // gas tube
      ] },
    { id: 'muzzle', name: 'Muzzle device', role: 'accent', color: 'nitride',
      solids: [{ type: 'lathe', y: 200, pts: [[843, 6.6], [843, 9], [846, 10.8], [849, 11.6], [884, 11.6], [886, 10.6], [886, 6.6], [843, 6.6]],
        // A2 "birdcage": slots on top and sides, closed underneath
        cut: [0, 60, -60, 120, -120].map(a => ({ type: 'box', x: [855, 879], y: [205, 215], z: [-1.6, 1.6], bevel: 0, rx: [a, 200, 0] })) }] },
    { id: 'mag', name: 'Magazine', role: 'accent', color: 'armor',
      solids: [
        { type: 'extrude', depth: 23, bevel: 2.4,
          d: 'M 405 132 L 453 132 Q 461 76 477.5 36 L 480 28 Q 480.5 24.5 476.5 24 L 434 20.5 Q 429.5 20.3 429.5 24.5 L 429 31 Q 414 76 405 132 Z' },
        { type: 'extrude', depth: 26.5, bevel: 1.6, d: 'M 427.2 27 L 427.6 19.5 Q 428 16.5 431.5 16.7 L 479.6 20.6 Q 483 21 482.8 24.3 L 482.2 31.5 Z' },   // floor plate
      ] },
    { id: 'optic', name: 'Optic', role: 'accent', color: 'armor',
      solids: [
        // 1-6x scope body: eyepiece, power ring, tube, objective bell
        { type: 'lathe', y: 250, seg: 64, pts: [[318, 0], [318, 18.5], [320, 20.6], [338, 20.6], [338, 22], [350, 22], [350, 20.6], [353, 20.6], [366, 15.2],
          [548, 15.2], [560, 19.6], [585, 19.6], [588, 18.4], [588, 0]] },
        { type: 'box', x: [430, 468], y: [235, 265], z: [-17.5, 17.5], bevel: 4 },              // turret housing
        { type: 'cyl', axis: 'y', x: 449, z: 0, from: 264, to: 279, r: 12, seg: 32 },          // elevation turret
        { type: 'cyl', axis: 'z', x: 449, y: 250, from: -30, to: -16, r: 12, seg: 32 },        // windage turret
        { type: 'cyl', axis: 'z', x: 449, y: 250, from: 16, to: 27, r: 10, seg: 32 },          // illumination dial
        // cantilever mount: base on the rail and two rings
        { type: 'box', x: [380, 520], y: [225, 233], z: [-11, 11], bevel: 1.4 },
        { type: 'box', x: [390, 410], y: [231, 240], z: [-8.5, 8.5], bevel: 1 },
        { type: 'box', x: [490, 510], y: [231, 240], z: [-8.5, 8.5], bevel: 1 },
        { type: 'lathe', y: 250, pts: [[390, 0], [390, 18.6], [410, 18.6], [410, 0]] },
        { type: 'lathe', y: 250, pts: [[490, 0], [490, 18.6], [510, 18.6], [510, 0]] },
      ] },
    { id: 'sights', name: 'Backup sight', role: 'accent', color: 'armor',
      solids: [{ type: 'box', x: [744, 768], y: [225, 233.5], z: [-9, 9], bevel: 1.6 }] },
    { id: 'lens', name: 'Lens', role: 'fixed', fixed: 'lens',
      solids: [
        { type: 'lathe', y: 250, pts: [[317.4, 0], [317.4, 16.8], [318.2, 16.8], [318.2, 0]] },
        { type: 'lathe', y: 250, pts: [[587.8, 0], [587.8, 17.2], [588.6, 17.2], [588.6, 0]] },
      ] },
    { id: 'bore', name: 'Bore', role: 'fixed', fixed: 'bore',
      solids: [{ type: 'cyl', axis: 'x', from: 845.8, to: 846.4, y: 200, r: 3 }] },
    { id: 'pins', name: 'Pins', role: 'fixed', fixed: 'steel',
      solids: [
        { type: 'cyl', axis: 'z', x: 480, y: 168, from: -13.4, to: 13.4, r: 3.2 },             // pivot pin
        { type: 'cyl', axis: 'z', x: 302, y: 170, from: -13.4, to: 13.4, r: 3.2 },             // takedown pin
        { type: 'cyl', axis: 'z', x: 360, y: 158, from: -13.2, to: 13.2, r: 2.2 },
        { type: 'cyl', axis: 'z', x: 386, y: 158, from: -13.2, to: 13.2, r: 2.2 },
      ] },
  ],
  details(ctx) {
    ctx.strokeStyle = ctx.fillStyle = '#000';
    ctx.globalAlpha = 0.8;
    stipple(ctx, [[300, 142], [333, 140], [313, 74], [282, 85]], 1.1, 0.42, 9);   // fine grip texture
    ctx.globalAlpha = 1;
    for (let k = 0; k < 7; k++) {                                                   // magazine ribs
      const t = k / 6, xa = 409 + t * 21, xb = 451 + t * 25, y = 108 - t * 72;
      ctx.beginPath(); ctx.moveTo(xa, y); ctx.lineTo(xb, y + 1); ctx.lineWidth = 2.2; ctx.stroke();
    }
    ctx.lineWidth = 0.6;                                                            // knurled turret caps
    for (let x = 438; x < 461; x += 1.6) { ctx.beginPath(); ctx.moveTo(x, 266); ctx.lineTo(x, 278); ctx.stroke(); }
  },
};

/* ==========================================================================
   3 · 1911 (5" government, .45 ACP)
   x = 0 at the back of the slide, y = 0 at the bottom of the magazine.
   This model also draws the blueprint in the "From bench to pickup" scroll
   section (js/build-story.js), which uses the extrude, box, cyl and lathe
   outlines of each part. Part ids are shared with that file.
   ========================================================================== */
const GRIP_PANEL = 'M -15.4 12 Q -15.9 9.5 -13 9.5 L 28.5 9.5 Q 31 9.5 31.8 12 L 53.8 72 Q 54.8 75.2 52.6 77.6 L 45 87 Q 44 88 42.5 88 L 13 88 Q 10 88 9.3 85 Z';

const M1911 = {
  id: '1911', label: '1911 .45', tag: '1911 · .45 ACP',
  engrave: { part: 'slide', area: [36, 113, 142, 129], mark: [36, 114, 108, 128] },
  parts: [
    { id: 'slide', name: 'Slide', role: 'main', camo: true, color: 'graphite',
      solids: [
        { type: 'extrude', depth: 23.4, bevel: 0.8,
          // the front steps down: that lower section holds the recoil spring
          d: 'M 0 111 L 166.5 111 L 166.5 100.5 Q 166.5 99 168 99 L 187 99 Q 190 99 190 102 L 190 131 Q 190 135 186 135 L 4 135 Q 0 135 0 131 Z',
          // flat sides, rounded top, rounded underside at the front
          clip: { type: 'xext', from: -3, to: 194, bevel: 0,
            d: 'M -5.5 98.6 L 5.5 98.6 Q 11.7 98.6 11.7 105.5 L 11.7 125.5 Q 11.7 135.5 3.5 135.5 L -3.5 135.5 Q -11.7 135.5 -11.7 125.5 L -11.7 105.5 Q -11.7 98.6 -5.5 98.6 Z' },
          cut: [
            { type: 'box', x: [63, 96], y: [120.5, 140], z: [-16, -3], bevel: 0 },           // lowered ejection port
            { type: 'cyl', axis: 'x', from: 184, to: 194, y: 123, r: 9.8, seg: 40 },         // barrel bushing seat
            { type: 'cyl', axis: 'x', from: 185, to: 194, y: 105.6, r: 4.9, seg: 28 },       // recoil spring plug seat
            ...serrations(6, 30, 2.6, 1.2, 112.6, 130.5, 11.7, 0.8),
            ...serrations(146, 162, 2.6, 1.2, 112.6, 130.5, 11.7, 0.8),
          ] },
      ] },
    { id: 'barrel', name: 'Barrel', role: 'metal', color: 'stainless',
      solids: [
        { type: 'lathe', y: 123, pts: [[64, 0], [64, 7.3], [191, 7.3], [191.6, 6.8], [191.6, 0]] },
        { type: 'box', x: [63.5, 95.5], y: [117, 133.4], z: [-8, 8], bevel: 0.8 },           // chamber hood
      ] },
    { id: 'bushing', name: 'Barrel bushing', role: 'accent', color: 'stainless',
      solids: [
        { type: 'lathe', y: 123, pts: [[185.5, 7.4], [185.5, 9.6], [190.2, 9.6], [190.9, 9], [190.9, 7.4], [185.5, 7.4]] },
        { type: 'lathe', y: 105.6, pts: [[185, 0], [185, 4.7], [190.2, 4.7], [190.8, 4.2], [190.8, 0]] },   // recoil spring plug
      ] },
    { id: 'frame', name: 'Frame', role: 'body', camo: true, color: 'tungsten',
      solids: [
        { type: 'extrude', depth: 24.4, bevel: 1,
          d: 'M -3 111 L 166 111 L 166 101 Q 166 98 163 98 L 92.5 98 L 88.5 93.5 L 68 93.5 Q 63.5 93.5 63.3 89 L 63 74 L 57 66 Q 54 66 52.5 61 ' +
             'L 34 9 Q 33 6 29.5 6 L -13 6 L 5.2 62 L 12 90 Q 13 100 4 103.5 L -1 104.5 Q -3.5 105.5 -3 111 Z' },
        // trigger guard: a narrower, rounded bar
        { type: 'extrude', depth: 15, bevel: 1.8, round: 0.7,
          d: 'M 86 98 L 99 98 Q 93 98 92.5 92 L 92 80 Q 91.5 66 80 66 L 60 66 L 52 62 L 60 76 L 63 74 Q 63 70 66 70 L 78 70 Q 88.5 70 88.5 80 L 88.5 90 Q 88.5 93.5 86 96 Z' },
        { type: 'cyl', axis: 'x', from: 34, to: 58, y: 107, z: 12.8, r: 1.8, seg: 16 },      // plunger tube
      ] },
    { id: 'grips', name: 'Grips', role: 'grips', color: 'walnut',
      solids: bothSides({ type: 'extrude', depth: 4.2, bevel: 1.6, z: 14.2, d: GRIP_PANEL }) },
    { id: 'mainspring', name: 'Mainspring housing', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 21.6, bevel: 1.6, round: 0.4, d: 'M -23 9 Q -23.6 6 -20.5 6 L -13 6 L 5.2 62 L -4.8 62 Z' }] },
    { id: 'gripsafety', name: 'Grip safety', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 20.5, bevel: 2.4, round: 0.6,
        d: 'M -4.8 62 L 5.2 62 L 12 90 Q 13 100 4 103.5 L -1 104.5 Q -11 107.5 -19.5 108 Q -22.5 107.5 -21.5 104.8 Q -12 100.5 -3 97.5 Q 4.5 94 3 86 Z' }] },
    { id: 'hammer', name: 'Hammer', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 7, bevel: 1,
        d: 'M 0 108 L 0 124 Q -0.5 128 -4.5 128 L -11 127.4 Q -17 126.4 -17 120.5 Q -17 115 -11.5 113.5 L -6 111.5 Q -4.5 110.5 -4.5 108 Z',
        holes: ['M -6.1 120.5 Q -6.1 123.9 -9.5 123.9 Q -12.9 123.9 -12.9 120.5 Q -12.9 117.1 -9.5 117.1 Q -6.1 117.1 -6.1 120.5 Z'] }] },   // ring hammer
    { id: 'thumbsafety', name: 'Thumb safety', role: 'accent', color: 'graphite',
      solids: [
        { type: 'extrude', depth: 2.4, bevel: 0.6, z: 13.4, d: 'M 2 100 Q -1 103 2 106.5 L 6 109.5 L 30 109.5 Q 34 109.3 34 106.6 L 33 105 L 14 104.5 Q 11 100 6 99 Q 3.5 98.8 2 100 Z' },
        { type: 'box', x: [16, 33], y: [106.4, 109.5], z: [13.6, 18], bevel: 1 },            // thumb shelf
      ] },
    { id: 'slidestop', name: 'Slide stop', role: 'accent', color: 'graphite',
      solids: [
        { type: 'extrude', depth: 2.2, bevel: 0.6, z: 13.3, d: 'M 59 104.6 L 84 104.2 Q 85 100 88.5 100 Q 92.5 100 92.5 104.5 Q 92.5 109.6 87 109.8 L 62 109.8 Q 58.5 109.8 59 104.6 Z' },
        { type: 'box', x: [59.5, 68], y: [105.2, 109.6], z: [13.6, 16.2], bevel: 0.8 },      // thumb pad
      ] },
    { id: 'magrelease', name: 'Mag release', role: 'accent', color: 'graphite',
      solids: [{ type: 'cyl', axis: 'z', x: 57.5, y: 80, from: 11.6, to: 14.8, r: 3.8 }] },
    { id: 'trigger', name: 'Trigger', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 7, bevel: 0.8, d: 'M 67 94 L 74.5 94 Q 76.5 84 74 75.5 L 68.5 75.5 Q 66.5 84 67 94 Z',
        cut: [80, 84.5, 89].map(y => ({ type: 'cyl', axis: 'z', x: 71, y, from: -10, to: 10, r: 1.4, seg: 16 })) }] },    // three-hole shoe
    { id: 'sights', name: 'Sights', role: 'accent', color: 'armor',
      solids: [
        { type: 'extrude', depth: 16, bevel: 0.6, d: 'M 6 134.6 L 24 134.6 L 24 136.2 L 12 140.4 L 6 140.4 Z',
          cut: [{ type: 'box', x: [4, 15], y: [137.6, 142], z: [-1.6, 1.6], bevel: 0 }] },   // low-profile rear sight with its notch
        { type: 'extrude', depth: 3.2, bevel: 0.5, d: 'M 176 134.6 L 186 134.6 L 186 136 L 180.5 139.6 L 179 139.6 Z' },   // front ramp
      ] },
    { id: 'magbase', name: 'Magazine base', role: 'accent', color: 'stainless',
      solids: [{ type: 'extrude', depth: 14.5, bevel: 1, d: 'M -11.5 6.4 L 29 6.4 L 29.6 3 Q 30 0 27 0 L -9.5 0 Q -12.5 0 -12 3 Z' }] },
    { id: 'screws', name: 'Grip screws', role: 'fixed', fixed: 'steel',
      solids: [
        ...bothSides({ type: 'cyl', axis: 'z', x: 29.5, y: 74, from: 16.4, to: 17.5, r: 3 }),
        ...bothSides({ type: 'cyl', axis: 'z', x: 12.5, y: 24, from: 16.4, to: 17.5, r: 3 }),
      ] },
    { id: 'bore', name: 'Bore', role: 'fixed', fixed: 'bore',
      solids: [{ type: 'cyl', axis: 'x', from: 191.4, to: 192, y: 123, r: 5.7 }] },
  ],
  details(ctx) {
    ctx.strokeStyle = ctx.fillStyle = '#000';
    checker(ctx, [[-11, 14], [28.5, 14], [50, 73], [42, 84.5], [13, 84.5]], 1.9, 0.5, 0.7);     // checkered grip panels
  },
};

export const MODELS = [PISTOL, AR15, M1911];
