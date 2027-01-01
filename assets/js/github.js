// github contributions on the home page: live from a public api, the saved snapshot if that fails
(function () {
  var box = document.querySelector("[data-gh]");
  if (!box) return;
  var USER = "ryanjmahn", grid = box.querySelector(".gh-grid"), count = box.querySelector("[data-gh-count]"), day = box.querySelector("[data-gh-day]");
  var MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

  var narrow = matchMedia("(max-width: 760px)");

  function get(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function draw(data) {
    var days = (data.contributions || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    if (!days.length) return;
    var total = data.total && data.total.lastYear != null ? data.total.lastYear : days.reduce(function (s, d) { return s + d.count; }, 0);
    count.textContent = total.toLocaleString("en-US");
    // four shades split at the quartiles of active days, so one huge day doesn't wash out the rest
    var nz = days.map(function (d) { return d.count; }).filter(Boolean).sort(function (a, b) { return a - b; });
    var q = function (p) { return nz.length ? nz[Math.min(nz.length - 1, Math.floor(p * nz.length))] : 0; }, q1 = q(.25), q2 = q(.5), q3 = q(.75);
    var off = new Date(days[0].date + "T00:00:00Z").getUTCDay(), half = Math.ceil((days.length + off) / (narrow.matches ? 14 : 7)), lastM = -1, lastLab = -9, frag = document.createDocumentFragment();
    grid.style.gridTemplateColumns = "repeat(" + half + ", minmax(0, 1fr))";
    // phones get two half-year rows, so the dots are twice the size
    days.forEach(function (d, i) {
      var dt = new Date(d.date + "T00:00:00Z"), week = Math.floor((i + off) / 7), col = week % half + 1, top = week < half ? 1 : 9, m = dt.getUTCMonth();
      if (m !== lastM) {
        lastM = m;
        if (week - lastLab >= 3 && col < half) { var lab = document.createElement("span"); lab.className = "m"; lab.textContent = MON[m]; lab.style.gridArea = top + " / " + col; frag.appendChild(lab); lastLab = week; }
      }
      var c = d.count, cell = document.createElement("span");
      cell.className = "d"; cell.dataset.l = c <= 0 ? 0 : c <= q1 ? 1 : c <= q2 ? 2 : c <= q3 ? 3 : 4;
      cell.style.gridArea = (dt.getUTCDay() + top + 1) + " / " + col;
      cell.title = (c || "no") + " contribution" + (c === 1 ? "" : "s") + " on " + MON[m] + " " + dt.getUTCDate();
      frag.appendChild(cell);
    });
    grid.textContent = "";
    grid.appendChild(frag);
    grid.setAttribute("aria-label", total.toLocaleString("en-US") + " GitHub contributions in the last year, one square per day");
  }
  grid.addEventListener("pointerover", function (e) { if (e.target.title) day.textContent = e.target.title; });
  grid.addEventListener("pointerleave", function () { day.textContent = ""; });
  get("https://github-contributions-api.jogruber.de/v4/" + USER + "?y=last")
    .catch(function () { return get("/assets/data/github.json"); })
    .then(function (data) { draw(data); narrow.addEventListener("change", function () { draw(data); }); }).catch(function () { box.hidden = true; });
})();
