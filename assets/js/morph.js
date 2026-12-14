// home banner: ~1,700 glowing particles in 3d that morph between a dna double helix (bio),
// a neural network with signals firing (ai) and a globe of chapters (people). drag or hover to
// tilt it, move near it to push particles away, click to jump to the next form.
(function () {
  var cv = document.querySelector("canvas[data-morph]"), ctx = cv && cv.getContext && cv.getContext("2d");
  if (!ctx) return;
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var N = 1700, HOLD = 5.5, MORPH = 2.2;

  function hash(x, y) { var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }
  function noise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), s = x - xi, t = y - yi;
    s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t);
    var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * s + (c - a) * t + (a - b - c + d) * s * t;
  }

  // each form gives every particle a position, colour, size and a "fire" phase (-1 = never fires)
  function helix() {
    var out = [], strands = Math.floor(N * .62), rungs = 34, per = Math.floor((N - strands) / rungs);
    var BASES = [[64, 230, 160], [255, 160, 70], [255, 96, 150], [170, 150, 255]];
    for (var i = 0; i < N; i++) {
      if (i < strands) {
        var s = i % 2, x = -2.3 + 4.6 * Math.floor(i / 2) / (strands / 2), th = x * 2.3 + s * Math.PI;
        out.push({ p: [x, .46 * Math.sin(th), .46 * Math.cos(th)], c: s ? [110, 200, 255] : [80, 130, 255], r: 1.5, f: -1 });
      } else {
        var j = i - strands, r = j % rungs, k = Math.min(1, Math.floor(j / rungs) / per), rx = -2.3 + 4.6 * (r + .5) / rungs, a = rx * 2.3;
        var b = Math.floor(hash(r, 4) * 4), col = BASES[k < .5 ? b : 3 - b];
        out.push({ p: [rx, .46 * Math.sin(a) * (1 - 2 * k), .46 * Math.cos(a) * (1 - 2 * k)], c: col, r: 1.1, f: -1 });
      }
    }
    return out;
  }
  function network() {
    var L = [5, 8, 8, 4], X = [-1.9, -.63, .63, 1.9], nodes = [], out = [];
    L.forEach(function (n, li) { for (var j = 0; j < n; j++) nodes.push({ l: li, p: [X[li], (j - (n - 1) / 2) * (1.4 / Math.max(4, n - 1)), (hash(li, j) - .5) * .7] }); });
    var by = function (l) { return nodes.filter(function (q) { return q.l === l; }); };
    for (var i = 0; i < N; i++) {
      var h = hash(i, 1), h2 = hash(i, 2), h3 = hash(i, 3);
      if (i < N * .28) { // nodes: tight glowing clusters
        var q = nodes[i % nodes.length], g = .07 * Math.sqrt(h);
        out.push({ p: [q.p[0] + g * Math.cos(h2 * 6.28), q.p[1] + g * Math.sin(h2 * 6.28), q.p[2] + (h3 - .5) * .06], c: [255, 214, 150], r: 1.6, f: -1 });
      } else { // edges: particles strung along connections, firing left to right
        var l = Math.floor(h * 3), A = by(l), B = by(l + 1), a = A[Math.floor(h2 * A.length)], b = B[Math.floor(h3 * B.length)], t = hash(i, 5);
        out.push({ p: [a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t, a.p[2] + (b.p[2] - a.p[2]) * t], c: [150, 110, 255], r: .9, f: (l + t) / 3 + hash(i, 6) * .08 });
      }
    }
    return out;
  }
  function globe() {
    var out = [], ga = Math.PI * (3 - Math.sqrt(5));
    for (var i = 0; i < N; i++) {
      var y = 1 - 2 * (i + .5) / N, rr = Math.sqrt(1 - y * y), th = ga * i, x = Math.cos(th) * rr, z = Math.sin(th) * rr;
      var lon = Math.atan2(z, x), lat = Math.asin(y), land = noise(lon * 1.6 + 7, lat * 2.2 + 3) > .52, hub = land && hash(i, 8) > .93;
      out.push({ p: [x * 1.08, y * 1.08, z * 1.08], c: hub ? [255, 150, 60] : land ? [110, 190, 255] : [46, 64, 140], r: hub ? 2.2 : land ? 1.3 : .8, f: -1 });
    }
    return out;
  }
  var FORMS = [helix(), network(), globe()], LABELS = ["01  BIO · DNA", "02  AI · NEURAL NETWORK", "03  PEOPLE · 142 COUNTRIES"];
  console.assert(FORMS.every(function (f) { return f.length === N; }), "morph forms");
  var DELAY = []; for (var i = 0; i < N; i++) DELAY.push(hash(i, 11) * .7); // staggered so the morph ripples instead of snapping

  var W, H, dpr, bg, cur = 0, phaseStart = 0, tiltX = 0, tiltY = 0, mx = -1e4, my = -1e4, raf = 0, visible = true;
  function setup() {
    dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bg = ctx.createRadialGradient(W * .5, H * .55, 0, W * .5, H * .55, Math.max(W, H) * .7);
    bg.addColorStop(0, "rgba(22, 24, 62, .34)"); bg.addColorStop(1, "rgba(6, 7, 20, .34)");
    ctx.fillStyle = "#0a0b1e"; ctx.fillRect(0, 0, W, H);
  }
  // each form moves in its own way: the helix twists about its long axis, the globe spins, the network holds still
  var Q = [0, 0, 0];
  function spun(fi, p, t) {
    var a = calm ? 0 : t * (fi === 0 ? .6 : fi === 2 ? .35 : 0), s = Math.sin(a), c = Math.cos(a);
    if (fi === 0) { Q[0] = p[0]; Q[1] = p[1] * c - p[2] * s; Q[2] = p[1] * s + p[2] * c; }
    else { Q[0] = p[0] * c - p[2] * s; Q[1] = p[1]; Q[2] = p[0] * s + p[2] * c; }
    return Q;
  }
  function ease(k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  function frame(now) {
    var t = now / 1000; if (!phaseStart) phaseStart = t;
    var el = t - phaseStart; if (el > HOLD + MORPH) { cur = (cur + 1) % 3; phaseStart = t; el = 0; }
    var from = FORMS[cur], to = FORMS[(cur + 1) % 3], mt = calm ? 0 : (el - HOLD) / MORPH;
    var ay = (calm ? 0 : .32 * Math.sin(t * .22)) + tiltX, ax = .14 + tiltY; // a gentle sway, never edge-on
    var sy = Math.sin(ay), cy = Math.cos(ay), sx = Math.sin(ax), cx = Math.cos(ax), sc = Math.min(H * .36, W / 5.4), ox = W / 2, oy = H / 2;
    ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = calm ? "#0a0b1e" : bg; ctx.fillRect(0, 0, W, H); // translucent wash leaves short trails
    ctx.globalCompositeOperation = "lighter";
    for (var i = 0; i < N; i++) {
      var a = from[i], b = to[i], k = mt <= 0 ? 0 : ease(Math.max(0, Math.min(1, (mt * 1.7 - DELAY[i])))), m = 1 - k;
      var pa = spun(cur, a.p, t), xa = pa[0], ya = pa[1], za = pa[2], pb = spun((cur + 1) % 3, b.p, t);
      var x = xa * m + pb[0] * k, y = ya * m + pb[1] * k, z = za * m + pb[2] * k;
      if (k > 0 && k < 1) { var sw = Math.sin(k * Math.PI) * .35; x += (hash(i, 12) - .5) * sw; y += (hash(i, 13) - .5) * sw; z += (hash(i, 14) - .5) * sw; } // burst mid-morph
      var x1 = x * cy - z * sy, z1 = x * sy + z * cy, y1 = y * cx - z1 * sx, z2 = y * sx + z1 * cx, pr = 3.2 / (3.2 + z2);
      var px = ox + x1 * sc * pr, py = oy + y1 * sc * pr, dx = px - mx, dy = py - my, d2 = dx * dx + dy * dy;
      if (d2 < 3600) { var push = (1 - Math.sqrt(d2) / 60) * 18 / (Math.sqrt(d2) + 1); px += dx * push; py += dy * push; }
      var c0 = a.c, c1 = b.c, R = c0[0] * m + c1[0] * k, G = c0[1] * m + c1[1] * k, B = c0[2] * m + c1[2] * k;
      var f = m * (a.f < 0 ? 0 : 1) * a.f + k * (b.f < 0 ? 0 : 1) * b.f, fires = (m > .5 ? a.f : b.f) >= 0, glow = 1;
      if (fires && !calm) { var ph = ((t * .55 - f) % 1 + 1) % 1; glow += 2.4 * Math.max(0, 1 - ph * 9); }
      var depth = Math.max(.25, Math.min(1, .75 - z2 * .35)), al = Math.min(1, .55 * depth * glow), rad = (a.r * m + b.r * k) * pr * (glow > 1.5 ? 1.5 : 1);
      ctx.fillStyle = "rgba(" + (R | 0) + "," + (G | 0) + "," + (B | 0) + "," + al.toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(px, py, rad, 0, 6.283); ctx.fill();
    }
    // hud label for the form being shown, fading through the morph
    var la = calm ? 1 : mt > 0 ? Math.max(0, 1 - mt * 2.5) : Math.min(1, el / .6);
    ctx.globalCompositeOperation = "source-over"; ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = "rgba(200, 210, 255," + (.75 * la).toFixed(3) + ")"; ctx.fillText(LABELS[cur], 16, H - 16);
  }
  function loop(now) { frame(now); raf = visible && !calm ? requestAnimationFrame(loop) : 0; }
  function go() { if (!raf) raf = requestAnimationFrame(loop); }

  cv.addEventListener("pointermove", function (e) {
    var r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top;
    tiltX = (mx / W - .5) * .9; tiltY = (my / H - .5) * .5;
  });
  cv.addEventListener("pointerleave", function () { mx = my = -1e4; tiltX = tiltY = 0; });
  cv.addEventListener("click", function () { if (calm) { cur = (cur + 1) % 3; go(); return; } phaseStart = performance.now() / 1000 - HOLD; });
  setup();
  if ("ResizeObserver" in window) new ResizeObserver(function () { setup(); go(); }).observe(cv);
  if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) go(); }).observe(cv);
  go();
})();
