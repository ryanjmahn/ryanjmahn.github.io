// home specimen: three bio structures drawn in ascii, turning in 3D among drifting particles.
// click (or enter/space) cycles them; the pointer tilts the view. each one is a cloud of 3D points
// that gets rotated, projected onto the character grid and shaded by depth.
(function () {
  var el = document.querySelector("[data-bio]");
  if (!el) return;
  var title = document.querySelector("[data-bio-title]"), hint = document.querySelector("[data-bio-hint]"), stats = document.querySelector("[data-bio-stats]");
  var RAMP = " .,:;+*?%S#@", GLITCH = "@#$%&*+=?!;:~^/<>[]{}|", CW = 3.5, CH = 5; // 5px monospace cell
  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function P(x, y, z, b) { return [x, y, z, b]; } // a point with brightness b
  // a thick strand: a small ring of points around (y, z) at each sample, so it reads as a tube, not a hairline
  function tube(pts, x, y, z, r, b) { for (var j = 0; j < 8; j++) { var a = j * Math.PI / 4; pts.push(P(x, y + r * Math.cos(a), z + r * Math.sin(a), b)); } }

  // B-DNA along x: two backbones half a turn apart, base-pair rungs between them
  function dna() {
    var pts = [], L = 1.7, R = .42, k = 3.3;
    for (var i = 0; i <= 900; i++) {
      var x = -L + 2 * L * i / 900;
      for (var s = 0; s < 2; s++) { var a = x * k + s * Math.PI; tube(pts, x, R * Math.sin(a), R * Math.cos(a), .07, 1); }
    }
    for (var x = -L + .06; x < L; x += .115)
      for (var j = 1; j < 14; j++) { var a = x * k, f = j / 14 * 2 - 1; pts.push(P(x, f * R * Math.sin(a), f * R * Math.cos(a), .55)); }
    return pts;
  }
  // a cell pinching in two: two membrane spheres pulling apart, a chromosome cluster in each half
  function cell(t) {
    var pts = [], sep = .12 + .5 * (.5 - .5 * Math.cos(t * .7 + 1.9)), r = .7, n = 1400, g = Math.PI * (3 - Math.sqrt(5));
    for (var h = -1; h <= 1; h += 2)
      for (var i = 0; i < n; i++) {
        var y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * g, px = q * Math.cos(a) * r + h * sep, py = y * r, pz = q * Math.sin(a) * r;
        var o = px + h * sep; // distance check against the other sphere, so the neck stays hollow
        if (o * o + py * py + pz * pz < r * r * .98) continue;
        pts.push(P(px, py, pz, .9));
      }
    for (var h = -1; h <= 1; h += 2)
      for (var i = 0; i < 90; i++) {
        var a = i * 2.4, rr = .16 * Math.sqrt(i / 90);
        pts.push(P(h * sep * 1.25 + rr * Math.cos(a) * .6, rr * Math.sin(a) * 1.6, rr * Math.cos(a * 1.7) * .6, .75));
      }
    return pts;
  }
  // a protein α-helix along x: the backbone coil (3.6 residues per turn) with a side chain on each residue
  function protein() {
    var pts = [], L = 1.6, R = .3, turn = 2 * Math.PI / .55;
    for (var i = 0; i <= 1400; i++) { var x = -L + 2 * L * i / 1400, a = x * turn; tube(pts, x, R * Math.sin(a), R * Math.cos(a), .06, 1); }
    var step = .55 / 3.6;
    for (var x = -L; x <= L; x += step) {
      var a = x * turn;
      for (var j = 0; j < 7; j++) { var rr = R + .05 + j * .035; pts.push(P(x + j * .006, rr * Math.sin(a), rr * Math.cos(a), .6)); }
      for (var j = 0; j < 22; j++) { var b = j * 2.4, rr = .07 * Math.sqrt(j / 22), cr = R + .3; pts.push(P(x + rr * Math.cos(b), cr * Math.sin(a) + rr * Math.sin(b), cr * Math.cos(a), .85)); }
    }
    return pts;
  }

  var SPECIMENS = [
    { make: dna, axis: "x", title: "a B-DNA double helix", stats: "~10.5 base pairs per turn · 3.4 nm pitch · 2 nm wide", label: "A turning DNA double helix" },
    { make: cell, axis: "y", live: true, title: "a cell dividing", stats: "mitosis · one cell becomes two, each with a full copy of the genome", label: "A cell pinching in two during mitosis" },
    { make: protein, axis: "x", title: "a protein α-helix", stats: "3.6 residues per turn · 0.54 nm pitch · held by hydrogen bonds", label: "A turning protein alpha helix with its side chains" }
  ];
  var cur = 0, pts = dna(), switched = -9, spin = 0, last = 0, tx = 0, ty = 0, mx = 0, my = 0, cols, rows, buf, motes = [];

  function size() {
    cols = Math.max(40, Math.floor(el.clientWidth / CW));
    rows = Math.max(24, Math.round(cols * CW / CH * .62));
    buf = new Float32Array(cols * rows);
    motes = [];
    for (var i = 0; i < Math.round(cols * rows / 260); i++) motes.push([Math.random(), Math.random(), Math.random() * 6.28, .3 + Math.random() * .5]);
  }
  function draw(t) {
    var sp = SPECIMENS[cur], cx = cols / 2, cy = rows / 2, S = rows * .5, ar = CH / CW;
    if (sp.live) pts = sp.make(t);
    buf.fill(0);
    var a = sp.axis === "x" ? spin : spin * .5, ca = Math.cos(a), sa = Math.sin(a);
    var yw = .5 * tx + (sp.axis === "y" ? 0 : .25), cyw = Math.cos(yw), syw = Math.sin(yw), pt = .3 + .35 * ty, cp = Math.cos(pt), spt = Math.sin(pt);
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i], x = p[0], y = p[1], z = p[2], t1;
      if (sp.axis === "x") { t1 = y * ca - z * sa; z = y * sa + z * ca; y = t1; } else { t1 = x * ca + z * sa; z = -x * sa + z * ca; x = t1; }
      t1 = x * cyw + z * syw; z = -x * syw + z * cyw; x = t1; // pointer yaw
      t1 = y * cp - z * spt; z = y * spt + z * cp; y = t1; // a little from above
      var c = Math.round(cx + x * S * ar), r = Math.round(cy - y * S);
      if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
      var v = p[3] * (.3 + .7 * (z + 1) / 2), k = r * cols + c;
      if (v > buf[k]) buf[k] = v;
    }
    for (var i = 0; i < motes.length; i++) { // drifting particles, twinkling
      var m = motes[i], c = Math.floor(((m[0] + t * .004 * m[3]) % 1) * cols), r = Math.floor(((m[1] + Math.sin(t * .3 + m[2]) * .01 + 1) % 1) * rows), k = r * cols + c;
      if (!buf[k]) buf[k] = .12 + .14 * (Math.sin(t * 1.3 + m[2]) + 1);
    }
    var g = Math.max(0, 1 - (t - switched) / .45), out = "";
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var v = buf[r * cols + c];
        out += v && g && Math.random() < g * .6 ? GLITCH[(Math.random() * GLITCH.length) | 0] : RAMP[Math.min(RAMP.length - 1, Math.ceil(v * (RAMP.length - 1)))];
      }
      out += "\n";
    }
    el.textContent = out;
  }
  var now0 = performance.now();
  function next() {
    cur = (cur + 1) % SPECIMENS.length;
    var sp = SPECIMENS[cur];
    if (!sp.live) pts = sp.make(0);
    switched = (performance.now() - now0) / 1000;
    title.textContent = sp.title; stats.textContent = sp.stats; hint.textContent = (cur + 1) + " / " + SPECIMENS.length + " · click to cycle";
    el.setAttribute("aria-label", sp.label + " drawn in text characters. Press to show the next specimen.");
    if (calm) draw(0);
  }
  function loop(now) {
    var t = (now - now0) / 1000, dt = Math.min(.1, t - last); last = t;
    spin += dt * .55; tx += (mx - tx) * .06; ty += (my - ty) * .06;
    draw(t);
    requestAnimationFrame(loop);
  }
  el.addEventListener("click", next);
  el.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); next(); } });
  addEventListener("pointermove", function (e) { var b = el.getBoundingClientRect(); mx = Math.max(-1, Math.min(1, (e.clientX - b.left) / b.width * 2 - 1)); my = Math.max(-1, Math.min(1, (e.clientY - b.top) / b.height * 2 - 1)); });
  size(); draw(0);
  addEventListener("resize", function () { var c = cols; size(); if (c !== cols) draw(last); });
  if (!calm) requestAnimationFrame(loop);
  console.assert(dna().length > 1800 && cell(0).length > 1000 && protein().length > 900, "bio specimens");
})();
