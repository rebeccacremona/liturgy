// Night colors before the first paint, so a dark page never flashes paper-white while
// data.json loads. A plain script, run from <head>: app.js re-checks on every render.
// The rule repeats time.js (NIGHT_HOURS, TZ): dark mode, or 8 p.m.–5 a.m. in Boston.
// tests/test-night.mjs checks the two agree. Day or Night chosen in the footer (storage.js,
// "theme") wins over both.
(function () {
  var hour = +new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", hour: "2-digit", hourCycle: "h23"
  }).format(new Date());
  var choice = localStorage.getItem("theme");
  var night = choice === "day" || choice === "night" ? choice === "night"
    : matchMedia("(prefers-color-scheme: dark)").matches || hour >= 20 || hour < 5;
  var root = document.documentElement;
  root.classList.toggle("night", night);
  document.getElementById("themeColor").content =
    getComputedStyle(root).getPropertyValue("--bg").trim();
})();
