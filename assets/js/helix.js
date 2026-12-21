// a small ascii double helix that turns slowly, drawn in text characters
(function () {
  var el = document.querySelector("[data-helix]");
  if (!el) return;
  var RAMP = " .,:;+*?%S#@", calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var cols, rows = 26, spin = 0, boost = 0, last = 0;

  function size() { cols = Math.max(40, Math.floor(el.clientWidth / 3.5)); } // 5px monospace is ~3.5px per char
  function draw(t) {
    var out = "", amp = rows * .36, mid = (rows - 1) / 2;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var a = c * .16 + t, v = 0;
        for (var s = 0; s < 2; s++) {
          var ph = a + s * Math.PI, y = mid + Math.sin(ph) * amp, z = Math.cos(ph); // z: toward the viewer
          var d = Math.abs(r - y), k = Math.max(0, 1 - d / 2.8) * (.55 + .45 * (z + 1) / 2);
          if (k > v) v = k;
        }
        // base-pair rungs every few columns, dimmer than the strands
        if (c % 8 === 0) { var y1 = mid + Math.sin(a) * amp, y2 = mid - Math.sin(a) * amp; if (r > Math.min(y1, y2) && r < Math.max(y1, y2)) v = Math.max(v, .2); }
        out += RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))];
      }
      out += "\n";
    }
    el.textContent = out;
  }
  function loop(now) {
    var dt = Math.min(.1, (now - (last || now)) / 1000); last = now;
    boost *= Math.pow(.15, dt); spin += dt * (.6 + boost);
    draw(spin);
    requestAnimationFrame(loop);
  }
  el.addEventListener("click", function () { boost = 9; }); // click to give it a twirl
  size(); draw(0);
  addEventListener("resize", function () { size(); draw(spin); });
  if (!calm) requestAnimationFrame(loop);
})();
