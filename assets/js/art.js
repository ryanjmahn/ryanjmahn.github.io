// the paintings, alive. each one has a "-map.webp" beside it: the left half says what moves (red water, green cloth and
// leaves, blue sky and smoke), the right half is a soft depth map (white is near). the shader moves a camera through that
// depth, so near things slide over far ones, and birds, embers and dust fly behind whatever stands in front of them.
// the plain <img> stays underneath: without webgl, or with reduced motion, it is simply the painting.
(function () {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // positions are fractions of the image, from the top left.
  // light: x, y, strength, and 1 for a flame or 0 for sun and passing clouds. flow: how clouds or smoke travel.
  // bits: [kind, how many, left, top, right, bottom], kind 0 birds, 1 dust in the light, 2 embers
  var SCENES = {
    dream: { light: [.3, .4, .3, 0], flow: [.03, 0], bits: [[0, 16, 0, .38, 1, .6], [1, 50, .1, .3, .9, 1]] },
    "dream-phone": { light: [0, .4, .3, 0], flow: [.05, 0], bits: [[0, 9, 0, .33, 1, .5], [1, 30, 0, .3, 1, 1]] },
    athens: { light: [.48, .3, .28, 0], flow: [.03, 0], bits: [[1, 90, 0, 0, 1, 1]] },
    airpump: { light: [.48, .9, .5, 1], flow: [0, 0], bits: [[1, 60, .15, .1, .85, 1]] },
    babel: { light: [.2, .1, .3, 0], flow: [.035, 0], bits: [[0, 24, 0, .08, 1, .5]] },
    jerome: { light: [.35, .45, .4, 1], flow: [0, 0], bits: [[1, 80, 0, 0, 1, .8]] },
    pasteur: { light: [.95, .55, .3, 0], flow: [0, 0], bits: [[1, 90, .15, 0, 1, .9]] },
    forge: { light: [.39, .78, .6, 1], flow: [0, 0], bits: [[2, 70, .36, .3, .44, .78]] },
    coalbrookdale: { light: [.56, .62, .45, 1], flow: [.03, -.045], bits: [[2, 110, .48, .05, .66, .64]] }
  };
  var COMMON = [
    "precision highp float;",
    "uniform sampler2D pic, map; uniform vec2 scale, pos, move; uniform float t, push;",
    "float depth(vec2 u) { return texture2D(map, vec2(clamp(u.x, .003, .997) * .5 + .5, u.y)).r; }",
    "vec3 kinds(vec2 u) { return texture2D(map, vec2(clamp(u.x, .003, .997) * .5, u.y)).rgb; }",
    ""].join("\n");
  var VERT = "attribute vec2 a; varying vec2 p; void main() { p = vec2(a.x, -a.y) * .5 + .5; gl_Position = vec4(a, 0., 1.); }";
  var FRAG = COMMON + [
    "varying vec2 p; uniform vec4 light; uniform vec2 flow;",
    "float hash(vec2 v) { return fract(sin(dot(mod(v, 289.), vec2(12.9898, 78.233))) * 43758.5453); }",
    "float noise(vec2 v) { vec2 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f);",
    "  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }",
    "vec2 at(vec2 o, float z) { return o + move * (z - .25) - (o - .5) * push * (.8 + .2 * z); }",
    "void main() {",
    "  vec2 o = ((p * scale + (1. - scale) * pos) - .5) * .95 + .5, u = o;", // a little closer in, so the edges never show
    // the camera: find which point of the scene lands on this pixel. the depth is soft, so a few rounds settle it and
    // nothing tears; a sharper depth or a bigger move would smear the edges
    "  float z = 0.; for (int i = 0; i < 8; i++) { z = depth(u); u = at(o, z); }",
    "  vec3 m = kinds(u); vec2 q = u;",
    "  q += m.r * vec2(.0022, .0016) * (vec2(noise(vec2(u.x * 60., u.y * 210. - t * 1.6)), noise(vec2(u.x * 70. + t, u.y * 160.))) - .5);",
    "  float wind = .6 + .8 * noise(vec2(u.x * 3. - t * .35, t * .2));", // gusts cross the scene from left to right
    "  q += m.g * wind * vec2(.006 * sin(t * 1.2 + u.y * 9. + u.x * 6.), .002 * cos(t * .9 + u.x * 16.));",
    "  vec3 c = texture2D(pic, q).rgb;",
    // clouds and smoke: two copies travel and billow, each fading out before it has to start again
    "  if (m.b > .01) {",
    "    float a = fract(t * .05), b = fract(a + .5); vec2 curl = vec2(noise(u * 9. + t * .12), noise(u * 9. + 40. - t * .1)) - .5;",
    "    vec2 f = flow + curl * length(flow) * 1.1, ua = u - f * (a - .5), ub = u - f * (b - .5);",
    "    vec3 ca = mix(c, texture2D(pic, ua).rgb, smoothstep(.55, .95, kinds(ua).b)), cb = mix(c, texture2D(pic, ub).rgb, smoothstep(.55, .95, kinds(ub).b));",
    "    c = mix(c, mix(ca, cb, abs(a * 2. - 1.)), m.b);",
    "  }",
    "  float glint = noise(vec2(u.x * 90. + t * .6, u.y * 420.)) * noise(vec2(u.x * 130. - t * .8, u.y * 300. + t));",
    "  c += c * m.r * .4 * smoothstep(.4, .8, glint);",
    "  float fire = .6 * noise(vec2(t * 2.2, 3.)) + .4 * noise(vec2(t * 6.5, 9.)) - .5, d = distance(u, light.xy);",
    "  float sun = noise(u * vec2(2.2, 1.6) + vec2(-t * .09, t * .02)) - .5;", // cloud shadows crossing the land
    "  c *= 1. + light.z * mix(sun * (1. - .6 * z), fire * 1.7 * exp(-d * d * 5.), light.w);",
    "  gl_FragColor = vec4(c, 1.);",
    "}"].join("\n");
  var BITS_VERT = COMMON + [
    "attribute vec4 s; uniform vec4 zone; uniform float kind, px; varying vec4 look; varying vec2 at; varying float near;",
    "void main() {",
    "  vec2 u; float size; near = .1;",
    "  if (kind < .5) {", // birds keep to loose flocks of eight
    "    float flock = floor(s.w * 2.); float x = fract(flock * .47 + t * .014) * 1.3 - .15;",
    "    u = vec2(mix(zone.x, zone.z, x) + (s.x - .5) * .11, mix(zone.y, zone.w, .25 + flock * .4) + (s.y - .5) * .1 + .012 * sin(t * .5 + s.z * 6.));",
    "    size = 11. + 9. * s.z; look = vec4(.13, .12, .14, .8); near = .02;",
    "  } else if (kind < 1.5) {",
    "    u = mix(zone.xy, zone.zw, fract(s.xy + t * vec2(.006, -.009) * (.4 + s.z) + .01 * sin(t * .4 + s.zw * 20.)));",
    "    size = 1.6 + 3.2 * s.z * s.z; near = .25 + s.w * .75; look = vec4(1., .9, .68, .55 * pow(.5 + .5 * sin(t * (.5 + s.w) + s.x * 40.), 2.));",
    "  } else {",
    "    float life = fract(s.x + t * (.07 + .12 * s.y));",
    "    u = vec2(mix(zone.x, zone.z, s.z) + (.03 + .1 * life) * sin(life * 7. + s.w * 30.) * life, mix(zone.w, zone.y, life * (.4 + .6 * s.w)));",
    "    size = 2.5 + 4.5 * s.y * s.y; near = .3 + .4 * s.w; look = vec4(1., mix(.75, .3, life), .12, (1. - life) * smoothstep(0., .08, life));",
    "  }",
    "  at = u; u -= move * (near - .25) - (u - .5) * push * (.8 + .2 * near);",
    "  vec2 p = ((u - .5) / .95 + .5 - (1. - scale) * pos) / scale;",
    "  gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.); gl_PointSize = size * px; look.a *= step(0., u.x);",
    "  if (kind < .5) near = .02 + s.z * 10.;", // birds also carry their own wingbeat
    "}"].join("\n");
  var BITS_FRAG = COMMON + [
    "uniform float kind; varying vec4 look; varying vec2 at; varying float near;",
    "void main() {",
    "  vec2 c = gl_PointCoord * 2. - 1.; float a;",
    "  if (kind < .5) {",
    "    if (depth(at) > .09) discard;",
    "    float beat = sin(t * 7. + near * 3.) * step(-.3, sin(t * .7 + near)), x = abs(c.x);", // flap, then glide
    "    float wing = -(.35 + .45 * beat) * x * (1.7 - x) + .15;",
    "    a = smoothstep(.2, .08, abs(c.y - wing) + .1 * x) * step(x, .95);",
    "  } else { if (depth(at) > near) discard; a = smoothstep(1., 0., length(c)); a *= a; }",
    "  gl_FragColor = vec4(look.rgb * look.a * a, kind < .5 ? look.a * a : 0.);", // dust and embers only add light
    "}"].join("\n");

  var mouse = null, tilt = [0, 0], scenes = [];

  // compiling is only started here; the browser does it in the background while the images load
  function compile(gl, vert, frag) {
    var prog = gl.createProgram();
    [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]].forEach(function (k) {
      var s = gl.createShader(k[0]); gl.shaderSource(s, k[1]); gl.compileShader(s); gl.attachShader(prog, s);
    });
    gl.bindAttribLocation(prog, 0, vert === VERT ? "a" : "s");
    gl.linkProgram(prog);
    return prog;
  }
  function program(gl, prog, names) {
    var out = { prog: prog };
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("painting shader: " + gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    names.split(" ").forEach(function (n) { out[n] = gl.getUniformLocation(prog, n); });
    gl.uniform1i(out.pic, 0); gl.uniform1i(out.map, 1);
    return out;
  }
  // decoded off the main thread, so the page doesn't hitch
  function decode(im) { return window.createImageBitmap ? createImageBitmap(im).catch(function () { return im; }) : Promise.resolve(im); }
  function pause() { return new Promise(function (go) { setTimeout(go); }); }
  function buffer(gl, data) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); return b; }

  function Scene(box) {
    var img = box.querySelector("img"), cv = document.createElement("canvas"), gl = cv.getContext("webgl", { alpha: false, antialias: false });
    if (!gl) return;
    var tex = [gl.createTexture(), gl.createTexture()], progs = [compile(gl, VERT, FRAG), compile(gl, BITS_VERT, BITS_FRAG)], paint, bits, tri, seeds, cfg, ready = false, born, res = Math.min(1.5, devicePixelRatio || 1), slow = 0, before = 0;
    cv.setAttribute("aria-hidden", "true");

    function texture(unit, src) {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex[unit]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    function setup() {
      paint = program(gl, progs[0], "pic map scale pos move t push light flow");
      bits = program(gl, progs[1], "pic map scale pos move t push zone kind px");
      tri = buffer(gl, [-1, -1, 3, -1, -1, 3]); // one big triangle
      var r = []; for (var i = 0; i < 480; i++) r.push(Math.random());
      seeds = buffer(gl, r);
      gl.enableVertexAttribArray(0);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    // runs again when <picture> swaps between the phone and desktop crops
    function load() {
      var src = img.currentSrc, map = new Image();
      function stale() { return src !== img.currentSrc || gl.isContextLost(); }
      map.onload = function () {
        Promise.all([decode(img), decode(map)]).then(function (pics) {
          if (stale()) return;
          ready = false; texture(0, pics[0]); texture(1, pics[1]);
          return pause().then(function () {
            if (stale()) return;
            if (!paint) setup();
            cfg = SCENES[src.match(/([\w-]+)\.webp/)[1]];
            size(); ready = true; born = born || performance.now(); cv.classList.add("on");
          });
        });
      };
      map.src = src.replace(".webp", "-map.webp");
    }
    function size() {
      var w = box.clientWidth, h = box.clientHeight, k = Math.max(w / img.naturalWidth, h / img.naturalHeight), y = parseFloat(getComputedStyle(img).objectPosition.split(" ")[1]) / 100;
      cv.width = w * res; cv.height = h * res; gl.viewport(0, 0, cv.width, cv.height);
      [paint, bits].forEach(function (p) { gl.useProgram(p.prog); gl.uniform2f(p.scale, w / (img.naturalWidth * k), h / (img.naturalHeight * k)); gl.uniform2f(p.pos, .5, y); }); // the crop object-fit: cover makes
      gl.uniform1f(bits.px, res);
    }
    this.resize = function () { if (ready) size(); };
    this.draw = function (now) {
      var b = ready && box.getBoundingClientRect();
      if (!b || b.bottom < 0 || b.top > innerHeight) { before = 0; return; } // off screen: save the battery
      // a machine that can't keep up gets a coarser canvas, not a stutter
      if (before) { slow = slow * .95 + (now - before) * .05; if (slow > 26 && res > .6) { res = Math.max(.6, res * .7); slow = 0; size(); } }
      before = now;
      var t = now / 1000, age = Math.min(1, (now - born) / 4500), ease = 1 - Math.pow(1 - age, 3), through = Math.max(-1, Math.min(1, (innerHeight / 2 - (b.top + b.bottom) / 2) / innerHeight));
      var mx = tilt[0] * .018, my = tilt[1] * .011 + through * .01, push = .09 * ease + .05 * Math.max(0, through) + .012 * Math.sin(t * .25);
      [paint, bits].forEach(function (p) { gl.useProgram(p.prog); gl.uniform2f(p.move, mx, my); gl.uniform1f(p.t, t); gl.uniform1f(p.push, push); });
      gl.useProgram(paint.prog); gl.disable(gl.BLEND);
      gl.uniform4fv(paint.light, cfg.light); gl.uniform2fv(paint.flow, cfg.flow);
      gl.bindBuffer(gl.ARRAY_BUFFER, tri); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.useProgram(bits.prog); gl.enable(gl.BLEND);
      gl.bindBuffer(gl.ARRAY_BUFFER, seeds); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      cfg.bits.forEach(function (k) { gl.uniform1f(bits.kind, k[0]); gl.uniform4f(bits.zone, k[2], k[3], k[4], k[5]); gl.drawArrays(gl.POINTS, 0, k[1]); });
    };
    box.insertBefore(cv, box.firstElementChild.nextSibling);
    cv.addEventListener("webglcontextlost", function () { ready = false; cv.remove(); }); // back to the still painting
    img.addEventListener("load", load);
    if (img.complete && img.naturalWidth) load();
  }
  function loop(now) {
    requestAnimationFrame(loop);
    var t = now / 1000, to = mouse || [Math.sin(t * .35), Math.cos(t * .27) * .7];
    tilt[0] += (to[0] - tilt[0]) * .045; tilt[1] += (to[1] - tilt[1]) * .045;
    scenes.forEach(function (s) { if (s.draw) s.draw(now); });
  }
  function start() {
    // set a painting up only when it is about to be seen
    var near = new IntersectionObserver(function (seen) {
      seen.forEach(function (e) { if (e.isIntersecting) { near.unobserve(e.target); scenes.push(new Scene(e.target)); } });
    }, { rootMargin: "300px" });
    document.querySelectorAll(".art").forEach(function (box) { near.observe(box); });
    addEventListener("resize", function () { scenes.forEach(function (s) { if (s.resize) s.resize(); }); });
    addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") mouse = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; });
    document.documentElement.addEventListener("pointerleave", function () { mouse = null; });
    requestAnimationFrame(loop);
  }
  if (document.readyState === "complete") start(); else addEventListener("load", start);
})();
