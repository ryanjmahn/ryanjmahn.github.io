// dithered pixel scenes. each <canvas data-scene> renders at 1/3 resolution through a 4x4 bayer
// threshold, so smooth gradients become dot texture. data-anim canvases drift; the rest draw once.
var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function ramp(stops, k) { k = Math.max(0, Math.min(1, k)) * (stops.length - 1); var i = Math.min(stops.length - 2, Math.floor(k)); return lerp(stops[i], stops[i + 1], k - i); }
// snap a channel to 9 levels, nudged by the bayer threshold so gradients turn into dither; pure white stays clean
function dither(c, b) { if (c > 247) return 255; var q = Math.round((c + (b / 16 - .47) * 32) / 32) * 32; return q < 0 ? 0 : q > 255 ? 255 : q; }
function hash(x, y) { var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }
function noise(x, y) {
  var xi = Math.floor(x), yi = Math.floor(y), s = x - xi, t = y - yi;
  s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t);
  var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * s + (c - a) * t + (a - b - c + d) * s * t;
}

// seoul at dusk: warm sky, namsan and n seoul tower, the city, and the han river (hangang) below
var SKY = [[58, 92, 190], [96, 140, 230], [170, 190, 250], [255, 196, 200], [255, 222, 182]];
var CLOUD = [255, 216, 214], SUN = [255, 238, 196], FAR = [168, 160, 214];
var HILL = [70, 92, 130], HILL2 = [56, 76, 112], TOWER = [236, 236, 246], TOWER2 = [196, 198, 220], WIN = [255, 216, 150];
var APT = [132, 124, 186], BLD = [92, 94, 156], BLD2 = [112, 106, 172], ROAD = [70, 70, 110], RIVER = [30, 44, 110], DECK = [44, 44, 80];
// diagram palette
var BG1 = [255, 255, 255], BG2 = [255, 255, 255], INK = [34, 36, 58], BLUE = [47, 91, 234], BLUE2 = [160, 180, 245];
var RED = [242, 84, 27], GREEN = [40, 180, 120], ORANGE = [255, 150, 60], LAV = [176, 176, 240], DEEP = [74, 84, 196];
var SKIN1 = [244, 214, 190], SKIN2 = [228, 190, 160], BROWN0 = [60, 36, 30], BROWN1 = [110, 64, 46], BROWN2 = [176, 116, 84];

// a dermoscopy-style lesion: brown base, pigment network, dark globules, a blue-white veil. dark = darker skin
function lesion(dx, dy, dark) {
  var a = Math.atan2(dy, dx), r = Math.hypot(dx, dy), R = .19 * (1 + .4 * (noise(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5) - .5));
  if (r > R) return null;
  var c = dark ? lerp([70, 42, 32], [104, 68, 50], r / R) : lerp(BROWN1, BROWN2, r / R);
  var w = noise(dx * 14 + 8, dy * 14 + 2) * 3; // warp so the pigment network reads as a mesh, not a grid
  if (Math.abs(Math.sin(dx * 55 + w)) < .2 || Math.abs(Math.sin(dy * 55 - w)) < .2) c = lerp(c, BROWN0, .55);
  if (noise(dx * 30 + 3, dy * 30 + 7) > .72) c = BROWN0;
  if (r < R * .5 && noise(dx * 9 + 1, dy * 9 + 4) > .6) c = [130, 140, 180];
  return c;
}
// squared distance from (px, py) to segment ab
function seg(px, py, ax, ay, bx, by) {
  var dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  var ex = px - ax - dx * t, ey = py - ay - dy * t; return ex * ex + ey * ey;
}
var AA = [[255, 196, 120], [150, 190, 250], [130, 210, 170], [230, 160, 220]]; // residue classes
var LEAF = [.36, .46, .56, .66, .76, .86], ANC = .17, ERR = [3, 8, 11];
// tree: leaf pairs join at x .24, then .17, root at .1, which feeds the reconstructed ancestor row
var TREE = (function () {
  var t = [], m = [];
  for (var k = 0; k < 3; k++) { var a = LEAF[2 * k], b = LEAF[2 * k + 1]; t.push([.24, a, .32, a], [.24, b, .32, b], [.24, a, .24, b]); m.push((a + b) / 2); }
  var n = (m[0] + m[1]) / 2;
  t.push([.17, m[0], .24, m[0]], [.17, m[1], .24, m[1]], [.17, m[0], .17, m[1]], [.1, n, .17, n], [.1, m[2], .24, m[2]], [.1, ANC, .1, m[2]], [.1, ANC, .32, ANC]);
  return t;
})();
function conformer(u, v, cx, cy, open) {
  var dx = u - cx, dy = v - cy, a = Math.atan2(dy, dx), r = Math.hypot(dx, dy), R = .12 * (1 + .2 * (noise(Math.cos(a) * 1.5 + 2, Math.sin(a) * 1.5 + 9) - .5));
  var px = cx + .085, py = cy - .03;
  if (r > R || Math.hypot(u - px, v - py) < .065 * open) return null;
  return hash(Math.floor(u * 90), Math.floor(v * 90)) > .85 ? DEEP : lerp(LAV, DEEP, r / R);
}
// loop progress 0..1 over the first dur seconds of each period; t < 0 means a still frame, shown finished
function prog(t, period, dur) { return t < 0 ? 1 : Math.min(1, (t % period) / dur); }
function rainbow(h) { h *= 2 * Math.PI; return [150 + 105 * Math.cos(h), 150 + 105 * Math.cos(h - 2.1), 150 + 105 * Math.cos(h - 4.2)]; }

// quadratic bezier point, and squared distance from (u, v) to the curve over t in [t0, t1]
function bez(p, t) { var m = 1 - t; return [m * m * p[0] + 2 * m * t * p[2] + t * t * p[4], m * m * p[1] + 2 * m * t * p[3] + t * t * p[5]]; }
function bezDist(u, v, p, t0, t1) {
  var best = 9;
  for (var i = 0; i <= 40; i++) { var q = bez(p, t0 + (t1 - t0) * i / 40), d = (u - q[0]) * (u - q[0]) + (v - q[1]) * (v - q[1]); if (d < best) best = d; }
  return best;
}
var WL = .675, DECKV = .79; // hangang waterline and the bridge deck
// everything above the water: sky, clouds, bukhansan, namsan with the tower, apartments and towers, the riverside road
function skyline(u, v, ax, t) {
  var cx = ax / 2, x = u - cx, c = ramp(SKY, v / .68), sd = Math.hypot(x - .9, v - .56);
  c = sd < .06 ? SUN : lerp(c, SUN, Math.max(0, .3 - sd));
  var th = .6 + v * .3, n = .6 * noise((u + t * .015) * 2.2, v * 7) + .4 * noise((u + t * .03) * 5, v * 16);
  if (v < .4 && n > th) c = lerp(c, CLOUD, Math.min(1, (n - th) * 8));
  if (v > .56 - .05 * Math.sin(u * 2.1 + 2) - .02 * Math.sin(u * 7.3)) c = FAR; // bukhansan, far behind
  var tx = x + .35, dx = Math.abs(tx), onHill = v > .655 - .215 * Math.exp(-tx * tx / .1) - .008 * Math.sin(u * 13);
  if (onHill) { var hh = hash(Math.floor(u * 90), Math.floor(v * 90)); c = hh > .985 ? WIN : hh > .8 ? HILL2 : HILL; }
  // n seoul tower: antenna, observation pod with a lit window band, tapering shaft, blinking beacon
  if (v > .19 && v < .27 && dx < .005) c = TOWER2;
  if (v > .27 && v < .46 && dx < .011 + (v - .27) * .06 && !onHill) c = TOWER;
  if (v > .3 && v < .345 && dx < .036) c = v > .316 && v < .328 ? WIN : TOWER;
  if (v > .178 && v < .192 && dx < .008 && Math.sin(t * 3) > 0) c = RED;
  // back row: long apartment slabs with even window grids. front row: mixed blocks, taller toward the right
  var low = dx < .2 ? .55 : dx < .4 ? .8 : 1, cell = Math.floor(u / .09), h = (.035 + hash(cell, 1) * .04) * low;
  if (v > .66 - h - .012 && v < .66 && (u / .09) % 1 < .85) {
    c = APT;
    if ((u / .01) % 1 < .5 && (v / .012) % 1 < .5 && hash(Math.floor(u / .01), Math.floor(v / .012)) > .3) c = WIN;
  }
  cell = Math.floor(u / .032);
  h = (.02 + hash(cell, 2) * .045 + (x > .25 && hash(cell, 7) > .45 ? hash(cell, 8) * .1 : 0)) * low;
  if (v > .66 - h && v < .66) {
    c = hash(cell, 3) > .5 ? BLD : BLD2;
    if ((u / .008) % 1 < .5 && (v / .012) % 1 < .5 && hash(Math.floor(u / .008), Math.floor(v / .012) + Math.floor(t * .3 + hash(cell, 9) * 5)) > .6) c = WIN;
  }
  if (v >= .66) c = Math.floor(u * 60) % 4 ? ROAD : WIN; // riverside road lights
  return c;
}

// each scene maps (u, v) to a colour: v runs 0..1 top to bottom, u runs 0..ax (the aspect ratio)
var SCENES = {
  seoul: function (u, v, ax, t) {
    if (v < WL) return skyline(u, v, ax, t);
    // hangang mirrors the skyline, rippling more and darkening with depth
    var dp = v - WL, ru = u + Math.sin(v * 140 - t * 2.4) * .004 * (1 + dp * 10);
    var c = lerp(skyline(ru, WL - .002 - dp * 1.15, ax, t), RIVER, Math.min(.85, .4 + dp * 1.6));
    // a banpo-style bridge: lit deck, piers, and the moonlight rainbow fountain arcing down to the water
    if (v > DECKV && v < DECKV + .012) return Math.floor(u * 40) % 3 ? DECK : WIN;
    if (v >= DECKV + .012 && v < .95 && ((u + .02) % .22) < .014) return DECK;
    if (v > DECKV + .012 && v < DECKV + .09) {
      var k = (u % .028) / .028, fv = DECKV + .012 + k * k * .075;
      if (Math.abs(v - fv) < .007) c = lerp(c, rainbow(u * .8 - t * .25), .85);
    }
    return c;
  },
  // ancestral reconstruction: a tree of living sequences feeding a reconstructed ancestor (top row).
  // three ancestor residues disagree with what the evidence supports; the checker flags those columns in red
  protein: function (u, v, ax, t) {
    var sc = prog(t, 7, 4.5) * 14, c = BG1, x0 = .34, cw = (ax - .38) / 14, j = Math.floor((u - x0) / cw), lx = (u - x0) / cw - j;
    for (var i = 0; i < TREE.length; i++) { var q = TREE[i]; if (seg(u, v, q[0], q[1], q[2], q[3]) < .006 * .006) c = INK; }
    if (u > x0 && j < 14) {
      var flag = ERR.indexOf(j) >= 0, bad = flag && j < sc, base = Math.floor(hash(j, 0) * 4);
      LEAF.concat([ANC]).forEach(function (rv, i) {
        if (Math.abs(v - rv) < .038 && lx > .1 && lx < .9) {
          var cls = rv === ANC ? (flag ? (base + 2) % 4 : base) : hash(j, i + 1) > .82 ? (base + 1) % 4 : base;
          c = AA[cls];
          if (rv === ANC && bad) c = RED;
        }
      });
      // red box around each flagged column
      var top = ANC - .055, bot = LEAF[5] + .055;
      if (sc < 14 && j === Math.floor(sc) && v > top && v < bot) c = lerp(c, [94, 200, 255], .45); // the scan line
      if (bad && v > top && v < bot && (lx < .1 || lx > .9 || Math.abs(v - top) < .008 || Math.abs(v - bot) < .008)) c = RED;
    }
    return c;
  },
  // rows: light and dark skin. columns: full resolution, then averaged down to a coarse 28x28-style grid,
  // where the network, globules and veil wash out, and the lesion nearly vanishes on darker skin
  derma: function (u, v, ax, t) {
    var pw = (ax - .14) / 2, col = u < .05 + pw ? 0 : u > .09 + pw ? 1 : -1, dark = v > .5, top = dark ? .53 : .05;
    if (col < 0 || v < .05 || v > .95 || (v > .47 && v < .53)) {
      if (col < 0 && Math.abs(v - .5) < (.095 + pw - u) * .9 && u > .05 + pw) return INK; // arrow
      return BG1;
    }
    var px = col ? .09 + pw : .05, cx = px + pw / 2, cy = top + .21, sk = dark ? [132, 90, 66] : SKIN1;
    var L = function (x, y) { return lesion(x - cx, y - cy, dark) || sk; };
    if (!col) return L(u, v);
    var e = t < 0 ? 1 : .5 - .5 * Math.cos(t * 1.1), g = pw / (10 + 22 * (1 - e)), gx = px + (Math.floor((u - px) / g) + .5) * g, gy = top + (Math.floor((v - top) / g) + .5) * g, m = [0, 0, 0];
    for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) { var k = L(gx + a * g / 3, gy + b * g / 3); m[0] += k[0] / 9; m[1] += k[1] / 9; m[2] += k[2] / 9; }
    return m;
  },
  // top: a ladder of conformers where the cryptic pocket opens step by step and the ligand fits in.
  // bottom: MCC for the simplest tool (0.95) against the cryptic-pocket specialist (0.12)
  pocket: function (u, v, ax, t) {
    var c = BG1;
    if (Math.abs(v - .28) < .005 && u > .12 && u < ax - .12 && Math.floor(u * 50) % 2 === 0) c = INK;
    for (var i = 0; i < 4; i++) {
      var op = t < 0 ? i / 3 : Math.max(0, Math.min(1, i / 3 + .12 * Math.sin(t * 1.6 - i))), cx = ax * (.14 + .24 * i), k = conformer(u, v, cx, .28, op);
      if (k) c = k;
      if (i >= 2) [[0, 0], [.03, .022], [.018, -.03]].forEach(function (p) { if (Math.hypot(u - cx - .09 - p[0], v - .25 - p[1]) < .019 * (i - 1) / 2 + .006) c = ORANGE; });
    }
    [[.66, .95, GREEN], [.84, .12, RED]].forEach(function (b) {
      if (Math.abs(v - b[0]) < .045 && u > .1 && u < ax - .1) c = u < .1 + b[1] * prog(t, 8, 1.6) * (ax - .2) ? b[2] : [236, 238, 246];
    });
    return c;
  },
  // a robot arm reaching for a cup. the world model predicts the gripper's path (cyan dots); the real
  // path (dark) drifts off it, and the verifier flags the drift (red ring) and stops the motion there
  openwm: function (u, v, ax, t) {
    var c = BG1, sx = ax * .2, el = [ax * .34, .36], wr = [ax * .52, .46];
    if (Math.abs(v - .83) < .007 && u > .06 && u < ax - .06) c = [200, 204, 222];
    if (Math.abs(u - sx) < .07 && v > .75 && v < .83) c = INK;
    var cup = Math.abs(u - ax * .82) < .045 && v > .71 && v < .83;
    if (cup) c = ORANGE;
    var plan = [wr[0], wr[1], ax * .72, .3, ax * .82, .66], real = [wr[0], wr[1], ax * .7, .44, ax * .92, .62];
    var p = prog(t, 6, 3.5), march = t < 0 ? 0 : t * 3;
    if (bezDist(u, v, plan, 0, 1) < .016 * .016 && ((Math.floor((u + v) * 22 - march) % 2) + 2) % 2 === 0) c = [94, 200, 255];
    if (p > 0 && bezDist(u, v, real, 0, .7 * p) < .008 * .008) c = INK;
    var f = bez(real, .7 * p), dr = Math.hypot(u - f[0], v - f[1]);
    if (dr < .02) c = INK;
    if (p >= 1 && Math.abs(dr - .045 - (t < 0 ? 0 : .008 * Math.sin(t * 6))) < .011) c = RED;
    [[sx, .75, el[0], el[1], .032], [el[0], el[1], wr[0], wr[1], .026], [wr[0], wr[1], wr[0] + .05, wr[1] - .03, .012], [wr[0], wr[1], wr[0] + .05, wr[1] + .03, .012]]
      .forEach(function (q) { if (seg(u, v, q[0], q[1], q[2], q[3]) < q[4] * q[4]) c = INK; });
    if (Math.hypot(u - el[0], v - el[1]) < .03 || Math.hypot(u - sx, v - .75) < .035) c = [94, 200, 255];
    return c;
  },
  // a paper under a magnifier: claims that hold up are marked green, ones that do not are red
  probix: function (u, v, ax, t) {
    var c = BG1, x0 = ax * .16, x1 = ax * .64;
    if (u > x0 && u < x1 && v > .07 && v < .93) {
      c = Math.min(u - x0, x1 - u, v - .07, .93 - v) < .015 ? [200, 204, 222] : BG1;
      if (Math.abs(v - .15) < .018 && u > x0 + .05 && u < x0 + .05 + (x1 - x0) * .6) c = INK;
      for (var r = 0; r < 10; r++) {
        var lv = .26 + r * .066, len = .55 + hash(r, 5) * .35, bad = r === 3 || r === 7, ok = r === 1 || r === 5 || r === 9;
        if (Math.abs(v - lv) < .028 && (bad || ok) && u > x0 + .03 && u < x1 - .03) c = bad ? [255, 214, 200] : [205, 240, 220];
        if (Math.abs(v - lv) < .01 && u > x0 + .05 && u < x0 + .05 + (x1 - x0 - .1) * len) c = bad ? RED : ok ? GREEN : [190, 194, 214];
      }
    }
    var mx = ax * .68, my = t < 0 ? .46 : .3 + .44 * (.5 - .5 * Math.cos(t * .7)), d = Math.hypot(u - mx, v - my);
    var row = Math.max(0, Math.min(9, Math.round((my - .26) / .066))), st = row === 3 || row === 7 ? RED : row % 4 === 1 ? GREEN : [190, 194, 214];
    if (d < .15) { c = lerp(c, BG1, .6); if (Math.abs(v - my) < .022 && Math.abs(u - mx) < .11) c = st; if (Math.abs(v - my + .055) < .014 && Math.abs(u - mx) < .09) c = [190, 194, 214]; }
    if (Math.abs(d - .15) < .016) c = INK;
    if (seg(u, v, mx + .11, my + .11, mx + .26, my + .3) < .028 * .028) c = INK;
    return c;
  },
  // a dotted globe; lit dots stand for chapters spread across many countries
  stemise: function (u, v, ax, t) {
    var cx = ax / 2, cy = .5, R = .42, x = (u - cx) / R, y = (v - cy) / R, r2 = x * x + y * y;
    if (r2 > 1) return BG1;
    var c = lerp([246, 248, 254], [232, 236, 250], Math.sqrt(r2)), g = .058, gx = Math.round(u / g) * g, gy = Math.round(v / g) * g;
    var dxs = (gx - cx) / R, dys = (gy - cy) / R, d2 = dxs * dxs + dys * dys;
    if (Math.hypot(u - gx, v - gy) < .02 && d2 < 1) { // an even dot grid; each dot is land or sea by its spot on the sphere
      var lon = Math.atan2(dxs, Math.sqrt(1 - d2)) * 180 / Math.PI + 40 + Math.max(0, t) * 12, lat = Math.asin(dys) * 180 / Math.PI;
      c = noise(lon / 38 + 3, lat / 30 + 1) > .5 ? (hash(gx * 97, gy * 89) > .82 ? ORANGE : [100, 124, 220]) : [220, 226, 246];
    }
    var hub = [cx + .1, cy - .06];
    [[-.26, -.16], [-.3, .12], [.04, .26], [.26, .2], [-.06, -.3], [.3, -.18]].forEach(function (p, n) {
      var to = [cx + p[0], cy + p[1]], arc = [hub[0], hub[1], (hub[0] + to[0]) / 2, Math.min(hub[1], to[1]) - .14, to[0], to[1]];
      if (bezDist(u, v, arc, 0, 1) < .007 * .007) c = [255, 176, 110];
      if (Math.hypot(u - to[0], v - to[1]) < .022) c = ORANGE;
      if (t >= 0) { var q = bez(arc, (t * .45 + n * .17) % 1); if (Math.hypot(u - q[0], v - q[1]) < .022) c = WIN; }
    });
    if (Math.hypot(u - hub[0], v - hub[1]) < .03) c = RED;
    if (r2 > .94) c = [170, 180, 225];
    return c;
  },
  // a wall of project tiles in many colours, a few highlighted as winners
  hackathon: function (u, v, ax, t) {
    var cols = 14, rows = 10, cw = (ax - .1) / cols, ch = .9 / rows, i = Math.floor((u - .05) / cw), j = Math.floor((v - .05) / ch);
    if (i < 0 || j < 0 || i >= cols || j >= rows) return BG1;
    var lx = (u - .05) / cw - i, ly = (v - .05) / ch - j;
    if (lx < .12 || ly < .12) return BG1;
    var h = hash(i, j), c = AA[Math.floor(h * 4)], tt = t < 0 ? 99 : t % 7;
    if (tt < hash(i + 3, j + 5) * 4) return [238, 241, 250];
    if (h > .93 && tt > 4.5) return lx < .24 || lx > .88 || ly < .24 || ly > .88 ? ORANGE : c;
    return lerp(c, BG1, hash(j, i) * .5);
  }
};
console.assert(dither(0, 0) === 0 && dither(255, 15) === 255 && SCENES.seoul(.1, .1, 2.3, 0)[2] > 150 && SCENES.seoul(.1, .95, 2.3, 0)[2] < 150 && prog(-1, 6, 3) === 1 && prog(1.5, 6, 3) === .5, "dither");

document.querySelectorAll("canvas[data-scene]").forEach(function (cv) {
  var scene = SCENES[cv.dataset.scene], ctx = cv.getContext && cv.getContext("2d");
  if (!scene || !ctx) return;
  var anim = cv.hasAttribute("data-anim") && !calm, banner = cv.classList.contains("banner"), W, H, img, start = 0, raf = 0, last = 0;
  var visible = !(anim && "IntersectionObserver" in window); // animated scenes start once scrolled into view

  function setup() {
    W = Math.max(60, Math.round(cv.clientWidth / (banner ? 3 : 2)));
    H = Math.max(40, Math.round(W * cv.clientHeight / Math.max(1, cv.clientWidth)));
    cv.width = W; cv.height = H; img = ctx.createImageData(W, H);
  }
  function frame(now) {
    if (!start) start = now;
    var t = (now - start) / 1000, ax = W / H, d = img.data, st = anim ? t : -1;
    // on load the animated scene resolves from coarse blocks to full detail
    var e = anim ? Math.min(1, t / 1.4) : 1, bs = Math.max(1, Math.round(12 * Math.pow(1 - e, 2.2)));
    for (var y = 0; y < H; y += bs)
      for (var x = 0; x < W; x += bs) {
        var c = bs > 1 ? scene(Math.min(W - 1, x + (bs >> 1)) / H, Math.min(H - 1, y + (bs >> 1)) / H, ax, st) : null;
        for (var yy = y; yy < Math.min(H, y + bs); yy++)
          for (var xx = x; xx < Math.min(W, x + bs); xx++) {
            var b = BAYER[(yy & 3) * 4 + (xx & 3)], k = c || scene(xx / H, yy / H, ax, st), i = (yy * W + xx) * 4;
            d[i] = dither(k[0], b); d[i + 1] = dither(k[1], b); d[i + 2] = dither(k[2], b); d[i + 3] = 255;
          }
      }
    ctx.putImageData(img, 0, 0);
  }
  // card diagrams redraw at ~25fps; they are heavier per pixel than the banner and need no more
  function loop(now) { if (banner || now - last > 40) { last = now; frame(now); } raf = visible ? requestAnimationFrame(loop) : 0; }
  function go() { if (!anim) { frame(performance.now()); return; } if (!raf) raf = requestAnimationFrame(loop); }

  setup();
  var lastW = cv.clientWidth;
  if ("ResizeObserver" in window)
    new ResizeObserver(function () { if (cv.clientWidth === lastW) return; lastW = cv.clientWidth; setup(); if (!anim) go(); }).observe(cv);
  if (anim && "IntersectionObserver" in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) go(); }).observe(cv);
  if (visible) go();
});
