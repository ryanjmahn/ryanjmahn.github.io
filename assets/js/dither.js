// card figures drawn in ascii, like the helix on the home page. each scene(u, v, ax, t) returns a colour on a
// white ground; every 5px character cell samples it, and the further from white, the denser the glyph.
// data-anim canvases move; the rest draw once.
var RAMP = " .,:;+*?%S#@", GLITCH = "@#$%&*+=?!;:~^/<>[]{}|";
var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function ramp(stops, k) { k = Math.max(0, Math.min(1, k)) * (stops.length - 1); var i = Math.min(stops.length - 2, Math.floor(k)); return lerp(stops[i], stops[i + 1], k - i); }
// how much ink a colour carries (0 = white ground) and what colour its glyph is drawn in:
// on the dark page near-grey ink turns light grey and real colours are lifted; on the light page both are darkened
function glyph(k) {
  var hi = Math.max(k[0], k[1], k[2]), lo = Math.min(k[0], k[1], k[2]), ink = 1 - lo / 255;
  if (ink < .04) return null;
  var light = document.documentElement.dataset.theme === "light";
  if (hi - lo < 46) { var g = Math.round((k[0] * .3 + k[1] * .59 + k[2] * .11) * .45); if (!light) g = 255 - g; return [ink, "rgb(" + g + "," + g + "," + g + ")"]; }
  var f = light ? Math.min(1, 170 / hi) : Math.max(1, 235 / hi), c = lerp([k[0] * f, k[1] * f, k[2] * f], BG1, light ? 0 : .3); // lift, then a little white so deep blues still read on black
  return [ink, "rgb(" + Math.min(255, Math.round(c[0])) + "," + Math.min(255, Math.round(c[1])) + "," + Math.min(255, Math.round(c[2])) + ")"];
}
function hash(x, y) { var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }
function noise(x, y) {
  var xi = Math.floor(x), yi = Math.floor(y), s = x - xi, t = y - yi;
  s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t);
  var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * s + (c - a) * t + (a - b - c + d) * s * t;
}

// diagram palette
var BG1 = [255, 255, 255], INK = [34, 36, 58];
// logo pixels for the logo scenes, loaded only on pages that draw one
var LOGO_N = 128, LOGOS = {}, SCENE_LOGOS = { stemise: ["stemise.png"], hackathon: ["dsh.png", "univabio.svg"] };
function loadLogo(f, done) {
  if (LOGOS[f]) return done();
  var im = new Image();
  im.onload = function () { var c = document.createElement("canvas"); c.width = c.height = LOGO_N; var x = c.getContext("2d"); x.drawImage(im, 0, 0, LOGO_N, LOGO_N); LOGOS[f] = x.getImageData(0, 0, LOGO_N, LOGO_N).data; done(); };
  im.src = "/assets/img/logos/" + f;
}
// a logo turning gently on its vertical axis with a passing sheen; null where the logo is blank
function spinLogo(f, u, v, cx, size, t, phase, noSheen) {
  var px = LOGOS[f]; if (!px) return null;
  var a = t < 0 ? 0 : .55 * Math.sin(t * .8 + phase), k = Math.cos(a), x = (u - cx) / (size * k) + .5, y = (v - .5) / size + .5;
  if (x < 0 || x >= 1 || y < 0 || y >= 1) return null;
  var i = (Math.floor(y * LOGO_N) * LOGO_N + Math.floor(x * LOGO_N)) * 4, c = [px[i], px[i + 1], px[i + 2]];
  if (px[i + 3] < 80 || c[0] + c[1] + c[2] > 735) return null;
  c = lerp(c, INK, (1 - k) * 1.4); // turned away from the viewer reads darker
  if (!noSheen && Math.abs(x + y * .4 - .7 + a * 1.2) < .05) c = lerp(c, BG1, .45);
  return c;
}
var RED = [242, 84, 27], GREEN = [40, 180, 120], ORANGE = [255, 150, 60], LAV = [176, 176, 240], DEEP = [74, 84, 196];
var SKIN1 = [244, 214, 190], BROWN0 = [60, 36, 30], BROWN1 = [110, 64, 46], BROWN2 = [176, 116, 84];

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

// quadratic bezier point, and squared distance from (u, v) to the curve over t in [t0, t1]
function bez(p, t) { var m = 1 - t; return [m * m * p[0] + 2 * m * t * p[2] + t * t * p[4], m * m * p[1] + 2 * m * t * p[3] + t * t * p[5]]; }
function bezDist(u, v, p, t0, t1) {
  var best = 9;
  for (var i = 0; i <= 40; i++) { var q = bez(p, t0 + (t1 - t0) * i / 40), d = (u - q[0]) * (u - q[0]) + (v - q[1]) * (v - q[1]); if (d < best) best = d; }
  return best;
}
// each scene maps (u, v) to a colour: v runs 0..1 top to bottom, u runs 0..ax (the aspect ratio)
var SCENES = {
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
  // wm x bio: a filmstrip of a dividing cell. the first two frames are observed; past the red "now" line
  // the world model rolls the cell forward and its predicted frames are drawn in cyan
  openwm: function (u, v, ax, t) {
    var fw = (ax - .12) / 4, i = Math.floor((u - .06) / fw), base = t < 0 ? .35 : (t * .09) % 1;
    if (Math.abs(u - (.06 + 2 * fw)) < .006 && v > .16 && v < .84 && (v * 30) % 1 < .6) return RED;
    if (i < 0 || i > 3 || v < .24 || v > .76) {
      if (v > .84 && v < .87 && u > .06 + 2 * fw + .02 && u < ax - .1) return [150, 220, 245]; // timeline arrow into the predicted future
      if (u > ax - .12 && u < ax - .06 && Math.abs(v - .855) < (ax - .06 - u) * .7) return [150, 220, 245];
      return BG1;
    }
    var pred = i >= 2, cx = .06 + fw * (i + .5), dx = (u - cx) / 1.15, dy = (v - .5) / 1.15, fx = (u - .06) / fw - i;
    if (fx < .05 || fx > .95) return BG1;
    var c = pred ? [238, 250, 255] : [248, 246, 252];
    var ph = (base + i * .2) % 1, sep = .05 * Math.min(1, Math.max(0, (ph - .2) / .6)), r = .085 - .015 * ph;
    var f = Math.exp(-((dx - sep) * (dx - sep) + dy * dy * 1.3) / (r * r)) + Math.exp(-((dx + sep) * (dx + sep) + dy * dy * 1.3) / (r * r)); // metaball pinches as it divides
    var n1 = Math.hypot(dx - sep * 1.05, dy) < .026, n2 = Math.hypot(dx + sep * 1.05, dy) < .026;
    if (pred) {
      if (Math.abs(f - .5) < .09) c = [40, 170, 230];
      else if (f > .5) c = (n1 || n2) ? [90, 200, 240] : hash(Math.floor(u * 70), Math.floor(v * 70)) > .8 ? [170, 225, 248] : [215, 242, 252];
    } else if (f > .5) {
      c = Math.abs(f - .5) < .09 ? [214, 84, 128] : lerp([255, 214, 222], [255, 186, 200], Math.min(1, f - .5));
      if (n1 || n2) c = [120, 82, 200];
      else if (hash(Math.floor(u * 70), Math.floor(v * 70)) > .9) c = [236, 140, 170];
    }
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
  // the STEMise logo, dithered and turning (the png has ~15% padding, hence the oversize)
  stemise: function (u, v, ax, t) { return spinLogo("stemise.png", u, v, ax / 2, 1.2, t, 0) || BG1; },
  // the two hackathons' logos side by side, turning out of step
  hackathon: function (u, v, ax, t) {
    return spinLogo("dsh.png", u, v, ax * .27, .5, t, 0) || spinLogo("univabio.svg", u, v, ax * .73, .42, t, 1.6, true) /* sheen reads as a stripe on its dark tile */ || BG1;
  }
};
console.assert(glyph(BG1) === null && glyph(INK)[0] > .8 && prog(-1, 6, 3) === 1 && prog(1.5, 6, 3) === .5, "dither");

var CW = 3.5, CH = 5; // a 5px monospace cell, same as the home helix

document.querySelectorAll("canvas[data-scene]").forEach(function (cv) {
  var scene = SCENES[cv.dataset.scene], ctx = cv.getContext && cv.getContext("2d");
  if (!scene || !ctx) return;
  var anim = cv.hasAttribute("data-anim") && !calm, cols, rows, start = 0, raf = 0, last = 0;
  var visible = !(anim && "IntersectionObserver" in window); // animated scenes start once scrolled into view

  function setup() {
    var dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = "5px 'Courier New', Courier, monospace"; ctx.textBaseline = "top";
    cols = Math.max(20, Math.floor(w / CW)); rows = Math.max(12, Math.floor(h / CH));
  }
  function frame(now) {
    if (!start) start = now;
    var t = (now - start) / 1000, ax = cols * CW / (rows * CH), st = anim ? t : -1;
    var glitch = anim ? Math.pow(1 - Math.min(1, t / 1.4), 1.5) : 0; // on load the glyphs glitch, then settle
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (var y = 0; y < rows; y++)
      for (var x = 0; x < cols; x++) {
        var g = glyph(scene((x + .5) / cols * ax, (y + .5) / rows, ax, st));
        if (!g) continue;
        var ch = glitch && Math.random() < glitch ? GLITCH[(Math.random() * GLITCH.length) | 0] : RAMP[Math.max(1, Math.ceil(g[0] * (RAMP.length - 1)))];
        ctx.fillStyle = g[1]; ctx.fillText(ch, x * CW, y * CH);
      }
  }
  function loop(now) { if (now - last > 40) { last = now; frame(now); } raf = visible ? requestAnimationFrame(loop) : 0; } // ~25fps is plenty
  function go() { if (!anim) { frame(performance.now()); return; } if (!raf) raf = requestAnimationFrame(loop); }

  setup();
  (SCENE_LOGOS[cv.dataset.scene] || []).forEach(function (f) { loadLogo(f, function () { if (!anim) go(); }); });
  var lastW = cv.clientWidth;
  if ("ResizeObserver" in window)
    new ResizeObserver(function () { if (cv.clientWidth === lastW) return; lastW = cv.clientWidth; setup(); if (!anim) go(); }).observe(cv);
  if (anim && "IntersectionObserver" in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) go(); }).observe(cv);
  document.addEventListener("themechange", function () { if (!anim) go(); }); // animated ones repaint themselves
  if (visible) go();
});
