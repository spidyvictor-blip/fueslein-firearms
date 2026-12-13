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
   ========================================================================== */
const PISTOL = {
  id: 'pistol', label: 'Glock-style 9mm', tag: 'GLOCK-STYLE · 9MM',
  engrave: { part: 'slide', area: [44, 94.5, 143, 113], mark: [44, 95.5, 95, 112.5] },
  parts: [
    { id: 'slide', name: 'Slide', role: 'main', camo: true, color: 'graphite',
      solids: [
        { type: 'extrude', depth: 25.4, bevel: 1.2,
          d: 'M 2 92 L 184 92 L 184 112 Q 184 116 180.5 117.4 L 171 121 L 6 121 Q 2 121 2 117 Z',
          // chamfered top: the slide is flat-sided with angled top edges
          clip: { type: 'xext', from: -2, to: 190, bevel: 0, d: 'M -12.7 90 L 12.7 90 L 12.7 114.5 L 8.4 121.6 L -8.4 121.6 L -12.7 114.5 Z' },
          cut: [
            { type: 'box', x: [97, 128.5], y: [108.5, 126], z: [-16, 3.5], bevel: 0 },      // ejection port (right side + top)
            { type: 'cyl', axis: 'x', from: 178, to: 190, y: 97.6, r: 4.3, seg: 24 },       // recoil spring opening
            ...serrations(13, 40, 3.1, 1.5, 93.2, 113.6, 12.7, 0.9),                        // rear serrations
            ...serrations(146, 165, 3.1, 1.5, 93.2, 113.6, 12.7, 0.9),                      // front serrations
          ] },
        { type: 'box', x: [119, 138], y: [107.6, 111.4], z: [-13.5, -12.2], bevel: 0.4 },   // extractor
      ] },
    { id: 'barrel', name: 'Barrel', role: 'metal', color: 'nitride',
      solids: [
        { type: 'lathe', y: 106.5, pts: [[96, 0], [96, 5.6], [186.1, 5.6], [186.4, 5.2], [186.4, 0]] },
        { type: 'box', x: [97.6, 128], y: [102, 120.7], z: [-11.6, 11.6], bevel: 0.8 },    // chamber hood, seen through the port
      ] },
    { id: 'frame', name: 'Frame', role: 'body', camo: true, color: 'graphite',
      solids: [
        { type: 'extrude', depth: 22, bevel: 1.6,
          d: 'M 5 92 L 176 92 L 176 83 Q 176 79 172 79 L 124 79 Q 120 79 119.5 75 L 118.5 60 Q 118 52 110 52 L 72 52 ' +
             'Q 66 52 64.5 57 L 51 13 Q 49.5 8 44 8 L 1 8 Q -5 8 -4 14 L 12.5 76 Q 14 83 9 86 L 1 88.5 Q -2.5 89.5 -1 91 Q 0 92 5 92 Z',
          holes: ['M 74 59 L 108 59 Q 113 59 113.4 64 L 113.8 72 Q 114 76 110 76 L 78 76 Q 72.5 76 71 70.5 L 70.6 64 Q 70.8 59 74 59 Z'],
          cut: [{ type: 'box', x: [149.5, 155], y: [77, 82.6], z: [-14, 14], bevel: 0 }] }, // accessory rail cross slot
        // the grip is fatter and rounder than the dust cover and trigger guard
        { type: 'extrude', depth: 29.6, bevel: 4.4,
          d: 'M -4 14 Q -5 8 1 8 L 44 8 Q 49.5 8 51 13 L 64.5 57 Q 65 63 62 70 L 58 84 L 15 86 Q 14 83 12.5 76 Z' },
      ] },
    { id: 'trigger', name: 'Trigger', role: 'accent', color: 'graphite',
      solids: [
        { type: 'extrude', depth: 6, bevel: 0.6, d: 'M 88.5 77 Q 93.5 70 92.5 62.5 Q 92 59.5 89.5 59.8 L 88.2 60 Q 89.2 67 86 77 Z' },
        { type: 'extrude', depth: 1.6, bevel: 0.3, d: 'M 89.4 75.5 Q 94.2 70 93.3 63.5 L 92.3 63.5 Q 93.2 70 88.4 75.5 Z' },   // trigger safety blade
      ] },
    { id: 'slidestop', name: 'Slide stop', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 1.6, bevel: 0.5, z: 11.6, d: 'M 99 88.2 L 113 88.2 Q 117.5 88.2 117.5 91 L 117.5 91.8 L 99 91.8 Z' }] },
    { id: 'takedown', name: 'Takedown lever', role: 'accent', color: 'graphite',
      solids: [
        { type: 'box', x: [126, 133.5], y: [86.2, 90], z: [10.4, 12.3], bevel: 0.5 },
        { type: 'box', x: [126, 133.5], y: [86.2, 90], z: [-12.3, -10.4], bevel: 0.5 },
      ] },
    { id: 'magrelease', name: 'Mag release', role: 'accent', color: 'graphite',
      solids: [{ type: 'box', x: [59, 67.5], y: [62.5, 71.5], z: [12.6, 15.8], bevel: 1.2 }] },
    { id: 'sights', name: 'Sights', role: 'accent', color: 'armor',
      solids: [
        { type: 'box', x: [8, 20], y: [120.4, 124.2], z: [-7.8, 7.8], bevel: 0.6 },
        { type: 'box', x: [8, 20], y: [123.5, 127.8], z: [2.4, 7.8], bevel: 0.6 },
        { type: 'box', x: [8, 20], y: [123.5, 127.8], z: [-7.8, -2.4], bevel: 0.6 },
        { type: 'box', x: [173.5, 177.5], y: [120.4, 127.2], z: [-1.8, 1.8], bevel: 0.5 },
      ] },
    { id: 'baseplate', name: 'Mag baseplate', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 27, bevel: 1.2, d: 'M -5 8.4 L 45 8.4 Q 48.5 8.4 47.5 5.5 L 46 2 Q 45 0 42 0 L -4 0 Q -7.5 0 -7.3 3.5 Z' }] },
    { id: 'bore', name: 'Bore', role: 'fixed', fixed: 'bore',
      solids: [
        { type: 'cyl', axis: 'x', from: 186.2, to: 186.7, y: 106.5, r: 3.1 },
        { type: 'cyl', axis: 'x', from: 177, to: 183.2, y: 97.6, r: 3.4, seg: 20 },          // recoil spring guide
      ] },
  ],
  details(ctx) {
    ctx.strokeStyle = ctx.fillStyle = '#000';
    ctx.globalAlpha = 0.85;
    stipple(ctx, [[2, 10], [48, 10], [61, 54], [14, 76]], 0.55, 0.55);   // grip texture
    ctx.globalAlpha = 1;
    ctx.fillRect(-7, 4.5, 54, 0.8);                                       // baseplate seam
  },
};

/* ==========================================================================
   2 · AR-15 RIFLE (16" carbine, free-float M-LOK, 1-6x optic)
   ========================================================================== */
const HG = { y: 193, apothem: 24 };     // handguard centre line and half-width
const mlokCuts = (() => {
  const xs = range(500, 740, 40), cuts = [];
  xs.forEach(x => {
    cuts.push({ type: 'box', x: [x, x + 32], y: [HG.y - 3.6, HG.y + 3.6], z: [17, 32], bevel: 0 });          // left side
    cuts.push({ type: 'box', x: [x, x + 32], y: [HG.y - 3.6, HG.y + 3.6], z: [-32, -17], bevel: 0 });        // right side
    [0, 45, -45, 135, -135].forEach(a => cuts.push({                                                         // bottom + 4 diagonals
      type: 'box', x: [x, x + 32], y: [HG.y - 32, HG.y - 17], z: [-3.6, 3.6], bevel: 0, rx: [a, HG.y, 0] }));
  });
  return cuts;
})();

const AR15 = {
  id: 'ar15', label: 'AR-15 rifle', tag: 'AR-15 · 5.56',
  engrave: { part: 'lower', area: [402, 121, 454, 156], mark: [402, 121, 454, 156] },
  parts: [
    { id: 'upper', name: 'Upper receiver', role: 'main', camo: true, color: 'graphite',
      solids: [
        { type: 'extrude', depth: 28, bevel: 1.2,
          d: 'M 292 178 L 482 178 L 482 217.5 L 297 217.5 Q 292 217.5 291 212 L 288.5 196 Q 288 189 291 185 Z',
          clip: { type: 'xext', from: 285, to: 484, bevel: 0, d: 'M -14 176 L 14 176 L 14 206 Q 14 214.5 9.5 217.6 L -9.5 217.6 Q -14 214.5 -14 206 Z' } },
        picatinny(296, 482, 217),
        { type: 'lathe', y: 206, z: -15, pts: [[302, 0], [302, 6.2], [334, 6.2], [338, 4.8], [338, 0]] },   // forward assist housing
        { type: 'extrude', depth: 5, bevel: 0.8, z: -14.5, d: 'M 336 206 L 352 206 L 352 216 Q 344 216 336 210 Z' }, // brass deflector
      ] },
    { id: 'fassist', name: 'Forward assist', role: 'accent', color: 'graphite',
      solids: [{ type: 'lathe', y: 206, z: -15, pts: [[294, 0], [294, 5], [295, 5.6], [302.5, 5.6], [302.5, 0]] }] },
    { id: 'dustcover', name: 'Dust cover', role: 'accent', color: 'graphite',
      solids: [{ type: 'box', x: [352, 420], y: [190, 207], z: [-15.2, -13.4], bevel: 0.6 }] },
    { id: 'charging', name: 'Charging handle', role: 'accent', color: 'graphite',
      solids: [
        { type: 'box', x: [276, 296], y: [212, 220], z: [-17, 17], bevel: 1.6 },
        { type: 'box', x: [278, 294], y: [214, 219], z: [15, 22], bevel: 1.2 },          // latch
      ] },
    { id: 'lower', name: 'Lower receiver', role: 'body', camo: true, color: 'graphite',
      solids: [
        { type: 'extrude', depth: 25, bevel: 1.3,
          d: 'M 292 178 L 484 178 Q 490 178 490 172 L 490 166 Q 490 158.5 483 158.5 L 459 158.5 L 457 120 Q 456.5 113.5 450 113.5 ' +
             'L 405 113.5 Q 398.5 113.5 398.5 120 L 398.5 149 L 342 149 L 318 147 Q 300 149 294 160 Q 290 167 291 172 Z' },
        // flared magazine well
        { type: 'extrude', depth: 30, bevel: 2.6, d: 'M 398.5 160 L 398.5 120 Q 398.5 113.5 405 113.5 L 450 113.5 Q 456.5 113.5 457 120 L 459 160 Z' },
        // trigger guard (narrower than the receiver)
        { type: 'extrude', depth: 12, bevel: 2, d: 'M 333.5 149 L 333.5 136 Q 333.5 128 341 128 L 400 128 L 400 134.5 L 346 134.5 Q 342 134.5 342 138.5 L 342 149 Z' },
      ] },
    { id: 'grip', name: 'Pistol grip', role: 'body', color: 'armor',
      solids: [{ type: 'extrude', depth: 30, bevel: 5,
        d: 'M 304 148 L 338 148 Q 342.5 147 341.5 141.5 L 333 108 Q 338.5 103 333 98.5 L 323 67 Q 320 56 309 56.5 L 292 58.5 Q 282 60 284.5 71 L 298 137 Q 300 146.5 304 148 Z' }] },
    { id: 'trigger', name: 'Trigger', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 6, bevel: 0.6, d: 'M 362 149 Q 368.5 142 365 134.8 L 362.6 135.2 Q 364.5 142 359.5 149 Z' }] },
    { id: 'magrelease', name: 'Mag release', role: 'accent', color: 'graphite',
      solids: [{ type: 'cyl', axis: 'z', x: 404, y: 158, from: -17, to: -12, r: 5 }] },
    { id: 'boltcatch', name: 'Bolt catch', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 2.2, bevel: 0.5, z: 13.6, d: 'M 438 160 L 452 160 L 456 176 L 446 176 Q 440 170 438 160 Z' }] },
    { id: 'safety', name: 'Safety selector', role: 'accent', color: 'graphite',
      solids: [
        { type: 'cyl', axis: 'z', x: 330, y: 165, from: 12, to: 15, r: 6.5 },
        { type: 'extrude', depth: 2.6, bevel: 0.6, z: 15.6, d: 'M 328 162 L 350 163.5 Q 353 165 350 166.5 L 328 168 Z' },
      ] },
    { id: 'buffer', name: 'Buffer tube', role: 'metal', color: 'graphite',
      solids: [
        { type: 'lathe', y: 200, pts: [[148, 0], [148, 13], [150, 15], [284, 15], [284, 0]] },
        { type: 'cyl', axis: 'x', from: 279, to: 288, y: 200, r: 18.2, seg: 12 },               // castle nut
        { type: 'lathe', y: 200, pts: [[288, 0], [288, 19], [291.5, 19], [291.5, 0]] },          // end plate
      ] },
    { id: 'stock', name: 'Stock', role: 'body', camo: true, color: 'armor',
      solids: [{ type: 'extrude', depth: 38, bevel: 6.5,
        d: 'M 0 222 L 12 224.5 L 172 214 Q 191 212.5 196 204 L 200 190 Q 201 182 193 180 L 162 176 L 74 150 Q 42 141 22 135.5 L 6 132 Q 0 131 0 138 Z',
        cut: [
          { type: 'extrude', depth: 8, bevel: 0, z: 20.8, d: 'M 40 153 L 134 175 Q 140 176.5 140 182 L 140 200 Q 140 205 134 205.5 L 42 211 Q 36 211.4 36 206 L 36 158 Q 36 152 40 153 Z' },
          { type: 'extrude', depth: 8, bevel: 0, z: -20.8, d: 'M 40 153 L 134 175 Q 140 176.5 140 182 L 140 200 Q 140 205 134 205.5 L 42 211 Q 36 211.4 36 206 L 36 158 Q 36 152 40 153 Z' },
          { type: 'extrude', depth: 60, bevel: 0, d: 'M 20 162 Q 24 162 24 166 L 24 192 Q 24 196 20 196 Q 16 196 16 192 L 16 166 Q 16 162 20 162 Z' },   // sling slot
        ] }] },
    { id: 'buttpad', name: 'Butt pad', role: 'fixed', fixed: 'rubber',
      solids: [{ type: 'extrude', depth: 40, bevel: 3, d: 'M -9 134.5 L 1 132 L 1 223 L -9 222.5 Q -12 222 -12 218 L -12 139 Q -12 135 -9 134.5 Z' }] },
    { id: 'handguard', name: 'Handguard', role: 'main', camo: true, color: 'graphite',
      solids: [
        { type: 'xext', from: 484, to: 776, bevel: 1, d: octagon(HG.apothem, HG.y), holes: [octagon(HG.apothem - 3, HG.y)], cut: mlokCuts },
        picatinny(486, 776, 217),
      ] },
    { id: 'barrel', name: 'Barrel', role: 'metal', color: 'nitride',
      solids: [{ type: 'lathe', y: 200, pts: [[480, 0], [480, 9.6], [782, 9.6], [786, 8.4], [846, 8.4], [846, 0]] }] },
    { id: 'muzzle', name: 'Muzzle device', role: 'accent', color: 'nitride',
      solids: [{ type: 'lathe', y: 200, pts: [[843, 6.6], [843, 9], [846, 10.8], [849, 11.6], [884, 11.6], [886, 10.6], [886, 6.6], [843, 6.6]],
        // A2 "birdcage": slots on top and sides, closed underneath
        cut: [0, 60, -60, 120, -120].map(a => ({ type: 'box', x: [855, 879], y: [205, 215], z: [-1.6, 1.6], bevel: 0, rx: [a, 200, 0] })) }] },
    { id: 'mag', name: 'Magazine', role: 'accent', color: 'armor',
      solids: [{ type: 'extrude', depth: 23, bevel: 2.4,
        d: 'M 405 118 L 451 118 Q 462 72 477.5 34 L 480 25 Q 480.5 21 476 20.5 L 434 17 Q 429.5 16.8 429.5 21 L 429 28 Q 414 72 405 118 Z' }] },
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
        { type: 'cyl', axis: 'z', x: 480, y: 168, from: -13.4, to: 13.4, r: 3.2 },
        { type: 'cyl', axis: 'z', x: 300, y: 172, from: -13.4, to: 13.4, r: 3.2 },
        { type: 'cyl', axis: 'z', x: 360, y: 158, from: -13.2, to: 13.2, r: 2.2 },
        { type: 'cyl', axis: 'z', x: 386, y: 158, from: -13.2, to: 13.2, r: 2.2 },
      ] },
  ],
  details(ctx) {
    ctx.strokeStyle = ctx.fillStyle = '#000';
    ctx.globalAlpha = 0.8;
    stipple(ctx, [[300, 140], [336, 140], [319, 64], [289, 66]], 0.5, 0.75, 9);   // grip texture
    ctx.globalAlpha = 1;
    for (let k = 0; k < 7; k++) {                                                   // magazine ribs
      const t = k / 6, xa = 408 + t * 22, xb = 449 + t * 26, y = 112 - t * 80;
      ctx.beginPath(); ctx.moveTo(xa, y); ctx.lineTo(xb, y + 1); ctx.lineWidth = 2.2; ctx.stroke();
    }
    ctx.lineWidth = 0.6;                                                            // knurled turret caps
    for (let x = 438; x < 461; x += 1.6) { ctx.beginPath(); ctx.moveTo(x, 266); ctx.lineTo(x, 278); ctx.stroke(); }
  },
};

/* ==========================================================================
   3 · 1911 (5" government, .45 ACP)
   ========================================================================== */
const M1911 = {
  id: '1911', label: '1911 .45', tag: '1911 · .45 ACP',
  engrave: { part: 'slide', area: [40, 102, 172, 120.5], mark: [40, 103, 110, 120] },
  parts: [
    { id: 'slide', name: 'Slide', role: 'main', camo: true, color: 'graphite',
      solids: [
        { type: 'extrude', depth: 23, bevel: 1.2,
          d: 'M 4 100 L 216 100 L 216 124 Q 216 127.5 212.5 127.8 L 8 128 Q 4 128 4 124 Z',
          // flat sides, rounded top
          clip: { type: 'xext', from: 0, to: 220, bevel: 0, d: 'M -11.5 98 L 11.5 98 L 11.5 120.5 Q 11.5 128.4 4.5 128.8 L -4.5 128.8 Q -11.5 128.4 -11.5 120.5 Z' },
          cut: [
            { type: 'box', x: [112, 150], y: [112.5, 126.5], z: [-15, -4.5], bevel: 0 },   // lowered + flared ejection port
            ...serrations(12, 35, 2.6, 1.2, 101.6, 121.5, 11.5, 0.8),
            ...serrations(182, 201, 2.6, 1.2, 101.6, 121.5, 11.5, 0.8),
          ] },
      ] },
    { id: 'barrel', name: 'Barrel', role: 'metal', color: 'stainless',
      solids: [
        { type: 'lathe', y: 112, pts: [[100, 0], [100, 5.8], [219.2, 5.8], [219.2, 0]] },
        { type: 'box', x: [112.5, 149.5], y: [104, 125.4], z: [-9.6, 9.6], bevel: 0.8 },     // chamber hood
      ] },
    { id: 'bushing', name: 'Barrel bushing', role: 'accent', color: 'stainless',
      solids: [{ type: 'lathe', y: 112, pts: [[213.6, 5.9], [213.6, 9.2], [217.6, 9.2], [218.4, 8.6], [218.4, 5.9], [213.6, 5.9]] }] },
    { id: 'frame', name: 'Frame', role: 'body', camo: true, color: 'graphite',
      solids: [
        { type: 'extrude', depth: 24, bevel: 1.2,
          d: 'M 16 100 L 204 100 L 204 92 Q 204 88 200 88 L 130 88 Q 125 88 124.5 84 L 123.5 64 Q 123 56 115 56 L 84 56 ' +
             'Q 77 56 75 62 L 57 11 Q 55.5 6 50 6 L 11 6 L 24 68 L 20.5 86 Q 19.5 92 16 94 Z',
          holes: ['M 83 62.5 L 113.5 62.5 Q 118 62.5 118 67 L 118.2 78 Q 118.2 82.5 114 82.5 L 87 82.5 Q 81.5 82.5 80.6 77 L 80.2 67 Q 80.2 62.5 83 62.5 Z'] },
      ] },
    { id: 'grips', name: 'Grips', role: 'grips', color: 'walnut',
      solids: [
        { type: 'extrude', depth: 3.6, bevel: 1.2, z: 13.4, d: 'M 23 79 L 68 72.5 Q 70.5 72 70 69 L 55.5 16 Q 54.5 12.5 50.5 12.5 L 15 13.5 Q 11.5 14 12.4 18 L 19.5 76 Q 20 79.4 23 79 Z' },
        { type: 'extrude', depth: 3.6, bevel: 1.2, z: -13.4, d: 'M 23 79 L 68 72.5 Q 70.5 72 70 69 L 55.5 16 Q 54.5 12.5 50.5 12.5 L 15 13.5 Q 11.5 14 12.4 18 L 19.5 76 Q 20 79.4 23 79 Z' },
      ] },
    { id: 'mainspring', name: 'Mainspring housing', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 22.4, bevel: 1, d: 'M 0.5 6 L 11 6 L 24 68 L 15.5 70 Q 13.5 70.2 13 67.5 Z' }] },
    { id: 'gripsafety', name: 'Grip safety', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 21, bevel: 1.4,
        d: 'M 22 100 L 6 100 Q -9 99.5 -11.5 95 Q -12 91.5 -7.5 91.5 L 3 91.5 Q 10 91 13 84 L 15.5 70 L 24 68 L 21 86 Q 20 94 22 100 Z' }] },
    { id: 'hammer', name: 'Hammer', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 7, bevel: 0.8,
        d: 'M 5 101 L 12 102 L 11.5 112 Q 11 121 6.5 125.5 Q 4 127.5 1 126 L -5.5 122 Q -8.5 119.5 -6.5 116.5 L 0 112 Z',
        cut: [{ type: 'extrude', depth: 10, bevel: 0, d: 'M 2.2 117 Q 5.5 117 5.5 120 Q 5.5 123 2.2 123 Q -1 123 -1 120 Q -1 117 2.2 117 Z' }] }] },   // commander-style hole
    { id: 'thumbsafety', name: 'Thumb safety', role: 'accent', color: 'graphite',
      solids: [
        { type: 'extrude', depth: 2.2, bevel: 0.6, z: 13.4, d: 'M 14 100.6 L 38 100.6 Q 44 101 44 104.5 L 43 106.2 L 18 106.2 Q 14 106 14 103 Z' },
        { type: 'cyl', axis: 'z', x: 20, y: 103, from: 11.8, to: 14.6, r: 4.2 },
      ] },
    { id: 'slidestop', name: 'Slide stop', role: 'accent', color: 'graphite',
      solids: [
        { type: 'extrude', depth: 2.2, bevel: 0.6, z: 13.2, d: 'M 98 92 L 126 92 Q 132 92 132 96.5 L 132 99.6 L 104 99.6 Q 98 99 98 95 Z' },
        { type: 'cyl', axis: 'z', x: 126, y: 95, from: 11.8, to: 14.6, r: 3.8 },
      ] },
    { id: 'magrelease', name: 'Mag release', role: 'accent', color: 'graphite',
      solids: [{ type: 'cyl', axis: 'z', x: 77, y: 75, from: 11.6, to: 14.6, r: 4.4 }] },
    { id: 'trigger', name: 'Trigger', role: 'accent', color: 'graphite',
      solids: [{ type: 'extrude', depth: 7, bevel: 0.7, d: 'M 99.5 82.6 L 106 82.6 Q 108.5 74 106 66.5 L 101 66.5 Q 98.5 74 99.5 82.6 Z',
        cut: [{ type: 'box', x: [101.5, 104], y: [69, 80], z: [-10, 10], bevel: 0 }] }] },    // skeletonised shoe
    { id: 'sights', name: 'Sights', role: 'accent', color: 'armor',
      solids: [
        { type: 'box', x: [10, 21], y: [127.6, 130.5], z: [-8, 8], bevel: 0.6 },
        { type: 'box', x: [10, 21], y: [130, 134.2], z: [2.4, 8], bevel: 0.6 },
        { type: 'box', x: [10, 21], y: [130, 134.2], z: [-8, -2.4], bevel: 0.6 },
        { type: 'box', x: [204, 208.5], y: [127.6, 133.6], z: [-1.6, 1.6], bevel: 0.5 },
      ] },
    { id: 'screws', name: 'Grip screws', role: 'fixed', fixed: 'steel',
      solids: [
        { type: 'cyl', axis: 'z', x: 30, y: 66, from: 16.2, to: 17.4, r: 3 },
        { type: 'cyl', axis: 'z', x: 32, y: 22, from: 16.2, to: 17.4, r: 3 },
        { type: 'cyl', axis: 'z', x: 30, y: 66, from: -17.4, to: -16.2, r: 3 },
        { type: 'cyl', axis: 'z', x: 32, y: 22, from: -17.4, to: -16.2, r: 3 },
      ] },
    { id: 'bore', name: 'Bore', role: 'fixed', fixed: 'bore',
      solids: [{ type: 'cyl', axis: 'x', from: 218.8, to: 219.6, y: 112, r: 3.4 }] },
  ],
  details(ctx) {
    ctx.strokeStyle = ctx.fillStyle = '#000';
    checker(ctx, [[57, 12], [74, 60], [70, 61], [53, 12]], 2.2, 0.6);                     // front strap
    checker(ctx, [[24, 74], [64, 68.5], [52, 18], [17, 19]], 2.4, 0.55, 0.7);              // grip panels
  },
};

export const MODELS = [PISTOL, AR15, M1911];
