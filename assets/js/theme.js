// light/dark switch. loaded in <head> without defer, so a saved choice applies before the first paint
(function () {
  var root = document.documentElement, meta = document.querySelector('meta[name="theme-color"]'), btn;
  function icon(d) { return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; }
  var SUN = icon('<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>');
  var MOON = icon('<path d="M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a6.8 6.8 0 0 0 10.7 10.7z"/>');
  function set(theme) {
    root.dataset.theme = theme;
    if (meta) meta.content = theme === "light" ? "#ffffff" : "#0a0a0a";
    if (!btn) return;
    btn.innerHTML = theme === "light" ? MOON : SUN; // shows the mode you would switch to
    btn.title = theme === "light" ? "Dark mode" : "Light mode";
    btn.setAttribute("aria-label", "Switch to " + btn.title.toLowerCase());
  }
  var saved;
  try { saved = localStorage.getItem("theme"); } catch (e) {} // storage can be blocked
  set(saved === "dark" ? "dark" : "light"); // light unless they chose dark
  document.addEventListener("DOMContentLoaded", function () {
    var row = document.querySelector(".socials");
    if (!row) return; // the 404 page has no sidebar
    btn = document.createElement("button");
    btn.type = "button"; btn.className = "theme";
    set(root.dataset.theme);
    btn.addEventListener("click", function () {
      set(root.dataset.theme === "light" ? "dark" : "light");
      try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
      document.dispatchEvent(new Event("themechange"));
    });
    row.appendChild(btn);
  });
})();
