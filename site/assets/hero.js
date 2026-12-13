// Home page hero: an animated "messy data -> forecast -> decision" example, drawn from Project 1's data.
(async function () {
  "use strict";
  const S = window.Site;
  const svg = document.getElementById("hero-chart");
  if (!svg) return;
  let data;
  try { data = await S.loadJSON("data/weekday.json"); } catch (e) { console.error(e); return; }

  // Two months of real backtest output: actual daily payments, the 1-day-ahead forecast, and the reserve.
  const START = 284, END = 340;                       // 12 Oct to 6 Dec 2025: eight weeks
  const reserve = data.results.find((r) => r.model === "SeasonalWeekday" && r.horizon === 1).required_buffer;
  const fc = data.forecasts.SeasonalWeekday["1"];
  const days = [];
  for (let i = START; i < END; i++) {
    if (data.actual[i] != null && fc[i] != null) days.push({ actual: data.actual[i], fc: fc[i], hold: fc[i] + reserve });
  }
  const next = fc[END] + reserve;                     // the next day's decision
  const covered = days.filter((d) => d.actual <= d.hold).length;

  const NS = "http://www.w3.org/2000/svg";
  let W = 960, H = 400;
  const L = 52, R = 16, T = 44, B = 28;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const timers = [];

  function el(name, attrs, parent = svg) {
    const node = document.createElementNS(NS, name);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    parent.appendChild(node);
    return node;
  }
  const later = (ms, fn) => timers.push(setTimeout(fn, reduce ? 0 : ms));
  const fade = "transition: opacity .7s ease";

  function draw() {
    timers.splice(0).forEach(clearTimeout);
    svg.innerHTML = "";
    // Wide chart on desktop, compact one on phones, so the text stays readable.
    [W, H] = svg.clientWidth < 600 ? [520, 360] : [960, 400];
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const ink = S.cssVar("--ink"), ink3 = S.cssVar("--ink-3"), line = S.cssVar("--line"), surface = S.cssVar("--surface");
    const accent = S.cssVar("--accent"), hold = S.color("about right"), miss = S.color("too large");
    const ys = days.flatMap((d) => [d.actual, d.hold]).concat(next);
    const lo = Math.min(...ys) * 0.9, top = Math.max(...ys), hi = top + (top - lo) * 0.3;   // headroom for the callout
    const n = days.length;
    const x = (i) => L + (i / n) * (W - L - R);
    const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);

    // Grid
    [60, 80, 100, 120, 140, 160, 180].filter((v) => v > lo && v < top * 1.05).forEach((v) => {
      el("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: line, "stroke-width": 1 });
      el("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end", "font-size": 13, fill: ink3 }).textContent = `$${v}M`;
    });
    el("text", { x: L, y: H - 6, "font-size": 13, fill: ink3 }).textContent = "Oct 2025";
    el("text", { x: x(n - 1), y: H - 6, "font-size": 13, fill: ink3, "text-anchor": "end" }).textContent = "Dec";

    // Legend (each item appears with its step)
    const legend = [];
    const item = (lx, label, draw) => {
      const g = el("g", { opacity: 0, style: fade });
      draw(g, lx);
      el("text", { x: lx + 22, y: 17, "font-size": 14, fill: ink }, g).textContent = label;
      legend.push(g);
    };
    item(L, "Actual payments", (g, lx) => el("circle", { cx: lx + 8, cy: 12, r: 4, fill: ink3 }, g));
    item(L + 160, "Forecast", (g, lx) => el("line", { x1: lx, x2: lx + 16, y1: 12, y2: 12, stroke: accent, "stroke-width": 3, "stroke-linecap": "round" }, g));
    item(L + 270, "Cash to hold", (g, lx) => el("line", { x1: lx, x2: lx + 16, y1: 12, y2: 12, stroke: hold, "stroke-width": 2.5, "stroke-dasharray": "4 3" }, g));

    // Layers
    const band = el("path", {
      d: "M" + days.map((d, i) => `${x(i)},${y(d.hold)}`).join("L") + "L" +
         days.map((d, i) => `${x(i)},${y(d.fc)}`).reverse().join("L") + "Z",
      fill: hold, opacity: 0, style: fade,
    });
    const holdLine = el("path", { d: "M" + days.map((d, i) => `${x(i)},${y(d.hold)}`).join("L"), fill: "none",
      stroke: hold, "stroke-width": 2.2, "stroke-dasharray": "5 4", opacity: 0, style: fade });
    const fcLine = el("path", { d: "M" + days.map((d, i) => `${x(i)},${y(d.fc)}`).join("L"), fill: "none",
      stroke: accent, "stroke-width": 2.8, "stroke-linejoin": "round", "stroke-linecap": "round" });
    const len = fcLine.getTotalLength();
    fcLine.style.strokeDasharray = len;
    fcLine.style.strokeDashoffset = len;
    const dots = days.map((d, i) => el("circle", { cx: x(i), cy: y(d.actual), r: 3.6, fill: ink3, opacity: 0,
      style: "transition: opacity .25s ease, fill .5s ease" }));

    // Decision callout: top right, linked to tomorrow's point
    const px = W - R, py = y(next);
    const boxW = 200, boxH = 60, boxX = W - R - boxW, boxY = T + 2;
    const callout = el("g", { opacity: 0, style: fade });
    el("line", { x1: px - 4, x2: px - 4, y1: boxY + boxH, y2: py, stroke: hold, "stroke-width": 1.2, "stroke-dasharray": "2 3" }, callout);
    el("circle", { cx: px - 4, cy: py, r: 6, fill: hold, stroke: surface, "stroke-width": 2 }, callout);
    el("rect", { x: boxX, y: boxY, width: boxW, height: boxH, rx: 9, fill: surface, stroke: hold, "stroke-width": 1.5 }, callout);
    el("text", { x: boxX + 12, y: boxY + 22, "font-size": 13, fill: ink3 }, callout).textContent = "Decision for tomorrow";
    el("text", { x: boxX + 12, y: boxY + 47, "font-size": 21, "font-weight": 700, fill: ink }, callout).textContent = `Hold $${Math.round(next)}M`;
    const note = el("text", { x: L, y: T + 14, "font-size": 13, fill: ink3, opacity: 0, style: fade });
    note.textContent = `Enough cash on ${covered} of ${n} days`;

    // Steps
    const steps = [...document.querySelectorAll(".hv-steps li")];
    const step = (k) => steps.forEach((li, i) => {
      li.classList.toggle("active", i === k - 1);
      li.classList.toggle("done", i < k - 1);
    });

    // Timeline
    step(1);
    legend[0].setAttribute("opacity", 1);
    dots.forEach((dot, i) => later(150 + i * 28, () => dot.setAttribute("opacity", 0.9)));
    const t2 = 150 + n * 28 + 400;
    later(t2, () => {
      step(2);
      legend[1].setAttribute("opacity", 1);
      fcLine.style.transition = reduce ? "none" : "stroke-dashoffset 1.6s ease-in-out";
      fcLine.style.strokeDashoffset = 0;
    });
    const t3 = t2 + 2000;
    later(t3, () => {
      step(3);
      legend[2].setAttribute("opacity", 1);
      band.setAttribute("opacity", 0.2);
      holdLine.setAttribute("opacity", 1);
      dots.forEach((dot, i) => { if (days[i].actual > days[i].hold) dot.setAttribute("fill", miss); });
    });
    later(t3 + 700, () => { callout.setAttribute("opacity", 1); note.setAttribute("opacity", 1); });
  }

  draw();
  let wide = svg.clientWidth >= 600;
  window.addEventListener("resize", () => {
    if ((svg.clientWidth >= 600) !== wide) { wide = !wide; draw(); }
  });
  document.querySelector(".hv-replay")?.addEventListener("click", draw);
  S.onThemeChange(draw);
})();
